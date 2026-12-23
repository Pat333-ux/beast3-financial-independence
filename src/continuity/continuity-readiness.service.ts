
/**
 * BEAST 3.0 — Financial Independence Engine
 * Continuity Readiness Service
 *
 * File: src/continuity/continuity-readiness.service.ts
 *
 * Responsibilities:
 * - Evaluate organizational continuity readiness.
 * - Assess financial reserve preparedness.
 * - Evaluate operational documentation.
 * - Verify responsibility assignments.
 * - Assess recovery planning.
 * - Evaluate audit and oversight readiness.
 * - Calculate deterministic readiness scores.
 * - Generate improvement recommendations.
 *
 * Security:
 * - Assessment only; no financial transactions.
 * - Scores do not constitute certification.
 * - Evidence must be independently verified.
 */

export type ReadinessLevel =
  | "NOT_READY"
  | "DEVELOPING"
  | "FUNCTIONAL"
  | "RESILIENT";

export type ReadinessCategory =
  | "FINANCIAL_RESERVES"
  | "OPERATIONAL_DOCUMENTATION"
  | "RESPONSIBILITY_ASSIGNMENTS"
  | "RECOVERY_PLANNING"
  | "AUDIT_CONTROLS"
  | "DEPENDENCY_MANAGEMENT";

export interface ReadinessInput {
  financialReserveCoverage: number;
  operationalProceduresDocumented: boolean;
  responsiblePersonnelAssigned: boolean;
  recoveryPlanDocumented: boolean;
  auditControlsImplemented: boolean;
  criticalDependenciesIdentified: boolean;
  evidenceVerified: boolean;
  reportingPeriod: string;
}

export interface ReadinessFinding {
  category: ReadinessCategory;
  score: number;
  level: ReadinessLevel;
  description: string;
  recommendation: string;
}

export interface ReadinessAssessment {
  assessmentId: string;
  assessedAt: string;
  reportingPeriod: string;
  overallScore: number;
  readinessLevel: ReadinessLevel;
  findings: ReadinessFinding[];
  recommendations: string[];
  evidenceVerified: boolean;
}

export class ContinuityReadinessService {
  private readonly assessmentHistory:
    ReadinessAssessment[] = [];

  private readonly weights: Record<
    ReadinessCategory,
    number
  > = {
    FINANCIAL_RESERVES: 25,
    OPERATIONAL_DOCUMENTATION: 20,
    RESPONSIBILITY_ASSIGNMENTS: 15,
    RECOVERY_PLANNING: 20,
    AUDIT_CONTROLS: 10,
    DEPENDENCY_MANAGEMENT: 10,
  };

  private validate(input: ReadinessInput): void {
    if (
      !Number.isFinite(input.financialReserveCoverage) ||
      input.financialReserveCoverage < 0
    ) {
      throw new Error(
        "Financial reserve coverage must be a non-negative finite number."
      );
    }

    if (!input.reportingPeriod.trim()) {
      throw new Error(
        "A reporting period is required."
      );
    }
  }

  private classify(score: number): ReadinessLevel {
    if (score < 40) return "NOT_READY";
    if (score < 60) return "DEVELOPING";
    if (score < 80) return "FUNCTIONAL";
    return "RESILIENT";
  }

  private createFinding(
    category: ReadinessCategory,
    score: number,
    description: string,
    recommendation: string
  ): ReadinessFinding {
    return {
      category,
      score,
      level: this.classify(score),
      description,
      recommendation,
    };
  }

