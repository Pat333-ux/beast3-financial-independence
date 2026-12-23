
export type RecoveryStatus =
  | "PLANNED"
  | "READY"
  | "IN_PROGRESS"
  | "BLOCKED"
  | "RESTORATION_PENDING"
  | "COMPLETED"
  | "CANCELLED";

export type RecoveryPriority =
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "CRITICAL";

export type RecoveryTaskStatus =
  | "PENDING"
  | "IN_PROGRESS"
  | "BLOCKED"
  | "COMPLETED";

export interface RecoveryTask {
  id: string;
  title: string;
  description: string;
  assignedTo: string;
  status: RecoveryTaskStatus;
  completedAt?: string;
  notes: string[];
}

export interface CreateRecoveryTaskInput {
  title: string;
  description: string;
  assignedTo: string;
}

export interface CreateRecoveryPlanInput {
  title: string;
  description: string;
  priority: RecoveryPriority;
  recoveryOwner: string;
  recoveryTimeObjectiveHours: number;
  recoveryPointObjectiveHours: number;
  targetRestorationDate: string;
}

export interface RecoveryPlan {
  id: string;
  title: string;
  description: string;
  priority: RecoveryPriority;
  status: RecoveryStatus;
  recoveryOwner: string;
  recoveryTimeObjectiveHours: number;
  recoveryPointObjectiveHours: number;
  targetRestorationDate: string;
  tasks: RecoveryTask[];
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  completedAt?: string;
  restorationVerified: boolean;
  verificationReference?: string;
}

export interface RecoverySummary {
  totalPlans: number;
  planned: number;
  inProgress: number;
  blocked: number;
  restorationPending: number;
  completed: number;
  cancelled: number;
  overdue: number;
}

export class ContinuityRecoveryService {
  private readonly plans = new Map<string, RecoveryPlan>();

  createRecoveryPlan(
    input: CreateRecoveryPlanInput
  ): RecoveryPlan {
    this.validatePlanInput(input);

    const now = new Date().toISOString();

    const plan: RecoveryPlan = {
      id: this.createId("recovery-plan"),
      title: input.title.trim(),
      description: input.description.trim(),
      priority: input.priority,
      status: "PLANNED",
      recoveryOwner: input.recoveryOwner.trim(),
      recoveryTimeObjectiveHours:
        input.recoveryTimeObjectiveHours,
      recoveryPointObjectiveHours:
        input.recoveryPointObjectiveHours,
      targetRestorationDate: new Date(
        input.targetRestorationDate
      ).toISOString(),
      tasks: [],
      createdAt: now,
      updatedAt: now,
      restorationVerified: false
    };

    this.plans.set(plan.id, plan);

    return this.clonePlan(plan);
  }

  getRecoveryPlan(
    id: string
  ): RecoveryPlan | undefined {
    const plan = this.plans.get(id);

    return plan ? this.clonePlan(plan) : undefined;
  }

  listRecoveryPlans(): RecoveryPlan[] {
    return Array.from(this.plans.values())
      .map((plan) => this.clonePlan(plan))
      .sort((a, b) =>
        a.targetRestorationDate.localeCompare(
          b.targetRestorationDate
        )
      );
  }

  addTask(
    planId: string,
    input: CreateRecoveryTaskInput
  ): RecoveryPlan {
    const plan = this.requirePlan(planId);

    if (
      plan.status === "COMPLETED" ||
      plan.status === "CANCELLED"
    ) {
      throw new Error(
        "Tasks cannot be added to a closed recovery plan."
      );
    }

    if (
      !input.title.trim() ||
      !input.description.trim() ||
      !input.assignedTo.trim()
    ) {
      throw new Error(
        "Task title, description, and assignee are required."
      );
    }

    plan.tasks.push({
      id: this.createId("recovery-task"),
      title: input.title.trim(),
      description: input.description.trim(),
      assignedTo: input.assignedTo.trim(),
      status: "PENDING",
      notes: []
    });

    plan.updatedAt = new Date().toISOString();

    return this.clonePlan(plan);
  }

  startRecovery(
    planId: string
  ): RecoveryPlan {
    const plan = this.requirePlan(planId);

    if (
      plan.status !== "PLANNED" &&
      plan.status !== "READY"
    ) {
      throw new Error(
        "Only planned or ready recovery plans can be started."
      );
    }

    plan.status = "IN_PROGRESS";
    plan.startedAt = new Date().toISOString();
    plan.updatedAt = plan.startedAt;

    return this.clonePlan(plan);
  }

  updateTaskStatus(
    planId: string,
    taskId: string,
    status: RecoveryTaskStatus,
    note?: string
  ): RecoveryPlan {
    const plan = this.requirePlan(planId);
    const task = plan.tasks.find(
      (item) => item.id === taskId
    );

    if (!task) {
      throw new Error(
        `Recovery task not found: ${taskId}`
      );
    }

    if (
      plan.status === "COMPLETED" ||
      plan.status === "CANCELLED"
    ) {
      throw new Error(
        "Tasks cannot be updated in a closed recovery plan."
      );
    }

    task.status = status;

    if (status === "COMPLETED") {
      task.completedAt = new Date().toISOString();
    } else {
      task.completedAt = undefined;
    }

    if (note?.trim()) {
      task.notes.push(note.trim());
    }

    plan.updatedAt = new Date().toISOString();

    if (status === "BLOCKED") {
      plan.status = "BLOCKED";
    } else if (
      plan.status === "BLOCKED" &&
      !plan.tasks.some(
        (item) => item.status === "BLOCKED"
      )
    ) {
      plan.status = "IN_PROGRESS";
    }

    return this.clonePlan(plan);
  }

