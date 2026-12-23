
/**
 * BEAST 3.0 — Financial Independence Engine
 * Business Continuity Planner Service
 *
 * File: src/continuity/business-continuity-planner.service.ts
 *
 * Responsibilities:
 * - Register essential organizational operations.
 * - Identify operational disruptions.
 * - Establish recovery priorities.
 * - Define recovery time and recovery point objectives.
 * - Assign continuity responsibilities.
 * - Track recovery progress.
 * - Generate continuity plans.
 * - Maintain an auditable planning history.
 *
 * Security:
 * - This service does not initiate financial transactions.
 * - Recovery actions require authorized human approval.
 * - Production deployments require persistent storage
 *   and verified role-based access controls.
 */

export type OperationPriority =
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "CRITICAL";

export type DisruptionStatus =
  | "IDENTIFIED"
  | "UNDER_REVIEW"
  | "RESPONSE_ACTIVE"
  | "RECOVERING"
  | "RESOLVED";

export type RecoveryStatus =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "BLOCKED";

export interface EssentialOperation {
  operationId: string;
  name: string;
  description: string;
  priority: OperationPriority;
  responsibleParty: string;
  recoveryTimeObjectiveHours: number;
  recoveryPointObjectiveHours: number;
  dependencies: string[];
  createdAt: string;
  updatedAt: string;
}

export interface OperationalDisruption {
  disruptionId: string;
  operationId: string;
  description: string;
  impact: string;
  status: DisruptionStatus;
  reportedBy: string;
  reportedAt: string;
  resolvedAt?: string;
}

export interface RecoveryAction {
  actionId: string;
  disruptionId: string;
  description: string;
  responsibleParty: string;
  priority: OperationPriority;
  status: RecoveryStatus;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface ContinuityPlan {
  planId: string;
  organizationName: string;
  planVersion: string;
  essentialOperations: EssentialOperation[];
  recoveryActions: RecoveryAction[];
  createdAt: string;
  updatedAt: string;
}

export interface ContinuityAuditEvent {
  eventId: string;
  eventType:
    | "OPERATION_REGISTERED"
    | "DISRUPTION_REPORTED"
    | "DISRUPTION_UPDATED"
    | "RECOVERY_ACTION_CREATED"
    | "RECOVERY_ACTION_UPDATED"
    | "DISRUPTION_RESOLVED";
  entityId: string;
  description: string;
  actor: string;
  timestamp: string;
}

export class BusinessContinuityPlannerService {
  private readonly operations = new Map<
    string,
    EssentialOperation
  >();

  private readonly disruptions = new Map<
    string,
    OperationalDisruption
  >();

  private readonly recoveryActions = new Map<
    string,
    RecoveryAction
  >();

  private readonly auditHistory: ContinuityAuditEvent[] = [];

  private sequence = 0;

  private generateId(prefix: string): string {
    this.sequence += 1;
    return `${prefix}-${this.sequence}`;
  }

  private validateActor(actor: string): void {
    if (!actor || !actor.trim()) {
      throw new Error("A responsible actor is required.");
    }
  }

  private validateDuration(value: number): void {
    if (!Number.isFinite(value) || value < 0) {
      throw new Error(
        "Recovery objectives must be non-negative finite numbers."
      );
    }
  }

