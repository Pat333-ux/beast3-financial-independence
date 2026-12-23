
/**
 * BEAST 3.0 — Financial Independence
 * File: continuity-governance.service.ts
 *
 * Purpose:
 * Governance oversight for financial continuity plans.
 *
 * Responsibilities:
 * - Assign accountable governance officers.
 * - Track continuity-plan approval decisions.
 * - Schedule and monitor governance reviews.
 * - Record review outcomes and corrective actions.
 * - Identify overdue approvals and reviews.
 * - Maintain an auditable governance history.
 *
 * Design:
 * - Framework-independent TypeScript.
 * - Repository abstraction for persistent storage.
 * - Audit events for significant governance actions.
 * - No automatic financial transfers or authority delegation.
 */

export type GovernanceStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "rejected"
  | "under_review"
  | "suspended"
  | "retired";

export type ApprovalDecision = "approved" | "rejected";

export type GovernanceReviewOutcome =
  | "satisfactory"
  | "corrective_action_required"
  | "escalation_required";

export interface GovernanceOfficer {
  officerId: string;
  name: string;
  role: string;
  active: boolean;
}

export interface GovernanceApproval {
  approvalId: string;
  planId: string;
  officerId: string;
  decision: ApprovalDecision;
  rationale: string;
  decidedAt: string;
}

export interface GovernanceReview {
  reviewId: string;
  planId: string;
  reviewerId: string;
  scheduledAt: string;
  completedAt?: string;
  outcome?: GovernanceReviewOutcome;
  findings: string[];
  correctiveActions: string[];
}

export interface FinancialContinuityGovernancePlan {
  planId: string;
  title: string;
  description: string;
  responsibleOfficerId: string;
  status: GovernanceStatus;
  createdAt: string;
  updatedAt: string;
  nextReviewAt: string;
  reviewIntervalDays: number;
  approvals: GovernanceApproval[];
  reviews: GovernanceReview[];
  version: number;
}

export interface GovernanceAuditEvent {
  eventId: string;
  planId: string;
  actorId: string;
  eventType: string;
  details: Record<string, unknown>;
  occurredAt: string;
}

export interface GovernanceRepository {
  getPlan(
    planId: string
  ): Promise<FinancialContinuityGovernancePlan | null>;

  savePlan(
    plan: FinancialContinuityGovernancePlan
  ): Promise<void>;

  listPlans(): Promise<FinancialContinuityGovernancePlan[]>;

  getOfficer(
    officerId: string
  ): Promise<GovernanceOfficer | null>;

  saveAuditEvent(
    event: GovernanceAuditEvent
  ): Promise<void>;
}

export interface CreateGovernancePlanInput {
  planId: string;
  title: string;
  description: string;
  responsibleOfficerId: string;
  reviewIntervalDays: number;
  actorId: string;
}

export interface RecordApprovalInput {
  planId: string;
  officerId: string;
  decision: ApprovalDecision;
  rationale: string;
}

export interface ScheduleReviewInput {
  planId: string;
  reviewerId: string;
  scheduledAt: string;
}

export interface CompleteReviewInput {
  planId: string;
  reviewId: string;
  reviewerId: string;
  outcome: GovernanceReviewOutcome;
  findings: string[];
  correctiveActions: string[];
}

export class ContinuityGovernanceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContinuityGovernanceError";
  }
}

export class ContinuityGovernanceService {
  constructor(
    private readonly repository: GovernanceRepository
  ) {}

