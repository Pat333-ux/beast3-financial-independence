
/**
 * BEAST 3.0 — Financial Independence Engine
 * Financial Risk Monitoring Service
 *
 * File: src/continuity/financial-risk-monitor.service.ts
 *
 * Responsibilities:
 * - Evaluate financial risk indicators.
 * - Calculate deterministic risk scores.
 * - Detect reserve deficiencies.
 * - Identify operating deficits.
 * - Monitor income instability.
 * - Identify excessive expense pressure.
 * - Generate corrective recommendations.
 * - Maintain risk assessment history.
 *
 * This service is informational.
 * It does not initiate financial transactions.
 */

export type FinancialRiskLevel =
  | "LOW"
  | "MODERATE"
  | "HIGH"
  | "CRITICAL";

export type FinancialRiskCategory =
  | "RESERVE_DEFICIENCY"
  | "OPERATING_DEFICIT"
  | "INCOME_INSTABILITY"
  | "EXPENSE_PRESSURE"
  | "FUNDING_CONCENTRATION"
  | "DATA_QUALITY";

export interface FinancialRiskInput {
  availableReserves: number;
  monthlyExpenses: number;
  monthlyIncome: number;
  previousMonthlyIncome: number;
  fundingSources: number;
  reportingPeriod: string;
}

export interface FinancialRiskFinding {
  category: FinancialRiskCategory;
  level: FinancialRiskLevel;
  score: number;
  description: string;
  recommendation: string;
}

export interface FinancialRiskAssessment {
  assessmentId: string;
  assessedAt: string;
  reportingPeriod: string;
  overallScore: number;
  overallLevel: FinancialRiskLevel;
  findings: FinancialRiskFinding[];
  recommendations: string[];
}

export class FinancialRiskMonitorService {
  private readonly assessmentHistory:
    FinancialRiskAssessment[] = [];

  private validate(input: FinancialRiskInput): void {
    const values = [
      input.availableReserves,
      input.monthlyExpenses,
      input.monthlyIncome,
      input.previousMonthlyIncome,
      input.fundingSources,
    ];

    if (values.some((value) => !Number.isFinite(value))) {
      throw new Error(
        "Risk assessment values must be finite numbers."
      );
    }

    if (
      input.availableReserves < 0 ||
      input.monthlyExpenses < 0 ||
      input.monthlyIncome < 0 ||
      input.previousMonthlyIncome < 0 ||
      input.fundingSources < 0
    ) {
      throw new Error(
        "Risk assessment values cannot be negative."
      );
    }

    if (!input.reportingPeriod.trim()) {
      throw new Error("Reporting period is required.");
    }
  }

  private classify(score: number): FinancialRiskLevel {
    if (score >= 80) return "CRITICAL";
    if (score >= 60) return "HIGH";
    if (score >= 30) return "MODERATE";
    return "LOW";
  }

  private createFinding(
    category: FinancialRiskCategory,
    score: number,
    description: string,
    recommendation: string
  ): FinancialRiskFinding {
    return {
      category,
      score,
      level: this.classify(score),
      description,
      recommendation,
    };
  }