  assess(
    input: ReadinessInput
  ): ReadinessAssessment {
    this.validate(input);

    const findings: ReadinessFinding[] = [];

    // Financial reserve readiness
    const reserveScore = Math.min(
      100,
      (input.financialReserveCoverage / 6) * 100
    );

    findings.push(
      this.createFinding(
        "FINANCIAL_RESERVES",
        reserveScore,
        `Financial reserve coverage: ${input.financialReserveCoverage.toFixed(2)} months.`,
        reserveScore < 100
          ? "Develop a reserve-building plan targeting six months of operating expenses."
          : "Maintain reserve coverage and conduct periodic adequacy reviews."
      )
    );

    // Operational documentation
    findings.push(
      this.createFinding(
        "OPERATIONAL_DOCUMENTATION",
        input.operationalProceduresDocumented ? 100 : 0,
        input.operationalProceduresDocumented
          ? "Operational procedures are documented."
          : "Operational procedures have not been verified as documented.",
        input.operationalProceduresDocumented
          ? "Review and periodically update operational procedures."
          : "Document essential operational processes and responsibilities."
      )
    );

    // Responsibility assignments
    findings.push(
      this.createFinding(
        "RESPONSIBILITY_ASSIGNMENTS",
        input.responsiblePersonnelAssigned ? 100 : 0,
        input.responsiblePersonnelAssigned
          ? "Responsible personnel have been assigned."
          : "Operational responsibility assignments are incomplete.",
        input.responsiblePersonnelAssigned
          ? "Review responsibility assignments and succession coverage."
          : "Assign accountable personnel and establish backup coverage."
      )
    );

    // Recovery planning
    findings.push(
      this.createFinding(
        "RECOVERY_PLANNING",
        input.recoveryPlanDocumented ? 100 : 0,
        input.recoveryPlanDocumented
          ? "A recovery plan has been documented."
          : "A documented recovery plan has not been verified.",
        input.recoveryPlanDocumented
          ? "Test recovery procedures and document the results."
          : "Establish recovery procedures and operational restoration priorities."
      )
    );

    // Audit controls
    findings.push(
      this.createFinding(
        "AUDIT_CONTROLS",
        input.auditControlsImplemented ? 100 : 0,
        input.auditControlsImplemented
          ? "Audit controls have been implemented."
          : "Audit and oversight controls require attention.",
        input.auditControlsImplemented
          ? "Review audit controls and access permissions periodically."
          : "Establish accountability, audit logging, and review procedures."
      )
    );

    // Critical dependencies
    findings.push(
      this.createFinding(
        "DEPENDENCY_MANAGEMENT",
        input.criticalDependenciesIdentified ? 100 : 0,
        input.criticalDependenciesIdentified
          ? "Critical operational dependencies have been identified."
          : "Critical dependencies have not been fully identified.",
        input.criticalDependenciesIdentified
          ? "Maintain and periodically validate the dependency inventory."
          : "Identify critical suppliers, systems, services, and external dependencies."
      )
    );

    const weightedScore = findings.reduce(
      (total, finding) =>
        total +
        finding.score * this.weights[finding.category],
      0
    ) / 100;

    // Unverified evidence limits the reported readiness.
    const overallScore = input.evidenceVerified
      ? Math.round(weightedScore)
      : Math.min(39, Math.round(weightedScore));

    const recommendations = [
      ...new Set(
        findings
          .filter((finding) => finding.score < 100)
          .map((finding) => finding.recommendation)
      ),
    ];

    if (!input.evidenceVerified) {
      recommendations.unshift(
        "Verify supporting evidence before treating this assessment as an established readiness result."
      );
    }

    if (recommendations.length === 0) {
      recommendations.push(
        "Maintain current readiness controls and conduct periodic continuity exercises."
      );
    }

    const assessment: ReadinessAssessment = {
      assessmentId: `READY-${Date.now()}-${this.assessmentHistory.length + 1}`,
      assessedAt: new Date().toISOString(),
      reportingPeriod: input.reportingPeriod,
      overallScore,
      readinessLevel: this.classify(overallScore),
      findings,
      recommendations,
      evidenceVerified: input.evidenceVerified,
    };

    this.assessmentHistory.push(assessment);

    return this.cloneAssessment(assessment);
  }

  getLatestAssessment(): ReadinessAssessment | null {
    const latest = this.assessmentHistory.at(-1);

    return latest
      ? this.cloneAssessment(latest)
      : null;
  }

  getAssessmentHistory(): ReadinessAssessment[] {
    return this.assessmentHistory.map(
      (assessment) =>
        this.cloneAssessment(assessment)
    );
  }

  private cloneAssessment(
    assessment: ReadinessAssessment
  ): ReadinessAssessment {
    return {
      ...assessment,
      findings: assessment.findings.map(
        (finding) => ({ ...finding })
      ),
      recommendations: [
        ...assessment.recommendations,
      ],
    };
  }
}