  /**
   * Creates a new governance-controlled continuity plan.
   */
  async createPlan(
    input: CreateGovernancePlanInput
  ): Promise<FinancialContinuityGovernancePlan> {
    this.requireText(input.planId, "Plan ID");
    this.requireText(input.title, "Plan title");
    this.requireText(input.responsibleOfficerId, "Responsible officer");
    this.requireText(input.actorId, "Actor ID");

    if (
      !Number.isInteger(input.reviewIntervalDays) ||
      input.reviewIntervalDays < 1
    ) {
      throw new ContinuityGovernanceError(
        "Review interval must be a positive whole number."
      );
    }

    const existing = await this.repository.getPlan(input.planId);

    if (existing) {
      throw new ContinuityGovernanceError(
        "A governance plan with this ID already exists."
      );
    }

    await this.requireActiveOfficer(input.responsibleOfficerId);

    const now = new Date();
    const nextReview = this.addDays(
      now,
      input.reviewIntervalDays
    );

    const plan: FinancialContinuityGovernancePlan = {
      planId: input.planId,
      title: input.title.trim(),
      description: input.description.trim(),
      responsibleOfficerId: input.responsibleOfficerId,
      status: "draft",
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      nextReviewAt: nextReview.toISOString(),
      reviewIntervalDays: input.reviewIntervalDays,
      approvals: [],
      reviews: [],
      version: 1
    };

    await this.repository.savePlan(plan);

    await this.audit(
      plan.planId,
      input.actorId,
      "GOVERNANCE_PLAN_CREATED",
      {
        responsibleOfficerId: input.responsibleOfficerId,
        reviewIntervalDays: input.reviewIntervalDays
      }
    );

    return plan;
  }

  /**
   * Assigns a new responsible officer.
   */
  async assignResponsibleOfficer(
    planId: string,
    officerId: string,
    actorId: string
  ): Promise<FinancialContinuityGovernancePlan> {
    const plan = await this.requirePlan(planId);

    await this.requireActiveOfficer(officerId);

    const previousOfficerId = plan.responsibleOfficerId;

    plan.responsibleOfficerId = officerId;
    plan.updatedAt = new Date().toISOString();
    plan.version += 1;

    await this.repository.savePlan(plan);

    await this.audit(
      planId,
      actorId,
      "RESPONSIBLE_OFFICER_CHANGED",
      {
        previousOfficerId,
        newOfficerId: officerId
      }
    );

    return plan;
  }

  /**
   * Submits a draft or rejected plan for approval.
   */
  async submitForApproval(
    planId: string,
    actorId: string
  ): Promise<FinancialContinuityGovernancePlan> {
    const plan = await this.requirePlan(planId);

    if (
      plan.status !== "draft" &&
      plan.status !== "rejected"
    ) {
      throw new ContinuityGovernanceError(
        "Only draft or rejected plans can be submitted for approval."
      );
    }

    plan.status = "pending_approval";
    plan.updatedAt = new Date().toISOString();
    plan.version += 1;

    await this.repository.savePlan(plan);

    await this.audit(
      planId,
      actorId,
      "GOVERNANCE_APPROVAL_REQUESTED",
      {
        submittedVersion: plan.version
      }
    );

    return plan;
  }

  /**
   * Records an approval or rejection decision.
   *
   * The responsible officer cannot approve their own plan.
   */
  async recordApproval(
    input: RecordApprovalInput
  ): Promise<FinancialContinuityGovernancePlan> {
    const plan = await this.requirePlan(input.planId);

    if (plan.status !== "pending_approval") {
      throw new ContinuityGovernanceError(
        "The plan is not awaiting approval."
      );
    }

    if (input.officerId === plan.responsibleOfficerId) {
      throw new ContinuityGovernanceError(
        "The responsible officer cannot approve their own plan."
      );
    }

    await this.requireActiveOfficer(input.officerId);

    this.requireText(input.rationale, "Approval rationale");

    const approval: GovernanceApproval = {
      approvalId: this.createId("approval"),
      planId: input.planId,
      officerId: input.officerId,
      decision: input.decision,
      rationale: input.rationale.trim(),
      decidedAt: new Date().toISOString()
    };

    plan.approvals.push(approval);

    plan.status =
      input.decision === "approved"
        ? "approved"
        : "rejected";

    plan.updatedAt = new Date().toISOString();
    plan.version += 1;

    await this.repository.savePlan(plan);

    await this.audit(
      input.planId,
      input.officerId,
      "GOVERNANCE_APPROVAL_RECORDED",
      {
        approvalId: approval.approvalId,
        decision: input.decision,
        rationale: input.rationale
      }
    );

    return plan;
  }

