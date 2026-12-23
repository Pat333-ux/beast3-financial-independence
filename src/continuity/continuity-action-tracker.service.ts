
export type ContinuityActionCategory =
  | "FINANCIAL_RISK"
  | "RESERVE_DEFICIENCY"
  | "OPERATIONAL_DISRUPTION"
  | "RECOVERY_ASSIGNMENT"
  | "AUDIT_REMEDIATION"
  | "DEPENDENCY_FAILURE"
  | "OTHER";

export type ContinuityActionPriority =
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "CRITICAL";

export type ContinuityActionStatus =
  | "OPEN"
  | "IN_PROGRESS"
  | "BLOCKED"
  | "COMPLETED"
  | "CANCELLED";

export interface ContinuityAction {
  id: string;
  title: string;
  description: string;
  category: ContinuityActionCategory;
  priority: ContinuityActionPriority;
  status: ContinuityActionStatus;
  assignedTo: string;
  dueDate: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  evidenceReference?: string;
  notes: string[];
}

export interface CreateContinuityActionInput {
  title: string;
  description: string;
  category: ContinuityActionCategory;
  priority: ContinuityActionPriority;
  assignedTo: string;
  dueDate: string;
}

export interface ContinuityActionSummary {
  total: number;
  open: number;
  inProgress: number;
  blocked: number;
  completed: number;
  overdue: number;
  critical: number;
}

export class ContinuityActionTrackerService {
  private readonly actions = new Map<string, ContinuityAction>();

  createAction(
    input: CreateContinuityActionInput
  ): ContinuityAction {
    this.validateCreateInput(input);

    const now = new Date().toISOString();
    const id = this.createId();

    const action: ContinuityAction = {
      id,
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      priority: input.priority,
      status: "OPEN",
      assignedTo: input.assignedTo.trim(),
      dueDate: this.normalizeDate(input.dueDate),
      createdAt: now,
      updatedAt: now,
      notes: []
    };

    this.actions.set(id, action);

    return this.cloneAction(action);
  }

  getAction(id: string): ContinuityAction | undefined {
    const action = this.actions.get(id);

    return action ? this.cloneAction(action) : undefined;
  }

  listActions(): ContinuityAction[] {
    return Array.from(this.actions.values())
      .map((action) => this.cloneAction(action))
      .sort((a, b) =>
        a.dueDate.localeCompare(b.dueDate)
      );
  }

  updateStatus(
    id: string,
    status: ContinuityActionStatus,
    note?: string
  ): ContinuityAction {
    const action = this.requireAction(id);

    if (
      action.status === "CANCELLED" ||
      action.status === "COMPLETED"
    ) {
      throw new Error(
        "Completed or cancelled actions cannot be reopened through status updates."
      );
    }

    action.status = status;
    action.updatedAt = new Date().toISOString();

    if (status === "COMPLETED") {
      action.completedAt = action.updatedAt;
    }

    if (note?.trim()) {
      action.notes.push(note.trim());
    }

    return this.cloneAction(action);
  }

  addNote(
    id: string,
    note: string
  ): ContinuityAction {
    const action = this.requireAction(id);

    if (!note.trim()) {
      throw new Error("A non-empty note is required.");
    }

    action.notes.push(note.trim());
    action.updatedAt = new Date().toISOString();

    return this.cloneAction(action);
  }

  assignAction(
    id: string,
    assignedTo: string
  ): ContinuityAction {
    const action = this.requireAction(id);

    if (!assignedTo.trim()) {
      throw new Error("An assignee is required.");
    }

    action.assignedTo = assignedTo.trim();
    action.updatedAt = new Date().toISOString();

    return this.cloneAction(action);
  }

  attachEvidence(
    id: string,
    evidenceReference: string
  ): ContinuityAction {
    const action = this.requireAction(id);

    if (!evidenceReference.trim()) {
      throw new Error("An evidence reference is required.");
    }

    action.evidenceReference = evidenceReference.trim();
    action.updatedAt = new Date().toISOString();

    return this.cloneAction(action);
  }

  getOverdueActions(
    referenceDate: Date = new Date()
  ): ContinuityAction[] {
    const reference = referenceDate.getTime();

    return this.listActions().filter((action) => {
      const due = new Date(action.dueDate).getTime();

      return (
        due < reference &&
        action.status !== "COMPLETED" &&
        action.status !== "CANCELLED"
      );
    });
  }

  getActionsByPriority(
    priority: ContinuityActionPriority
  ): ContinuityAction[] {
    return this.listActions().filter(
      (action) => action.priority === priority
    );
  }

  getActionsByCategory(
    category: ContinuityActionCategory
  ): ContinuityAction[] {
    return this.listActions().filter(
      (action) => action.category === category
    );
  }

  getSummary(
    referenceDate: Date = new Date()
  ): ContinuityActionSummary {
    const actions = this.listActions();

    const active = actions.filter(
      (action) =>
        action.status !== "COMPLETED" &&
        action.status !== "CANCELLED"
    );

    return {
      total: actions.length,
      open: actions.filter(
        (action) => action.status === "OPEN"
      ).length,
      inProgress: actions.filter(
        (action) => action.status === "IN_PROGRESS"
      ).length,
      blocked: actions.filter(
        (action) => action.status === "BLOCKED"
      ).length,
      completed: actions.filter(
        (action) => action.status === "COMPLETED"
      ).length,
      overdue: this.getOverdueActions(referenceDate).length,
      critical: active.filter(
        (action) => action.priority === "CRITICAL"
      ).length
    };
  }

  private requireAction(id: string): ContinuityAction {
    const action = this.actions.get(id);

    if (!action) {
      throw new Error(`Continuity action not found: ${id}`);
    }

    return action;
  }

  private validateCreateInput(
    input: CreateContinuityActionInput
  ): void {
    if (!input.title?.trim()) {
      throw new Error("Action title is required.");
    }

    if (!input.description?.trim()) {
      throw new Error("Action description is required.");
    }

    if (!input.assignedTo?.trim()) {
      throw new Error("Action assignee is required.");
    }

    if (
      !input.dueDate ||
      Number.isNaN(new Date(input.dueDate).getTime())
    ) {
      throw new Error("A valid due date is required.");
    }
  }

  private normalizeDate(value: string): string {
    return new Date(value).toISOString();
  }

  private createId(): string {
    return `continuity-action-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
  }

  private cloneAction(
    action: ContinuityAction
  ): ContinuityAction {
    return {
      ...action,
      notes: [...action.notes]
    };
  }
}
