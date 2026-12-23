
export type ContinuityNotificationType =
  | "ESCALATION"
  | "OVERDUE_ACTION"
  | "CRITICAL_RISK"
  | "RECOVERY_UPDATE"
  | "GENERAL_UPDATE";

export type ContinuityNotificationPriority =
  | "LOW"
  | "NORMAL"
  | "HIGH"
  | "URGENT";

export type ContinuityNotificationStatus =
  | "PENDING"
  | "QUEUED"
  | "SENT"
  | "FAILED"
  | "CANCELLED";

export interface ContinuityNotification {
  id: string;
  type: ContinuityNotificationType;
  priority: ContinuityNotificationPriority;
  recipient: string;
  subject: string;
  message: string;
  relatedRecordId?: string;
  status: ContinuityNotificationStatus;
  createdAt: string;
  updatedAt: string;
  sentAt?: string;
  failureReason?: string;
  attempts: number;
}

export interface CreateNotificationInput {
  type: ContinuityNotificationType;
  priority: ContinuityNotificationPriority;
  recipient: string;
  subject: string;
  message: string;
  relatedRecordId?: string;
}

export interface NotificationSummary {
  total: number;
  pending: number;
  queued: number;
  sent: number;
  failed: number;
  cancelled: number;
}

export interface NotificationDeliveryResult {
  success: boolean;
  providerMessageId?: string;
  failureReason?: string;
}

export interface NotificationDeliveryProvider {
  deliver(
    notification: ContinuityNotification
  ): Promise<NotificationDeliveryResult>;
}

export class ContinuityNotificationService {
  private readonly notifications =
    new Map<string, ContinuityNotification>();

  createNotification(
    input: CreateNotificationInput
  ): ContinuityNotification {
    this.validateInput(input);

    const now = new Date().toISOString();

    const notification: ContinuityNotification = {
      id: this.createId(),
      type: input.type,
      priority: input.priority,
      recipient: input.recipient.trim(),
      subject: input.subject.trim(),
      message: input.message.trim(),
      relatedRecordId: input.relatedRecordId,
      status: "PENDING",
      createdAt: now,
      updatedAt: now,
      attempts: 0
    };

    this.notifications.set(
      notification.id,
      notification
    );

    return this.clone(notification);
  }

  getNotification(
    id: string
  ): ContinuityNotification | undefined {
    const notification = this.notifications.get(id);

    return notification
      ? this.clone(notification)
      : undefined;
  }

  listNotifications(): ContinuityNotification[] {
    return Array.from(this.notifications.values())
      .map((item) => this.clone(item))
      .sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
  }

  queueNotification(
    id: string
  ): ContinuityNotification {
    const notification = this.requireNotification(id);

    if (notification.status !== "PENDING") {
      throw new Error(
        "Only pending notifications can be queued."
      );
    }

    notification.status = "QUEUED";
    notification.updatedAt = new Date().toISOString();

    return this.clone(notification);
  }

  async deliverNotification(
    id: string,
    provider: NotificationDeliveryProvider
  ): Promise<ContinuityNotification> {
    const notification = this.requireNotification(id);

    if (
      notification.status !== "PENDING" &&
      notification.status !== "QUEUED" &&
      notification.status !== "FAILED"
    ) {
      throw new Error(
        "Notification is not eligible for delivery."
      );
    }

    notification.status = "QUEUED";
    notification.attempts += 1;
    notification.updatedAt = new Date().toISOString();

    try {
      const result = await provider.deliver(
        this.clone(notification)
      );

      if (result.success) {
        notification.status = "SENT";
        notification.sentAt = new Date().toISOString();
        notification.failureReason = undefined;
      } else {
        notification.status = "FAILED";
        notification.failureReason =
          result.failureReason ??
          "Delivery provider reported failure.";
      }
    } catch (error) {
      notification.status = "FAILED";
      notification.failureReason =
        error instanceof Error
          ? error.message
          : "Unknown delivery failure.";
    }

    notification.updatedAt = new Date().toISOString();

    return this.clone(notification);
  }

  cancelNotification(
    id: string
  ): ContinuityNotification {
    const notification = this.requireNotification(id);

    if (
      notification.status === "SENT" ||
      notification.status === "CANCELLED"
    ) {
      throw new Error(
        "Sent or cancelled notifications cannot be cancelled again."
      );
    }

    notification.status = "CANCELLED";
    notification.updatedAt = new Date().toISOString();

    return this.clone(notification);
  }

  getByRecipient(
    recipient: string
  ): ContinuityNotification[] {
    return this.listNotifications().filter(
      (item) =>
        item.recipient.toLowerCase() ===
        recipient.trim().toLowerCase()
    );
  }

  getByPriority(
    priority: ContinuityNotificationPriority
  ): ContinuityNotification[] {
    return this.listNotifications().filter(
      (item) => item.priority === priority
    );
  }

  getFailedNotifications(): ContinuityNotification[] {
    return this.listNotifications().filter(
      (item) => item.status === "FAILED"
    );
  }

  getSummary(): NotificationSummary {
    const items = this.listNotifications();

    return {
      total: items.length,
      pending: this.count(items, "PENDING"),
      queued: this.count(items, "QUEUED"),
      sent: this.count(items, "SENT"),
      failed: this.count(items, "FAILED"),
      cancelled: this.count(items, "CANCELLED")
    };
  }

  private count(
    items: ContinuityNotification[],
    status: ContinuityNotificationStatus
  ): number {
    return items.filter(
      (item) => item.status === status
    ).length;
  }

  private validateInput(
    input: CreateNotificationInput
  ): void {
    if (!input.recipient?.trim()) {
      throw new Error("Notification recipient is required.");
    }

    if (!input.subject?.trim()) {
      throw new Error("Notification subject is required.");
    }

    if (!input.message?.trim()) {
      throw new Error("Notification message is required.");
    }
  }

  private requireNotification(
    id: string
  ): ContinuityNotification {
    const notification = this.notifications.get(id);

    if (!notification) {
      throw new Error(
        `Notification not found: ${id}`
      );
    }

    return notification;
  }

  private createId(): string {
    return `continuity-notification-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
  }

  private clone(
    notification: ContinuityNotification
  ): ContinuityNotification {
    return { ...notification };
  }
}
