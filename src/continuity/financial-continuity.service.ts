
/**
 * BEAST 3.0 — Financial Independence Engine
 * Financial Continuity Service
 *
 * File: src/continuity/financial-continuity.service.ts
 *
 * Purpose:
 * Provides deterministic financial continuity assessments.
 *
 * Responsibilities:
 * - Evaluate financial operating readiness.
 * - Identify potential funding interruptions.
 * - Monitor reserve adequacy.
 * - Establish continuity recommendations.
 * - Protect financial operations during disruptions.
 * - Produce auditable continuity assessments.
 *
 * Security:
 * - No payment credentials are stored here.
 * - No automatic transfers are initiated.
 * - All assessments are informational.
 */

export type ContinuityStatus =
  | "STABLE"
  | "WARNING"
  | "CRITICAL"
  | "INSUFFICIENT_DATA";

export type ContinuityRisk =
  | "FUNDING_INTERRUPTION"
  | "LOW_RESERVES"
  | "EXPENSE_PRESSURE"
  | "PAYMENT_DEPENDENCY"
  | "DATA_UNAVAILABLE";

export interface FinancialContinuityInput {
  availableReserves: number;
  monthlyOperatingExpenses: number;
  monthlyReliableIncome: number;
  essentialMonthlyExpenses: number;
  activePaymentProviders: number;
  reportingPeriod: string;
}

export interface ContinuityAssessment {
  assessmentId: string;
  assessedAt: string;
  status: ContinuityStatus;
  reserveCoverageMonths: number;
  monthlyOperatingSurplus: number;
  identifiedRisks: ContinuityRisk[];
  recommendations: string[];
  reportingPeriod: string;
}

export class FinancialContinuityService {
  private readonly minimumReserveMonths = 3;

  private validate(input: FinancialContinuityInput): void {
    const values = [
      input.availableReserves,
      input.monthlyOperatingExpenses,
      input.monthlyReliableIncome,
      input.essentialMonthlyExpenses,
      input.activePaymentProviders,
    ];

    if (values.some((value) => !Number.isFinite(value))) {
      throw new Error(
        "Financial continuity inputs must contain finite numbers."
      );
    }

    if (
      input.availableReserves < 0 ||
      input.monthlyOperatingExpenses < 0 ||
      input.monthlyReliableIncome < 0 ||
      input.essentialMonthlyExpenses < 0 ||
      input.activePaymentProviders < 0
    ) {
      throw new Error(
        "Financial continuity inputs cannot contain negative values."
      );
    }

    if (!input.reportingPeriod.trim()) {
      throw new Error("A reporting period is required.");
    }
  }

  assess(
    input: FinancialContinuityInput
  ): ContinuityAssessment {
    this.validate(input);

    const reserveCoverageMonths =
      input.monthlyOperatingExpenses > 0
        ? input.availableReserves /
          input.monthlyOperatingExpenses
        : input.availableReserves > 0
          ? Number.POSITIVE_INFINITY
          : 0;

    const monthlyOperatingSurplus =
      input.monthlyReliableIncome -
      input.monthlyOperatingExpenses;

    const identifiedRisks: ContinuityRisk[] = [];
    const recommendations: string[] = [];

    if (input.monthlyReliableIncome === 0) {
      identifiedRisks.push("FUNDING_INTERRUPTION");

      recommendations.push(
        "Review funding sources and establish a documented funding continuity plan."
      );
    }

    if (
      reserveCoverageMonths <
      this.minimumReserveMonths
    ) {
      identifiedRisks.push("LOW_RESERVES");

      recommendations.push(
        "Develop a reserve-building strategy targeting at least three months of operating expenses."
      );
    }

    if (monthlyOperatingSurplus < 0) {
      identifiedRisks.push("EXPENSE_PRESSURE");

      recommendations.push(
        "Review operating expenses, recurring obligations, and available income."
      );
    }

    if (input.activePaymentProviders === 0) {
      identifiedRisks.push("PAYMENT_DEPENDENCY");

      recommendations.push(
        "Establish and verify an approved payment-processing continuity arrangement."
      );
    }

    if (input.essentialMonthlyExpenses > input.monthlyReliableIncome) {
      recommendations.push(
        "Prioritize essential obligations and evaluate available resources before discretionary spending."
      );
    }

    if (recommendations.length === 0) {
      recommendations.push(
        "Continue routine financial monitoring and periodic reserve assessments."
      );
    }

    const status = this.determineStatus(
      identifiedRisks,
      reserveCoverageMonths
    );

    return {
      assessmentId: this.createAssessmentId(),
      assessedAt: new Date().toISOString(),
      status,
      reserveCoverageMonths,
      monthlyOperatingSurplus,
      identifiedRisks,
      recommendations,
      reportingPeriod: input.reportingPeriod,
    };
  }

  private determineStatus(
    risks: ContinuityRisk[],
    reserveCoverageMonths: number
  ): ContinuityStatus {
    if (
      risks.includes("FUNDING_INTERRUPTION") ||
      risks.includes("EXPENSE_PRESSURE") ||
      risks.includes("PAYMENT_DEPENDENCY")
    ) {
      return "CRITICAL";
    }

    if (risks.includes("LOW_RESERVES")) {
      return "WARNING";
    }

    if (!Number.isFinite(reserveCoverageMonths)) {
      return "STABLE";
    }

    return "STABLE";
  }

  private createAssessmentId(): string {
    return `FC-${Date.now()}-${Math.random()
      .toString(36)
      .substring(2, 10)}`;
  }
}
