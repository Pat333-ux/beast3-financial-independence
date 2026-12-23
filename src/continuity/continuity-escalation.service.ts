
import {
  ContinuityAction,
  ContinuityActionPriority,
  ContinuityActionStatus
} from "./continuity-action-tracker.service";

export type EscalationLevel =
  | "LEVEL_1"
  | "LEVEL_2"
  | "LEVEL_3"
  | "EMERGENCY";

export type EscalationReason =
  | "OVERDUE_ACTION"
  | "CRITICAL_FINANCIAL_RISK"
  | "BLOCKED_RECOVERY"
  | "UNRESOLVED_CONTINUITY_THREAT";

export interface ContinuityEscalation {
  id: string;
  actionId: string;
  title: string;
  reason: EscalationReason;
  level: EscalationLevel;
  priority: ContinuityActionPriority;
  status: "ACTIVE" | "ACKNOWLEDGED" | "RESOLVED";
  assignedTo: string;
  createdAt: string;
  updatedAt: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
  notes: string[];
}

export interface EscalationPolicy {
  overdueDaysForLevel2: number;
  overdueDaysForLevel3: number;
  criticalPriorityLevel: EscalationLevel;
  blockedActionLevel: EscalationLevel;
}

export interface EscalationSummary {
  total: number;
  active: number;
  acknowledged: number;
  resolved: number;
  emergency: number;
  level3: number;
}

export class ContinuityEscalationService {
  private readonly escalations =
    new Map<string, ContinuityEscalation>();

  private readonly policy: EscalationPolicy = {
    overdueDaysForLevel2: 3,
    overdueDaysForLevel3: 7,
    criticalPriorityLevel: "LEVEL_3",
    blockedActionLevel: "LEVEL_2"
  };

  evaluateAction(
    action: ContinuityAction,
    referenceDate: Date = new Date()
  ): ContinuityEscalation[] {
    if (
      action.status === "COMPLETED" ||
      action.status === "CANCELLED"
    ) {
      return [];
    }

    const results: ContinuityEscalation[] = [];

    const overdueDays = this.getOverdueDays(
      action,
      referenceDate
    );

    if (overdueDays > 0) {
      results.push(
        this.createOrUpdateEscalation({
          action,
          reason: "OVERDUE_ACTION",
          level: this.getOverdueLevel(overdueDays)
        })
      );
    }

    if (action.priority === "CRITICAL") {
      results.push(
        this.createOrUpdateEscalation({
          action,
          reason: "CRITICAL_FINANCIAL_RISK",
          level: this.policy.criticalPriorityLevel
        })
      );
    }

    if (action.status === "BLOCKED") {
      results.push(
        this.createOrUpdateEscalation({
          action,
          reason: "BLOCKED_RECOVERY",
          level: this.policy.blockedActionLevel
        })
      );
    }

    return results;
  }

  evaluateActions(
    actions: ContinuityAction[],
    referenceDate: Date = new Date()
  ): ContinuityEscalation[] {
    return actions.flatMap((action) =>
      this.evaluateAction(action, referenceDate)
    );
  }

  createThreatEscalation(
    action: ContinuityAction,
    level: EscalationLevel,
    description: string
  ): ContinuityEscalation {
    if (!description.trim()) {
      throw new Error(
        "A continuity threat description is required."
      );
    }

    return this.createOrUpdateEscalation({
      action,
      reason: "UNRESOLVED_CONTINUITY_THREAT",
      level,
      title: description.trim()
    });
  }

  acknowledge(
    escalationId: string,
    note?: string
  ): ContinuityEscalation {
    const escalation = this.requireEscalation(escalationId);

    if (escalation.status === "RESOLVED") {
      throw new Error(
        "Resolved escalations cannot be acknowledged."
      );
    }

    escalation.status = "ACKNOWLEDGED";
    escalation.acknowledgedAt = new Date().toISOString();
    escalation.updatedAt = escalation.acknowledgedAt;

    if (note?.trim()) {
      escalation.notes.push(note.trim());
    }

    return this.clone(escalation);
  }

  resolve(
    escalationId: string,
    resolutionNote: string
  ): ContinuityEscalation {
    const escalation = this.requireEscalation(escalationId);

    if (!resolutionNote.trim()) {
      throw new Error(
        "A resolution note is required."
      );
    }

    escalation.status = "RESOLVED";
    escalation.resolvedAt = new Date().toISOString();
    escalation.updatedAt = escalation.resolvedAt;
    escalation.notes.push(resolutionNote.trim());

    return this.clone(escalation);
  }

