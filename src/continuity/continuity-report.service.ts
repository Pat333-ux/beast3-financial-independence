
/**
 * BEAST 3.0 — Financial Independence Engine
 * Unified Continuity Reporting Service
 *
 * File: src/continuity/continuity-report.service.ts
 *
 * Responsibilities:
 * - Consolidate financial continuity assessments.
 * - Report emergency reserve adequacy.
 * - Summarize financial risk findings.
 * - Track operational disruption status.
 * - Report recovery progress.
 * - Generate executive continuity summaries.
 * - Preserve report history.
 *
 * Security:
 * - Reporting only; no financial transactions.
 * - Source information must be verified.
 * - Reports are snapshots, not live financial guarantees.
 */

export type ReportStatus =
  | "HEALTHY"
  | "WARNING"
  | "CRITICAL"
  | "INCOMPLETE";

export interface ContinuityReportInput {
  organizationName: string;
  reportingPeriod: string;

  reserveTarget: number;
  availableReserves: number;

  monthlyIncome: number;
  monthlyExpenses: number;

  financialRiskScore: number;

  activeDisruptions: number;
  totalRecoveryActions: number;
  completedRecoveryActions: number;

  dataVerified: boolean;
}

export interface ContinuityReportFinding {
  category:
    | "RESERVES"
    | "OPERATIONS"
    | "FINANCIAL_RISK"
    | "RECOVERY"
    | "DATA_QUALITY";

  severity: "LOW" | "MODERATE" | "HIGH" | "CRITICAL";

  description: string;
  recommendation: string;
}

export interface ContinuityReport {
  reportId: string;
  organizationName: string;
  reportingPeriod: string;
  generatedAt: string;

  overallStatus: ReportStatus;

  financialSummary: {
    availableReserves: number;
    reserveTarget: number;
    reserveCoveragePercentage: number;
    monthlyOperatingBalance: number;
  };

  operationalSummary: {
    activeDisruptions: number;
    totalRecoveryActions: number;
    completedRecoveryActions: number;
    recoveryCompletionPercentage: number;
  };

  financialRiskScore: number;

  findings: ContinuityReportFinding[];
  executiveRecommendations: string[];
}

export class ContinuityReportService {
  private readonly reportHistory: ContinuityReport[] = [];

  private sequence = 0;

  private validate(input: ContinuityReportInput): void {
    const numericValues = [
      input.reserveTarget,
      input.availableReserves,
      input.monthlyIncome,
      input.monthlyExpenses,
      input.financialRiskScore,
      input.activeDisruptions,
      input.totalRecoveryActions,
      input.completedRecoveryActions,
    ];

    if (numericValues.some((value) => !Number.isFinite(value))) {
      throw new Error(
        "All reporting values must be finite numbers."
      );
    }

    if (
      numericValues.some((value) => value < 0)
    ) {
      throw new Error(
        "Reporting values cannot be negative."
      );
    }

    if (input.financialRiskScore > 100) {
      throw new Error(
        "Financial risk score cannot exceed 100."
      );
    }

    if (
      input.completedRecoveryActions >
      input.totalRecoveryActions
    ) {
      throw new Error(
        "Completed recovery actions cannot exceed total actions."
      );
    }

    if (
      !input.organizationName.trim() ||
      !input.reportingPeriod.trim()
    ) {
      throw new Error(
        "Organization name and reporting period are required."
      );
    }
  }

  private determineStatus(
    findings: ContinuityReportFinding[],
    dataVerified: boolean
  ): ReportStatus {
    if (!dataVerified) {
      return "INCOMPLETE";
    }

    if (
      findings.some(
        (finding) => finding.severity === "CRITICAL"
      )
    ) {
      return "CRITICAL";
    }

    if (
      findings.some(
        (finding) => finding.severity === "HIGH"
      )
    ) {
      return "WARNING";
    }

    return "HEALTHY";
  }

