
import {
  ContinuityActionTrackerService,
  ContinuityActionSummary
} from "./continuity-action-tracker.service";

import {
  ContinuityEscalationService,
  EscalationSummary
} from "./continuity-escalation.service";

export type ContinuityHealthStatus =
  | "HEALTHY"
  | "ATTENTION_REQUIRED"
  | "AT_RISK"
  | "CRITICAL";

export interface ContinuityReadinessSnapshot {
  score: number;
  level:
    | "NOT_READY"
    | "DEVELOPING"
    | "FUNCTIONAL"
    | "RESILIENT";
  evidenceVerified: boolean;
  assessedAt: string;
}

export interface FinancialRiskSnapshot {
  totalRisks: number;
  criticalRisks: number;
  highRisks: number;
  unresolvedRisks: number;
  assessedAt: string;
}

export interface ContinuityDashboard {
  generatedAt: string;
  healthStatus: ContinuityHealthStatus;
  readiness: ContinuityReadinessSnapshot;
  actions: ContinuityActionSummary;
  escalations: EscalationSummary;
  financialRisks: FinancialRiskSnapshot;
  indicators: string[];
}

export class ContinuityDashboardService {
  constructor(
    private readonly actionTracker:
      ContinuityActionTrackerService,
    private readonly escalationService:
      ContinuityEscalationService
  ) {}

  generateDashboard(
    readiness: ContinuityReadinessSnapshot,
    financialRisks: FinancialRiskSnapshot
  ): ContinuityDashboard {
    this.validateReadiness(readiness);
    this.validateFinancialRisks(financialRisks);

    const actions = this.actionTracker.getSummary();
    const escalations = this.escalationService.getSummary();

    const healthStatus = this.calculateHealthStatus(
      readiness,
      actions,
      escalations,
      financialRisks
    );

    return {
      generatedAt: new Date().toISOString(),
      healthStatus,
      readiness: { ...readiness },
      actions,
      escalations,
      financialRisks: { ...financialRisks },
      indicators: this.generateIndicators(
        readiness,
        actions,
        escalations,
        financialRisks
      )
    };
  }

  private calculateHealthStatus(
    readiness: ContinuityReadinessSnapshot,
    actions: ContinuityActionSummary,
    escalations: EscalationSummary,
    risks: FinancialRiskSnapshot
  ): ContinuityHealthStatus {
    if (
      readiness.score < 40 ||
      !readiness.evidenceVerified ||
      escalations.emergency > 0 ||
      risks.criticalRisks > 0
    ) {
      return "CRITICAL";
    }

    if (
      readiness.score < 60 ||
      escalations.level3 > 0 ||
      actions.blocked > 0 ||
      risks.highRisks > 0
    ) {
      return "AT_RISK";
    }

    if (
      readiness.score < 80 ||
      actions.overdue > 0 ||
      escalations.active > 0 ||
      risks.unresolvedRisks > 0
    ) {
      return "ATTENTION_REQUIRED";
    }

    return "HEALTHY";
  }

  private generateIndicators(
    readiness: ContinuityReadinessSnapshot,
    actions: ContinuityActionSummary,
    escalations: EscalationSummary,
    risks: FinancialRiskSnapshot
  ): string[] {
    const indicators: string[] = [];

    if (!readiness.evidenceVerified) {
      indicators.push(
        "Readiness evidence has not been verified."
      );
    }

    if (readiness.score < 60) {
      indicators.push(
        "Continuity readiness score requires improvement."
      );
    }

    if (actions.overdue > 0) {
      indicators.push(
        `${actions.overdue} continuity actions are overdue.`
      );
    }

    if (actions.blocked > 0) {
      indicators.push(
        `${actions.blocked} continuity actions are blocked.`
      );
    }

    if (escalations.active > 0) {
      indicators.push(
        `${escalations.active} escalations remain unresolved.`
      );
    }

    if (escalations.emergency > 0) {
      indicators.push(
        "Emergency-level continuity escalations require immediate review."
      );
    }

    if (risks.criticalRisks > 0) {
      indicators.push(
        `${risks.criticalRisks} critical financial risks require review.`
      );
    }

    if (risks.highRisks > 0) {
      indicators.push(
        `${risks.highRisks} high-priority financial risks remain.`
      );
    }

    if (indicators.length === 0) {
      indicators.push(
        "No outstanding continuity indicators were identified by the supplied records."
      );
    }

    return indicators;
  }

  private validateReadiness(
    readiness: ContinuityReadinessSnapshot
  ): void {
    if (
      !Number.isFinite(readiness.score) ||
      readiness.score < 0 ||
      readiness.score > 100
    ) {
      throw new Error(
        "Readiness score must be between 0 and 100."
      );
    }

    if (
      !readiness.assessedAt ||
      Number.isNaN(
        new Date(readiness.assessedAt).getTime()
      )
    ) {
      throw new Error(
        "A valid readiness assessment date is required."
      );
    }
  }

  private validateFinancialRisks(
    risks: FinancialRiskSnapshot
  ): void {
    const values = [
      risks.totalRisks,
      risks.criticalRisks,
      risks.highRisks,
      risks.unresolvedRisks
    ];

    if (
      values.some(
        (value) =>
          !Number.isInteger(value) || value < 0
      )
    ) {
      throw new Error(
        "Financial risk counts must be non-negative integers."
      );
    }

    if (
      risks.criticalRisks > risks.totalRisks ||
      risks.highRisks > risks.totalRisks ||
      risks.unresolvedRisks > risks.totalRisks
    ) {
      throw new Error(
        "Risk category counts cannot exceed total risks."
      );
    }

    if (
      !risks.assessedAt ||
      Number.isNaN(
        new Date(risks.assessedAt).getTime()
      )
    ) {
      throw new Error(
        "A valid financial risk assessment date is required."
      );
    }
  }
}
