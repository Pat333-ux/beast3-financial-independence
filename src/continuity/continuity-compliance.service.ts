
export type ContinuityComplianceCategory =
  | "DOCUMENTATION"
  | "RESPONSIBILITY"
  | "RECOVERY_PROCEDURES"
  | "AUDIT_EVIDENCE"
  | "FINANCIAL_CONTROLS"
  | "DEPENDENCY_MANAGEMENT";

export type ComplianceFindingStatus =
  | "PASS"
  | "FAIL"
  | "NOT_VERIFIED"
  | "NOT_APPLICABLE";

export type ComplianceSeverity =
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "CRITICAL";

export interface ContinuityComplianceRequirement {
  id: string;
  title: string;
  description: string;
  category: ContinuityComplianceCategory;
  mandatory: boolean;
  minimumEvidenceReferences: number;
}

export interface ComplianceEvidence {
  referenceId: string;
  description: string;
  verified: boolean;
  verifiedBy?: string;
  verifiedAt?: string;
}

export interface ComplianceFinding {
  requirementId: string;
  requirementTitle: string;
  category: ContinuityComplianceCategory;
  status: ComplianceFindingStatus;
  severity: ComplianceSeverity;
  evidenceCount: number;
  explanation: string;
}

export interface ComplianceAssessment {
  id: string;
  assessedAt: string;
  assessedBy: string;
  findings: ComplianceFinding[];
  totalRequirements: number;
  passed: number;
  failed: number;
  notVerified: number;
  notApplicable: number;
  complianceScore: number;
  overallStatus:
    | "COMPLIANT"
    | "PARTIALLY_COMPLIANT"
    | "NON_COMPLIANT"
    | "INCOMPLETE";
}

export interface RunComplianceAssessmentInput {
  assessedBy: string;
  requirements: ContinuityComplianceRequirement[];
  evidence: Record<string, ComplianceEvidence[]>;
}

export class ContinuityComplianceService {
  private readonly assessments =
    new Map<string, ComplianceAssessment>();

  runAssessment(
    input: RunComplianceAssessmentInput
  ): ComplianceAssessment {
    this.validateInput(input);

    const findings = input.requirements.map(
      (requirement) =>
        this.evaluateRequirement(
          requirement,
          input.evidence[requirement.id] ?? []
        )
    );

    const passed = this.count(findings, "PASS");
    const failed = this.count(findings, "FAIL");
    const notVerified = this.count(
      findings,
      "NOT_VERIFIED"
    );
    const notApplicable = this.count(
      findings,
      "NOT_APPLICABLE"
    );

    const applicable = findings.filter(
      (finding) =>
        finding.status !== "NOT_APPLICABLE"
    );

    const complianceScore =
      applicable.length === 0
        ? 100
        : Math.round(
            (passed / applicable.length) * 100
          );

    const assessment: ComplianceAssessment = {
      id: this.createId(),
      assessedAt: new Date().toISOString(),
      assessedBy: input.assessedBy.trim(),
      findings,
      totalRequirements: findings.length,
      passed,
      failed,
      notVerified,
      notApplicable,
      complianceScore,
      overallStatus: this.calculateOverallStatus(
        findings,
        failed,
        notVerified
      )
    };

    this.assessments.set(
      assessment.id,
      assessment
    );

    return this.cloneAssessment(assessment);
  }

  getAssessment(
    id: string
  ): ComplianceAssessment | undefined {
    const assessment = this.assessments.get(id);

    return assessment
      ? this.cloneAssessment(assessment)
      : undefined;
  }

  listAssessments(): ComplianceAssessment[] {
    return Array.from(this.assessments.values())
      .map((assessment) =>
        this.cloneAssessment(assessment)
      )
      .sort((a, b) =>
        b.assessedAt.localeCompare(a.assessedAt)
      );
  }

  getFindingsByCategory(
    assessmentId: string,
    category: ContinuityComplianceCategory
  ): ComplianceFinding[] {
    const assessment = this.requireAssessment(
      assessmentId
    );

    return assessment.findings
      .filter((finding) =>
        finding.category === category
      )
      .map((finding) => ({ ...finding }));
  }

  getFailedFindings(
    assessmentId: string
  ): ComplianceFinding[] {
    const assessment = this.requireAssessment(
      assessmentId
    );

    return assessment.findings
      .filter((finding) =>
        finding.status === "FAIL"
      )
      .map((finding) => ({ ...finding }));
  }