  assess(
    input: FinancialRiskInput
  ): FinancialRiskAssessment {
    this.validate(input);

    const findings: FinancialRiskFinding[] = [];

    // Reserve deficiency
    const reserveCoverage =
      input.monthlyExpenses > 0
        ? input.availableReserves / input.monthlyExpenses
        : input.availableReserves > 0
          ? Number.POSITIVE_INFINITY
          : 0;

    let reserveScore = 0;

    if (reserveCoverage < 1) {
      reserveScore = 90;
    } else if (reserveCoverage < 3) {
      reserveScore = 65;
    } else if (reserveCoverage < 6) {
      reserveScore = 30;
    }

    if (reserveScore > 0) {
      findings.push(
        this.createFinding(
          "RESERVE_DEFICIENCY",
          reserveScore,
          `Reserve coverage is ${Number.isFinite(reserveCoverage)
            ? reserveCoverage.toFixed(2)
            : "unlimited"} months.`,
          "Develop a reserve funding strategy based on essential operating expenses."
        )
      );
    }

    // Operating deficit
    const operatingBalance =
      input.monthlyIncome - input.monthlyExpenses;

    if (operatingBalance < 0) {
      findings.push(
        this.createFinding(
          "OPERATING_DEFICIT",
          90,
          "Monthly expenses exceed reported monthly income.",
          "Review operating costs, funding availability, and recurring obligations."
        )
      );
    }

    // Income instability
    if (input.previousMonthlyIncome > 0) {
      const incomeChange =
        ((input.monthlyIncome -
          input.previousMonthlyIncome) /
          input.previousMonthlyIncome) *
        100;

      if (incomeChange <= -30) {
        findings.push(
          this.createFinding(
            "INCOME_INSTABILITY",
            85,
            `Reported monthly income declined by ${Math.abs(
              incomeChange
            ).toFixed(2)}%.`,
            "Review funding continuity and identify alternative reliable income sources."
          )
        );
      } else if (incomeChange <= -15) {
        findings.push(
          this.createFinding(
            "INCOME_INSTABILITY",
            60,
            `Reported monthly income declined by ${Math.abs(
              incomeChange
            ).toFixed(2)}%.`,
            "Monitor income trends and evaluate potential funding interruptions."
          )
        );
      }
    }

    // Expense pressure
    if (
      input.monthlyIncome > 0 &&
      input.monthlyExpenses / input.monthlyIncome >= 0.9
    ) {
      findings.push(
        this.createFinding(
          "EXPENSE_PRESSURE",
          65,
          "Monthly expenses consume at least 90% of reported income.",
          "Evaluate discretionary spending and establish an operating margin."
        )
      );
    }

    // Funding concentration
    if (input.fundingSources === 1) {
      findings.push(
        this.createFinding(
          "FUNDING_CONCENTRATION",
          60,
          "Operations depend on one reported funding source.",
          "Evaluate diversification opportunities and funding continuity arrangements."
        )
      );
    } else if (input.fundingSources === 0) {
      findings.push(
        this.createFinding(
          "FUNDING_CONCENTRATION",
          85,
          "No funding sources have been reported.",
          "Verify funding records and identify available operating resources."
        )
      );
    }

    // Missing or incomplete financial information
    if (
      input.monthlyIncome === 0 &&
      input.monthlyExpenses === 0 &&
      input.availableReserves === 0
    ) {
      findings.push(
        this.createFinding(
          "DATA_QUALITY",
          80,
          "Insufficient financial information is available for a meaningful assessment.",
          "Obtain verified financial records before making operational decisions."
        )
      );
    }

    const overallScore =
      findings.length === 0
        ? 0
        : Math.round(
            findings.reduce(
              (total, finding) => total + finding.score,
              0
            ) / findings.length
          );

    const recommendations = [
      ...new Set(
        findings.map((finding) => finding.recommendation)
      ),
    ];

    if (recommendations.length === 0) {
      recommendations.push(
        "Continue routine financial monitoring and periodic assessments."
      );
    }

    const assessment: FinancialRiskAssessment = {
      assessmentId: `FRM-${Date.now()}-${this.assessmentHistory.length + 1}`,
      assessedAt: new Date().toISOString(),
      reportingPeriod: input.reportingPeriod,
      overallScore,
      overallLevel: this.classify(overallScore),
      findings,
      recommendations,
    };

    this.assessmentHistory.push(assessment);

    return assessment;
  }

  getAssessmentHistory(): FinancialRiskAssessment[] {
    return this.assessmentHistory.map((assessment) => ({
      ...assessment,
      findings: assessment.findings.map((finding) => ({
        ...finding,
      })),
      recommendations: [...assessment.recommendations],
    }));
  }

  getLatestAssessment():
    | FinancialRiskAssessment
    | null {
    const latest = this.assessmentHistory.at(-1);

    if (!latest) return null;

    return {
      ...latest,
      findings: latest.findings.map((finding) => ({
        ...finding,
      })),
      recommendations: [...latest.recommendations],
    };
  }
}