  /**
   * Schedules a formal governance review.
   */
  async scheduleReview(
    input: ScheduleReviewInput
  ): Promise<FinancialContinuityGovernancePlan> {
    const plan = await this.requirePlan(input.planId);

    await this.requireActiveOfficer(input.reviewerId);

    const scheduledDate = new Date(input.scheduledAt);

    if (Number.isNaN(scheduledDate.getTime())) {
      throw new ContinuityGovernanceError(
        "A valid review date is required."
      );
    }

    if (scheduledDate.getTime() < Date.now()) {
      throw new ContinuityGovernanceError(
        "A new review cannot be scheduled in the past."
      );
    }

    const review: GovernanceReview = {
      reviewId: this.createId("review"),
      planId: input.planId,
      reviewerId: input.reviewerId,
      scheduledAt: scheduledDate.toISOString(),
      findings: [],
      correctiveActions: []
    };

    plan.reviews.push(review);
    plan.updatedAt = new Date().toISOString();
    plan.version += 1;

    await this.repository.savePlan(plan);

    await this.audit(
      input.planId,
      input.reviewerId,
      "GOVERNANCE_REVIEW_SCHEDULED",
      {
        reviewId: review.reviewId,
        scheduledAt: review.scheduledAt
      }
    );

    return plan;
  }

  /**
   * Completes a scheduled governance review.
   */
  async completeReview(
    input: CompleteReviewInput
  ): Promise<FinancialContinuityGovernancePlan> {
    const plan = await this.requirePlan(input.planId);

    await this.requireActiveOfficer(input.reviewerId);

    const review = plan.reviews.find(
      item => item.reviewId === input.reviewId
    );

    if (!review) {
      throw new ContinuityGovernanceError(
        "The requested governance review does not exist."
      );
    }

    if (review.completedAt) {
      throw new ContinuityGovernanceError(
        "This governance review has already been completed."
      );
    }

    if (review.reviewerId !== input.reviewerId) {
      throw new ContinuityGovernanceError(
        "Only the assigned reviewer may complete this review."
      );
    }

    review.completedAt = new Date().toISOString();
    review.outcome = input.outcome;
    review.findings = input.findings.map(value => value.trim());
    review.correctiveActions = input.correctiveActions.map(
      value => value.trim()
    );

    if (input.outcome === "corrective_action_required") {
      plan.status = "under_review";
    }

    if (input.outcome === "escalation_required") {
      plan.status = "suspended";
    }

    if (input.outcome === "satisfactory") {
      plan.nextReviewAt = this.addDays(
        new Date(),
        plan.reviewIntervalDays
      ).toISOString();

      if (plan.status === "under_review") {
        plan.status = "approved";
      }
    }

    plan.updatedAt = new Date().toISOString();
    plan.version += 1;

    await this.repository.savePlan(plan);

    await this.audit(
      input.planId,
      input.reviewerId,
      "GOVERNANCE_REVIEW_COMPLETED",
      {
        reviewId: review.reviewId,
        outcome: input.outcome,
        findingsCount: review.findings.length,
        correctiveActionsCount:
          review.correctiveActions.length
      }
    );

    return plan;
  }

  /**
   * Retires a continuity plan from active governance.
   */
  async retirePlan(
    planId: string,
    actorId: string,
    rationale: string
  ): Promise<FinancialContinuityGovernancePlan> {
    const plan = await this.requirePlan(planId);

    this.requireText(rationale, "Retirement rationale");

    if (plan.status === "retired") {
      throw new ContinuityGovernanceError(
        "This plan has already been retired."
      );
    }

    plan.status = "retired";
    plan.updatedAt = new Date().toISOString();
    plan.version += 1;

    await this.repository.savePlan(plan);

    await this.audit(
      planId,
      actorId,
      "GOVERNANCE_PLAN_RETIRED",
      {
        rationale: rationale.trim()
      }
    );

    return plan;
  }