  private evaluateRequirement(
    requirement: ContinuityComplianceRequirement,
    evidence: ComplianceEvidence[]
  ): ComplianceFinding {
    const verifiedEvidence = evidence.filter(
      (item) =>
        item.verified &&
        item.referenceId.trim() &&
        item.verifiedBy?.trim() &&
        item.verifiedAt &&
        !Number.isNaN(
          new Date(item.verifiedAt).getTime()
        )
    );

    const evidenceCount = verifiedEvidence.length;

    if (
      !requirement.mandatory &&
      evidence.length === 0
    ) {
      return {
        requirementId: requirement.id,
        requirementTitle: requirement.title,
        category: requirement.category,
        status: "NOT_APPLICABLE",
        severity: "LOW",
        evidenceCount,
        explanation:
          "Optional requirement was not applicable to this assessment."
      };
    }

    if (
      evidenceCount >=
      requirement.minimumEvidenceReferences
    ) {
      return {
        requirementId: requirement.id,
        requirementTitle: requirement.title,
        category: requirement.category,
        status: "PASS",
        severity: "LOW",
        evidenceCount,
        explanation:
          "Required verified evidence threshold was satisfied."
      };
    }

    const hasUnverifiedEvidence = evidence.length > 0;

    return {
      requirementId: requirement.id,
      requirementTitle: requirement.title,
      category: requirement.category,
      status: hasUnverifiedEvidence
        ? "NOT_VERIFIED"
        : "FAIL",
      severity: requirement.mandatory
        ? "HIGH"
        : "MEDIUM",
      evidenceCount,
      explanation: hasUnverifiedEvidence
        ? "Evidence exists but has not met verification requirements."
        : "Required evidence is missing."
    };
  }

  private calculateOverallStatus(
    findings: ComplianceFinding[],
    failed: number,
    notVerified: number
  ): ComplianceAssessment["overallStatus"] {
    if (
      findings.some(
        (finding) =>
          finding.status === "NOT_VERIFIED"
      )
    ) {
      return "INCOMPLETE";
    }

    if (failed > 0) {
      return "NON_COMPLIANT";
    }

    if (
      findings.some(
        (finding) =>
          finding.status === "NOT_APPLICABLE"
      )
    ) {
      return "PARTIALLY_COMPLIANT";
    }

    if (notVerified > 0) {
      return "INCOMPLETE";
    }

    return "COMPLIANT";
  }

  private validateInput(
    input: RunComplianceAssessmentInput
  ): void {
    if (!input.assessedBy?.trim()) {
      throw new Error(
        "Assessment reviewer is required."
      );
    }

    if (!Array.isArray(input.requirements)) {
      throw new Error(
        "Requirements must be an array."
      );
    }

    const ids = input.requirements.map(
      (requirement) => requirement.id
    );

    if (new Set(ids).size !== ids.length) {
      throw new Error(
        "Requirement identifiers must be unique."
      );
    }

    for (const requirement of input.requirements) {
      if (
        !requirement.id?.trim() ||
        !requirement.title?.trim() ||
        !requirement.description?.trim()
      ) {
        throw new Error(
          "Every requirement needs an identifier, title, and description."
        );
      }

      if (
        !Number.isInteger(
          requirement.minimumEvidenceReferences
        ) ||
        requirement.minimumEvidenceReferences < 0
      ) {
        throw new Error(
          "Minimum evidence references must be a non-negative integer."
        );
      }
    }
  }

  private count(
    findings: ComplianceFinding[],
    status: ComplianceFindingStatus
  ): number {
    return findings.filter(
      (finding) => finding.status === status
    ).length;
  }

  private requireAssessment(
    id: string
  ): ComplianceAssessment {
    const assessment = this.assessments.get(id);

    if (!assessment) {
      throw new Error(
        `Compliance assessment not found: ${id}`
      );
    }

    return assessment;
  }

  private cloneAssessment(
    assessment: ComplianceAssessment
  ): ComplianceAssessment {
    return {
      ...assessment,
      findings: assessment.findings.map(
        (finding) => ({ ...finding })
      )
    };
  }

  private createId(): string {
    return `continuity-compliance-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
  }
}
