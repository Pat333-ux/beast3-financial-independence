
export interface ContinuityPerformanceInput {
  totalRecoveryPlans: number;
  completedRecoveryPlans: number;
  overdueRecoveryPlans: number;
  totalActions: number;
  completedActions: number;
  overdueActions: number;
  totalEscalations: number;
  resolvedEscalations: number;
  averageRecoveryHours: number;
  targetRecoveryHours: number;
  previousReadinessScore: number;
  currentReadinessScore: number;
  assessedAt: string;
}

export interface ContinuityPerformanceMetrics {
  recoveryCompletionRate: number;
  actionCompletionRate: number;
  escalationResolutionRate: number;
  recoveryTargetAchievementRate: number;
  overdueRecoveryRate: number;
  overdueActionRate: number;
  readinessImprovement: number;
  currentReadinessScore: number;
}

export type ContinuityPerformanceRating =
  | "EXCELLENT"
  | "GOOD"
  | "NEEDS_IMPROVEMENT"
  | "POOR";

export interface ContinuityPerformanceReport {
  id: string;
  generatedAt: string;
  assessedAt: string;
  metrics: ContinuityPerformanceMetrics;
  overallScore: number;
  rating: ContinuityPerformanceRating;
  observations: string[];
}

export class ContinuityPerformanceService {
  generateReport(
    input: ContinuityPerformanceInput
  ): ContinuityPerformanceReport {
    this.validateInput(input);

    const metrics = this.calculateMetrics(input);

    const overallScore = this.calculateOverallScore(
      metrics
    );

    return {
      id: this.createId(),
      generatedAt: new Date().toISOString(),
      assessedAt: new Date(input.assessedAt).toISOString(),
      metrics,
      overallScore,
      rating: this.getRating(overallScore),
      observations: this.generateObservations(metrics)
    };
  }

  private calculateMetrics(
    input: ContinuityPerformanceInput
  ): ContinuityPerformanceMetrics {
    return {
      recoveryCompletionRate: this.percentage(
        input.completedRecoveryPlans,
        input.totalRecoveryPlans
      ),

      actionCompletionRate: this.percentage(
        input.completedActions,
        input.totalActions
      ),

      escalationResolutionRate: this.percentage(
        input.resolvedEscalations,
        input.totalEscalations
      ),

      recoveryTargetAchievementRate:
        input.averageRecoveryHours === 0
          ? 100
          : input.targetRecoveryHours <= 0
            ? 0
            : Math.min(
                100,
                this.percentage(
                  Math.min(
                    input.averageRecoveryHours,
                    input.targetRecoveryHours
                  ),
                  input.targetRecoveryHours
                ) === 0
                  ? 0
                  : (
                      input.averageRecoveryHours <=
                      input.targetRecoveryHours
                        ? 100
                        : 0
                    )
              ),

      overdueRecoveryRate: this.percentage(
        input.overdueRecoveryPlans,
        input.totalRecoveryPlans
      ),

      overdueActionRate: this.percentage(
        input.overdueActions,
        input.totalActions
      ),

      readinessImprovement:
        input.currentReadinessScore -
        input.previousReadinessScore,

      currentReadinessScore:
        input.currentReadinessScore
    };
  }

  private calculateOverallScore(
    metrics: ContinuityPerformanceMetrics
  ): number {
    const score =
      metrics.recoveryCompletionRate * 0.25 +
      metrics.actionCompletionRate * 0.20 +
      metrics.escalationResolutionRate * 0.15 +
      metrics.recoveryTargetAchievementRate * 0.15 +
      (100 - metrics.overdueRecoveryRate) * 0.10 +
      (100 - metrics.overdueActionRate) * 0.05 +
      metrics.currentReadinessScore * 0.10;

    return Math.round(
      Math.max(0, Math.min(100, score))
    );
  }

  private getRating(
    score: number
  ): ContinuityPerformanceRating {
    if (score >= 90) {
      return "EXCELLENT";
    }

    if (score >= 75) {
      return "GOOD";
    }

    if (score >= 50) {
      return "NEEDS_IMPROVEMENT";
    }

    return "POOR";
  }

  private generateObservations(
    metrics: ContinuityPerformanceMetrics
  ): string[] {
    const observations: string[] = [];

    if (metrics.recoveryCompletionRate < 80) {
      observations.push(
        "Recovery plan completion is below the desired threshold."
      );
    }

    if (metrics.actionCompletionRate < 80) {
      observations.push(
        "Corrective action completion requires improvement."
      );
    }

    if (metrics.escalationResolutionRate < 80) {
      observations.push(
        "Escalation resolution performance requires review."
      );
    }

    if (metrics.overdueRecoveryRate > 10) {
      observations.push(
        "Overdue recovery plans exceed the monitoring threshold."
      );
    }

    if (metrics.overdueActionRate > 10) {
      observations.push(
        "Overdue corrective actions exceed the monitoring threshold."
      );
    }

    if (metrics.readinessImprovement < 0) {
      observations.push(
        "Continuity readiness has declined since the previous assessment."
      );
    } else if (metrics.readinessImprovement > 0) {
      observations.push(
        "Continuity readiness has improved since the previous assessment."
      );
    }

    if (observations.length === 0) {
      observations.push(
        "No performance indicators exceeded the configured review thresholds."
      );
    }

    return observations;
  }

  private percentage(
    numerator: number,
    denominator: number
  ): number {
    if (denominator === 0) {
      return 100;
    }

    return Math.round(
      (numerator / denominator) * 100
    );
  }

  private validateInput(
    input: ContinuityPerformanceInput
  ): void {
    const counts = [
      input.totalRecoveryPlans,
      input.completedRecoveryPlans,
      input.overdueRecoveryPlans,
      input.totalActions,
      input.completedActions,
      input.overdueActions,
      input.totalEscalations,
      input.resolvedEscalations
    ];

    if (
      counts.some(
        (value) =>
          !Number.isInteger(value) || value < 0
      )
    ) {
      throw new Error(
        "Performance counts must be non-negative integers."
      );
    }

    if (
      input.completedRecoveryPlans >
        input.totalRecoveryPlans ||
      input.overdueRecoveryPlans >
        input.totalRecoveryPlans ||
      input.completedActions > input.totalActions ||
      input.overdueActions > input.totalActions ||
      input.resolvedEscalations >
        input.totalEscalations
    ) {
      throw new Error(
        "Performance counts cannot exceed their respective totals."
      );
    }

    if (
      !Number.isFinite(input.averageRecoveryHours) ||
      input.averageRecoveryHours < 0 ||
      !Number.isFinite(input.targetRecoveryHours) ||
      input.targetRecoveryHours < 0
    ) {
      throw new Error(
        "Recovery hours must be valid non-negative numbers."
      );
    }

    const scores = [
      input.previousReadinessScore,
      input.currentReadinessScore
    ];

    if (
      scores.some(
        (score) =>
          !Number.isFinite(score) ||
          score < 0 ||
          score > 100
      )
    ) {
      throw new Error(
        "Readiness scores must be between 0 and 100."
      );
    }

    if (
      !input.assessedAt ||
      Number.isNaN(new Date(input.assessedAt).getTime())
    ) {
      throw new Error(
        "A valid assessment date is required."
      );
    }
  }

  private createId(): string {
    return `continuity-performance-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
  }
}