  markReady(planId: string): RecoveryPlan {
    const plan = this.requirePlan(planId);

    if (
      plan.status !== "PLANNED" ||
      plan.tasks.length === 0
    ) {
      throw new Error(
        "A planned recovery plan with at least one task is required."
      );
    }

    plan.status = "READY";
    plan.updatedAt = new Date().toISOString();

    return this.clonePlan(plan);
  }

  submitForRestorationVerification(
    planId: string
  ): RecoveryPlan {
    const plan = this.requirePlan(planId);

    if (
      plan.status !== "IN_PROGRESS" &&
      plan.status !== "BLOCKED"
    ) {
      throw new Error(
        "Only active recovery plans can be submitted for verification."
      );
    }

    const unfinishedTasks = plan.tasks.filter(
      (task) => task.status !== "COMPLETED"
    );

    if (unfinishedTasks.length > 0) {
      throw new Error(
        "All recovery tasks must be completed before verification."
      );
    }

    if (plan.tasks.length === 0) {
      throw new Error(
        "A recovery plan must contain tasks before verification."
      );
    }

    plan.status = "RESTORATION_PENDING";
    plan.updatedAt = new Date().toISOString();

    return this.clonePlan(plan);
  }

  verifyRestoration(
    planId: string,
    verificationReference: string
  ): RecoveryPlan {
    const plan = this.requirePlan(planId);

    if (plan.status !== "RESTORATION_PENDING") {
      throw new Error(
        "Recovery plan is not awaiting restoration verification."
      );
    }

    if (!verificationReference.trim()) {
      throw new Error(
        "A restoration verification reference is required."
      );
    }

    plan.restorationVerified = true;
    plan.verificationReference =
      verificationReference.trim();
    plan.status = "COMPLETED";
    plan.completedAt = new Date().toISOString();
    plan.updatedAt = plan.completedAt;

    return this.clonePlan(plan);
  }

  cancelRecovery(
    planId: string,
    reason: string
  ): RecoveryPlan {
    const plan = this.requirePlan(planId);

    if (
      plan.status === "COMPLETED" ||
      plan.status === "CANCELLED"
    ) {
      throw new Error(
        "Recovery plan is already closed."
      );
    }

    if (!reason.trim()) {
      throw new Error(
        "A cancellation reason is required."
      );
    }

    plan.status = "CANCELLED";
    plan.updatedAt = new Date().toISOString();

    return this.clonePlan(plan);
  }

  getOverduePlans(
    referenceDate: Date = new Date()
  ): RecoveryPlan[] {
    return this.listRecoveryPlans().filter(
      (plan) =>
        new Date(plan.targetRestorationDate) <
          referenceDate &&
        plan.status !== "COMPLETED" &&
        plan.status !== "CANCELLED"
    );
  }

  getSummary(
    referenceDate: Date = new Date()
  ): RecoverySummary {
    const plans = this.listRecoveryPlans();

    const count = (status: RecoveryStatus) =>
      plans.filter(
        (plan) => plan.status === status
      ).length;

    return {
      totalPlans: plans.length,
      planned: count("PLANNED") + count("READY"),
      inProgress: count("IN_PROGRESS"),
      blocked: count("BLOCKED"),
      restorationPending: count("RESTORATION_PENDING"),
      completed: count("COMPLETED"),
      cancelled: count("CANCELLED"),
      overdue: this.getOverduePlans(referenceDate).length
    };
  }

  private validatePlanInput(
    input: CreateRecoveryPlanInput
  ): void {
    if (
      !input.title?.trim() ||
      !input.description?.trim() ||
      !input.recoveryOwner?.trim()
    ) {
      throw new Error(
        "Recovery title, description, and owner are required."
      );
    }

    if (
      !Number.isFinite(
        input.recoveryTimeObjectiveHours
      ) ||
      input.recoveryTimeObjectiveHours <= 0
    ) {
      throw new Error(
        "Recovery time objective must be greater than zero."
      );
    }

    if (
      !Number.isFinite(
        input.recoveryPointObjectiveHours
      ) ||
      input.recoveryPointObjectiveHours < 0
    ) {
      throw new Error(
        "Recovery point objective cannot be negative."
      );
    }

    if (
      !input.targetRestorationDate ||
      Number.isNaN(
        new Date(input.targetRestorationDate).getTime()
      )
    ) {
      throw new Error(
        "A valid target restoration date is required."
      );
    }
  }

  private requirePlan(id: string): RecoveryPlan {
    const plan = this.plans.get(id);

    if (!plan) {
      throw new Error(
        `Recovery plan not found: ${id}`
      );
    }

    return plan;
  }

  private clonePlan(plan: RecoveryPlan): RecoveryPlan {
    return {
      ...plan,
      tasks: plan.tasks.map((task) => ({
        ...task,
        notes: [...task.notes]
      }))
    };
  }

  private createId(prefix: string): string {
    return `${prefix}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
  }
}
