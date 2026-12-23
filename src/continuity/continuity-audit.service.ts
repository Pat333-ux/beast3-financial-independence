
export type ContinuityAuditEventType =
  | "ACTION_CREATED"
  | "ACTION_UPDATED"
  | "ACTION_COMPLETED"
  | "ACTION_ASSIGNED"
  | "ESCALATION_CREATED"
  | "ESCALATION_ACKNOWLEDGED"
  | "ESCALATION_RESOLVED"
  | "NOTIFICATION_CREATED"
  | "NOTIFICATION_DELIVERED"
  | "NOTIFICATION_FAILED"
  | "RECOVERY_ACTIVITY"
  | "READINESS_ASSESSED"
  | "FINANCIAL_RISK_REVIEWED";

export type ContinuityAuditSeverity =
  | "INFO"
  | "WARNING"
  | "HIGH"
  | "CRITICAL";

export interface ContinuityAuditEvent {
  id: string;
  eventType: ContinuityAuditEventType;
  severity: ContinuityAuditSeverity;
  actorId: string;
  actorRole: string;
  resourceType: string;
  resourceId: string;
  description: string;
  metadata: Record<string, string | number | boolean>;
  occurredAt: string;
  correlationId?: string;
}

export interface CreateAuditEventInput {
  eventType: ContinuityAuditEventType;
  severity: ContinuityAuditSeverity;
  actorId: string;
  actorRole: string;
  resourceType: string;
  resourceId: string;
  description: string;
  metadata?: Record<string, string | number | boolean>;
  correlationId?: string;
}

export interface ContinuityAuditSummary {
  totalEvents: number;
  informational: number;
  warnings: number;
  highSeverity: number;
  critical: number;
}

export class ContinuityAuditService {
  private readonly events: ContinuityAuditEvent[] = [];

  recordEvent(
    input: CreateAuditEventInput
  ): ContinuityAuditEvent {
    this.validateInput(input);

    const event: ContinuityAuditEvent = {
      id: this.createId(),
      eventType: input.eventType,
      severity: input.severity,
      actorId: input.actorId.trim(),
      actorRole: input.actorRole.trim(),
      resourceType: input.resourceType.trim(),
      resourceId: input.resourceId.trim(),
      description: input.description.trim(),
      metadata: { ...input.metadata },
      occurredAt: new Date().toISOString(),
      correlationId: input.correlationId
    };

    this.events.push(event);

    return this.clone(event);
  }

  getEvent(id: string): ContinuityAuditEvent | undefined {
    const event = this.events.find(
      (item) => item.id === id
    );

    return event ? this.clone(event) : undefined;
  }

  listEvents(): ContinuityAuditEvent[] {
    return this.events
      .map((event) => this.clone(event))
      .sort((a, b) =>
        a.occurredAt.localeCompare(b.occurredAt)
      );
  }

  getByActor(actorId: string): ContinuityAuditEvent[] {
    return this.listEvents().filter(
      (event) => event.actorId === actorId
    );
  }

  getByResource(
    resourceType: string,
    resourceId: string
  ): ContinuityAuditEvent[] {
    return this.listEvents().filter(
      (event) =>
        event.resourceType === resourceType &&
        event.resourceId === resourceId
    );
  }

  getByEventType(
    eventType: ContinuityAuditEventType
  ): ContinuityAuditEvent[] {
    return this.listEvents().filter(
      (event) => event.eventType === eventType
    );
  }

  getBySeverity(
    severity: ContinuityAuditSeverity
  ): ContinuityAuditEvent[] {
    return this.listEvents().filter(
      (event) => event.severity === severity
    );
  }

  getByDateRange(
    startDate: Date,
    endDate: Date
  ): ContinuityAuditEvent[] {
    if (
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime()) ||
      startDate > endDate
    ) {
      throw new Error("Invalid audit date range.");
    }

    return this.listEvents().filter((event) => {
      const occurredAt = new Date(event.occurredAt);

      return (
        occurredAt >= startDate &&
        occurredAt <= endDate
      );
    });
  }

  getSummary(): ContinuityAuditSummary {
    const events = this.events;

    return {
      totalEvents: events.length,
      informational: this.count(events, "INFO"),
      warnings: this.count(events, "WARNING"),
      highSeverity: this.count(events, "HIGH"),
      critical: this.count(events, "CRITICAL")
    };
  }

  exportAuditRecords(): ContinuityAuditEvent[] {
    return this.listEvents();
  }

  private count(
    events: ContinuityAuditEvent[],
    severity: ContinuityAuditSeverity
  ): number {
    return events.filter(
      (event) => event.severity === severity
    ).length;
  }

  private validateInput(
    input: CreateAuditEventInput
  ): void {
    const requiredFields = [
      input.actorId,
      input.actorRole,
      input.resourceType,
      input.resourceId,
      input.description
    ];

    if (
      requiredFields.some(
        (value) => !value?.trim()
      )
    ) {
      throw new Error(
        "All required audit event fields must be provided."
      );
    }
  }

  private createId(): string {
    return `continuity-audit-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
  }

  private clone(
    event: ContinuityAuditEvent
  ): ContinuityAuditEvent {
    return {
      ...event,
      metadata: { ...event.metadata }
    };
  }
}