  private recordAudit(
    eventType: ContinuityAuditEvent["eventType"],
    entityId: string,
    description: string,
    actor: string
  ): void {
    this.auditHistory.push({
      eventId: this.generateId("AUDIT"),
      eventType,
      entityId,
      description,
      actor,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Register an essential organizational operation.
   */
  registerOperation(
    input: Omit<
      EssentialOperation,
      "operationId" | "createdAt" | "updatedAt"
    >,
    actor: string
  ): EssentialOperation {
    this.validateActor(actor);

    if (!input.name.trim()) {
      throw new Error("Operation name is required.");
    }

    if (!input.responsibleParty.trim()) {
      throw new Error(
        "An operation responsible party is required."
      );
    }

    this.validateDuration(
      input.recoveryTimeObjectiveHours
    );

    this.validateDuration(
      input.recoveryPointObjectiveHours
    );

    const now = new Date().toISOString();

    const operation: EssentialOperation = {
      ...input,
      operationId: this.generateId("OP"),
      dependencies: [...input.dependencies],
      createdAt: now,
      updatedAt: now,
    };

    this.operations.set(operation.operationId, operation);

    this.recordAudit(
      "OPERATION_REGISTERED",
      operation.operationId,
      `Registered essential operation: ${operation.name}`,
      actor
    );

    return { ...operation, dependencies: [...operation.dependencies] };
  }

  /**
   * Retrieve an operation.
   */
  getOperation(operationId: string): EssentialOperation {
    const operation = this.operations.get(operationId);

    if (!operation) {
      throw new Error("Essential operation not found.");
    }

    return {
      ...operation,
      dependencies: [...operation.dependencies],
    };
  }

  /**
   * List all registered essential operations.
   */
  getOperations(): EssentialOperation[] {
    return Array.from(this.operations.values()).map(
      (operation) => ({
        ...operation,
        dependencies: [...operation.dependencies],
      })
    );
  }

  /**
   * Report an operational disruption.
   */
  reportDisruption(
    operationId: string,
    description: string,
    impact: string,
    reportedBy: string
  ): OperationalDisruption {
    this.validateActor(reportedBy);

    if (!this.operations.has(operationId)) {
      throw new Error("Associated operation not found.");
    }

    if (!description.trim() || !impact.trim()) {
      throw new Error(
        "Disruption description and impact are required."
      );
    }

    const disruption: OperationalDisruption = {
      disruptionId: this.generateId("DISRUPTION"),
      operationId,
      description,
      impact,
      status: "IDENTIFIED",
      reportedBy,
      reportedAt: new Date().toISOString(),
    };

    this.disruptions.set(
      disruption.disruptionId,
      disruption
    );

    this.recordAudit(
      "DISRUPTION_REPORTED",
      disruption.disruptionId,
      description,
      reportedBy
    );

    return { ...disruption };
  }

  /**
   * Update disruption status.
   */
  updateDisruptionStatus(
    disruptionId: string,
    status: DisruptionStatus,
    actor: string
  ): OperationalDisruption {
    this.validateActor(actor);

    const disruption = this.disruptions.get(disruptionId);

    if (!disruption) {
      throw new Error("Disruption not found.");
    }

    if (
      disruption.status === "RESOLVED" &&
      status !== "RESOLVED"
    ) {
      throw new Error(
        "Resolved disruptions cannot be reopened through this operation."
      );
    }

    disruption.status = status;

    if (status === "RESOLVED") {
      disruption.resolvedAt = new Date().toISOString();
    }

    this.recordAudit(
      status === "RESOLVED"
        ? "DISRUPTION_RESOLVED"
        : "DISRUPTION_UPDATED",
      disruptionId,
      `Disruption status changed to ${status}.`,
      actor
    );

    return { ...disruption };
  }

  /**
   * Create a recovery action.
   */
  createRecoveryAction(
    disruptionId: string,
    description: string,
    responsibleParty: string,
    priority: OperationPriority,
    actor: string
  ): RecoveryAction {
    this.validateActor(actor);

    if (!this.disruptions.has(disruptionId)) {
      throw new Error("Associated disruption not found.");
    }

    if (!description.trim() || !responsibleParty.trim()) {
      throw new Error(
        "Recovery description and responsible party are required."
      );
    }

    const now = new Date().toISOString();

    const action: RecoveryAction = {
      actionId: this.generateId("RECOVERY"),
      disruptionId,
      description,
      responsibleParty,
      priority,
      status: "NOT_STARTED",
      createdAt: now,
      updatedAt: now,
    };

    this.recoveryActions.set(action.actionId, action);

    this.recordAudit(
      "RECOVERY_ACTION_CREATED",
      action.actionId,
      description,
      actor
    );

    return { ...action };
  }

  /**
   * Update recovery action progress.
   */
  updateRecoveryAction(
    actionId: string,
    status: RecoveryStatus,
    actor: string
  ): RecoveryAction {
    this.validateActor(actor);

    const action = this.recoveryActions.get(actionId);

    if (!action) {
      throw new Error("Recovery action not found.");
    }

    if (action.status === "COMPLETED") {
      throw new Error(
        "Completed recovery actions cannot be modified."
      );
    }

    action.status = status;
    action.updatedAt = new Date().toISOString();

    if (status === "COMPLETED") {
      action.completedAt = action.updatedAt;
    }

    this.recordAudit(
      "RECOVERY_ACTION_UPDATED",
      actionId,
      `Recovery action status changed to ${status}.`,
      actor
    );

    return { ...action };
  }

  /**
   * Retrieve recovery actions for a disruption.
   */
  getRecoveryActions(
    disruptionId: string
  ): RecoveryAction[] {
    return Array.from(this.recoveryActions.values())
      .filter(
        (action) => action.disruptionId === disruptionId
      )
      .map((action) => ({ ...action }));
  }

  /**
   * Generate an organizational continuity plan.
   */
  generatePlan(
    organizationName: string,
    planVersion: string
  ): ContinuityPlan {
    if (!organizationName.trim() || !planVersion.trim()) {
      throw new Error(
        "Organization name and plan version are required."
      );
    }

    const now = new Date().toISOString();

    return {
      planId: this.generateId("PLAN"),
      organizationName,
      planVersion,
      essentialOperations: this.getOperations(),
      recoveryActions: Array.from(
        this.recoveryActions.values()
      ).map((action) => ({ ...action })),
      createdAt: now,
      updatedAt: now,
    };
  }

  /**
   * Retrieve disruption history.
   */
  getDisruptions(): OperationalDisruption[] {
    return Array.from(this.disruptions.values()).map(
      (disruption) => ({ ...disruption })
    );
  }

  /**
   * Retrieve continuity audit history.
   */
  getAuditHistory(): ContinuityAuditEvent[] {
    return this.auditHistory.map((event) => ({ ...event }));
  }

  /**
   * Calculate recovery completion percentage.
   */
  getRecoveryCompletionPercentage(): number {
    const actions = Array.from(
      this.recoveryActions.values()
    );

    if (actions.length === 0) {
      return 0;
    }

    const completed = actions.filter(
      (action) => action.status === "COMPLETED"
    ).length;

    return Math.round(
      (completed / actions.length) * 100
    );
  }
}