  addNote(
    escalationId: string,
    note: string
  ): ContinuityEscalation {
    const escalation = this.requireEscalation(escalationId);

    if (!note.trim()) {
      throw new Error("A non-empty note is required.");
    }

    escalation.notes.push(note.trim());
    escalation.updatedAt = new Date().toISOString();

    return this.clone(escalation);
  }

  getEscalation(
    escalationId: string
  ): ContinuityEscalation | undefined {
    const escalation = this.escalations.get(escalationId);

    return escalation ? this.clone(escalation) : undefined;
  }

  listEscalations(): ContinuityEscalation[] {
    return Array.from(this.escalations.values())
      .map((item) => this.clone(item))
      .sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
  }

  getActiveEscalations(): ContinuityEscalation[] {
    return this.listEscalations().filter(
      (item) => item.status !== "RESOLVED"
    );
  }

  getByLevel(
    level: EscalationLevel
  ): ContinuityEscalation[] {
    return this.listEscalations().filter(
      (item) => item.level === level
    );
  }

  getSummary(): EscalationSummary {
    const items = this.listEscalations();

    return {
      total: items.length,
      active: items.filter(
        (item) => item.status === "ACTIVE"
      ).length,
      acknowledged: items.filter(
        (item) => item.status === "ACKNOWLEDGED"
      ).length,
      resolved: items.filter(
        (item) => item.status === "RESOLVED"
      ).length,
      emergency: items.filter(
        (item) => item.level === "EMERGENCY" &&
          item.status !== "RESOLVED"
      ).length,
      level3: items.filter(
        (item) => item.level === "LEVEL_3" &&
          item.status !== "RESOLVED"
      ).length
    };
  }

  private createOrUpdateEscalation(input: {
    action: ContinuityAction;
    reason: EscalationReason;
    level: EscalationLevel;
    title?: string;
  }): ContinuityEscalation {
    const existing = Array.from(
      this.escalations.values()
    ).find(
      (item) =>
        item.actionId === input.action.id &&
        item.reason === input.reason &&
        item.status !== "RESOLVED"
    );

    if (existing) {
      existing.level = this.higherLevel(
        existing.level,
        input.level
      );
      existing.priority = input.action.priority;
      existing.assignedTo = input.action.assignedTo;
      existing.updatedAt = new Date().toISOString();

      return this.clone(existing);
    }

    const now = new Date().toISOString();

    const escalation: ContinuityEscalation = {
      id: this.createId(),
      actionId: input.action.id,
      title: input.title ?? input.action.title,
      reason: input.reason,
      level: input.level,
      priority: input.action.priority,
      status: "ACTIVE",
      assignedTo: input.action.assignedTo,
      createdAt: now,
      updatedAt: now,
      notes: []
    };

    this.escalations.set(escalation.id, escalation);

    return this.clone(escalation);
  }

  private getOverdueDays(
    action: ContinuityAction,
    referenceDate: Date
  ): number {
    const dueDate = new Date(action.dueDate).getTime();
    const difference = referenceDate.getTime() - dueDate;

    if (difference <= 0) {
      return 0;
    }

    return Math.floor(
      difference / (1000 * 60 * 60 * 24)
    );
  }

  private getOverdueLevel(
    overdueDays: number
  ): EscalationLevel {
    if (overdueDays >= this.policy.overdueDaysForLevel3) {
      return "LEVEL_3";
    }

    if (overdueDays >= this.policy.overdueDaysForLevel2) {
      return "LEVEL_2";
    }

    return "LEVEL_1";
  }

  private higherLevel(
    first: EscalationLevel,
    second: EscalationLevel
  ): EscalationLevel {
    const order: EscalationLevel[] = [
      "LEVEL_1",
      "LEVEL_2",
      "LEVEL_3",
      "EMERGENCY"
    ];

    return order.indexOf(first) >= order.indexOf(second)
      ? first
      : second;
  }

  private requireEscalation(
    id: string
  ): ContinuityEscalation {
    const escalation = this.escalations.get(id);

    if (!escalation) {
      throw new Error(
        `Escalation not found: ${id}`
      );
    }

    return escalation;
  }

  private createId(): string {
    return `continuity-escalation-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
  }

  private clone(
    escalation: ContinuityEscalation
  ): ContinuityEscalation {
    return {
      ...escalation,
      notes: [...escalation.notes]
    };
  }
}