  generateReport(
    input: ContinuityReportInput
  ): ContinuityReport {
    this.validate(input);

    const findings: ContinuityReportFinding[] = [];

    // Reserve analysis
    const reserveCoveragePercentage =
      input.reserveTarget > 0
        ? Math.min(
            100,
            (input.availableReserves /
              input.reserveTarget) *
              100
          )
        : 100;

    if (reserveCoveragePercentage < 50) {
      findings.push({
        category: "RESERVES",
        severity: "CRITICAL",
        description:
          "Emergency reserves are below 50% of the established target.",
        recommendation:
          "Prioritize reserve rebuilding and review essential operating obligations.",
      });
    } else if (reserveCoveragePercentage < 100) {
      findings.push({
        category: "RESERVES",
        severity: "MODERATE",
        description:
          "Emergency reserves have not reached their established target.",
        recommendation:
          "Continue planned reserve allocations and monitor reserve adequacy.",
      });
    }

    // Financial risk analysis
    if (input.financialRiskScore >= 80) {
      findings.push({
        category: "FINANCIAL_RISK",
        severity: "CRITICAL",
        description:
          "Financial risk assessment indicates critical exposure.",
        recommendation:
          "Initiate an executive financial review and evaluate corrective actions.",
      });
    } else if (input.financialRiskScore >= 60) {
      findings.push({
        category: "FINANCIAL_RISK",
        severity: "HIGH",
        description:
          "Financial risk assessment indicates elevated exposure.",
        recommendation:
          "Review the underlying risk findings and establish mitigation priorities.",
      });
    }

    // Operating balance analysis
    const monthlyOperatingBalance =
      input.monthlyIncome - input.monthlyExpenses;

    if (monthlyOperatingBalance < 0) {
      findings.push({
        category: "OPERATIONS",
        severity: "CRITICAL",
        description:
          "Reported monthly operating expenses exceed income.",
        recommendation:
          "Review operating costs, funding commitments, and cash-flow requirements.",
      });
    }

    // Disruption analysis
    if (input.activeDisruptions > 0) {
      findings.push({
        category: "OPERATIONS",
        severity: "HIGH",
        description:
          `${input.activeDisruptions} active operational disruptions require attention.`,
        recommendation:
          "Review active disruptions and assign appropriate recovery responsibilities.",
      });
    }

    // Recovery analysis
    const recoveryCompletionPercentage =
      input.totalRecoveryActions > 0
        ? Math.round(
            (input.completedRecoveryActions /
              input.totalRecoveryActions) *
              100
          )
        : 100;

    if (
      input.totalRecoveryActions > 0 &&
      recoveryCompletionPercentage < 50
    ) {
      findings.push({
        category: "RECOVERY",
        severity: "HIGH",
        description:
          "Recovery action completion is below 50%.",
        recommendation:
          "Review blocked and incomplete recovery actions.",
      });
    }

    // Data verification
    if (!input.dataVerified) {
      findings.push({
        category: "DATA_QUALITY",
        severity: "HIGH",
        description:
          "Financial or operational source information has not been fully verified.",
        recommendation:
          "Verify source records before relying on this report for executive decisions.",
      });
    }

    const executiveRecommendations = [
      ...new Set(
        findings.map(
          (finding) => finding.recommendation
        )
      ),
    ];

    if (executiveRecommendations.length === 0) {
      executiveRecommendations.push(
        "Continue routine financial oversight, reserve monitoring, and operational continuity reviews."
      );
    }

    this.sequence += 1;

    const report: ContinuityReport = {
      reportId: `CONT-${Date.now()}-${this.sequence}`,
      organizationName: input.organizationName,
      reportingPeriod: input.reportingPeriod,
      generatedAt: new Date().toISOString(),

      overallStatus: this.determineStatus(
        findings,
        input.dataVerified
      ),

      financialSummary: {
        availableReserves: input.availableReserves,
        reserveTarget: input.reserveTarget,
        reserveCoveragePercentage,
        monthlyOperatingBalance,
      },

      operationalSummary: {
        activeDisruptions: input.activeDisruptions,
        totalRecoveryActions: input.totalRecoveryActions,
        completedRecoveryActions:
          input.completedRecoveryActions,
        recoveryCompletionPercentage,
      },

      financialRiskScore: input.financialRiskScore,

      findings,
      executiveRecommendations,
    };

    this.reportHistory.push(report);

    return this.cloneReport(report);
  }

  getLatestReport(): ContinuityReport | null {
    const latest = this.reportHistory.at(-1);

    return latest ? this.cloneReport(latest) : null;
  }

  getReportHistory(): ContinuityReport[] {
    return this.reportHistory.map((report) =>
      this.cloneReport(report)
    );
  }

  getReportById(reportId: string): ContinuityReport {
    const report = this.reportHistory.find(
      (item) => item.reportId === reportId
    );

    if (!report) {
      throw new Error("Continuity report not found.");
    }

    return this.cloneReport(report);
  }

  private cloneReport(
    report: ContinuityReport
  ): ContinuityReport {
    return {
      ...report,
      financialSummary: {
        ...report.financialSummary,
      },
      operationalSummary: {
        ...report.operationalSummary,
      },
      findings: report.findings.map((finding) => ({
        ...finding,
      })),
      executiveRecommendations: [
        ...report.executiveRecommendations,
      ],
    };
  }
}