  /**
   * Returns plans whose scheduled governance review is overdue.
   */
  async getOverdueReviews(): Promise<
    FinancialContinuityGovernancePlan[]
  > {
    const plans = await this.repository.listPlans();
    const now = Date.now();

    return plans.filter(plan => {
      if (
        plan.status === "retired" ||
        plan.status === "suspended"
      ) {
        return false;
      }

      const hasOverdueScheduledReview = plan.reviews.some(
        review =>
          !review.completedAt &&
          new Date(review.scheduledAt).getTime() < now
      );

      const nextReviewIsOverdue =
        new Date(plan.nextReviewAt).getTime() < now;

      return (
        hasOverdueScheduledReview ||
        nextReviewIsOverdue
      );
    });
  }

  /**
   * Returns plans awaiting an approval decision.
   */
  async getPendingApprovals(): Promise<
    FinancialContinuityGovernancePlan[]
  > {
    const plans = await this.repository.listPlans();

    return plans.filter(
      plan => plan.status === "pending_approval"
    );
  }

  /**
   * Returns a governance overview for authorized reporting.
   */
  async getGovernanceSummary(): Promise<{
    totalPlans: number;
    draftPlans: number;
    pendingApprovals: number;
    approvedPlans: number;
    rejectedPlans: number;
    underReviewPlans: number;
    suspendedPlans: number;
    retiredPlans: number;
    overdueReviews: number;
  }> {
    const plans = await this.repository.listPlans();
    const overdue = await this.getOverdueReviews();

    return {
      totalPlans: plans.length,
      draftPlans: this.count(plans, "draft"),
      pendingApprovals: this.count(
        plans,
        "pending_approval"
      ),
      approvedPlans: this.count(plans, "approved"),
      rejectedPlans: this.count(plans, "rejected"),
      underReviewPlans: this.count(plans, "under_review"),
      suspendedPlans: this.count(plans, "suspended"),
      retiredPlans: this.count(plans, "retired"),
      overdueReviews: overdue.length
    };
  }

  private async requirePlan(
    planId: string
  ): Promise<FinancialContinuityGovernancePlan> {
    const plan = await this.repository.getPlan(planId);

    if (!plan) {
      throw new ContinuityGovernanceError(
        `Governance plan not found: ${planId}`
      );
    }

    return plan;
  }

  private async requireActiveOfficer(
    officerId: string
  ): Promise<GovernanceOfficer> {
    const officer = await this.repository.getOfficer(
      officerId
    );

    if (!officer || !officer.active) {
      throw new ContinuityGovernanceError(
        "A valid active governance officer is required."
      );
    }

    return officer;
  }

  private async audit(
    planId: string,
    actorId: string,
    eventType: string,
    details: Record<string, unknown>
  ): Promise<void> {
    await this.repository.saveAuditEvent({
      eventId: this.createId("audit"),
      planId,
      actorId,
      eventType,
      details,
      occurredAt: new Date().toISOString()
    });
  }

  private count(
    plans: FinancialContinuityGovernancePlan[],
    status: GovernanceStatus
  ): number {
    return plans.filter(
      plan => plan.status === status
    ).length;
  }

  private requireText(
    value: string,
    field: string
  ): void {
    if (!value || !value.trim()) {
      throw new ContinuityGovernanceError(
        `${field} is required.`
      );
    }
  }

  private addDays(date: Date, days: number): Date {
    const result = new Date(date);
    result.setUTCDate(result.getUTCDate() + days);
    return result;
  }

  private createId(prefix: string): string {
    return `${prefix}_${crypto.randomUUID()}`;
  }
}
