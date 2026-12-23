
/**
 * BEAST 3.0 — Financial Independence Division
 * Financial Risk Alert Management Service
 *
 * File: src/continuity/financial-risk-alert.service.ts
 *
 * Responsibilities:
 * - Convert financial risk assessments into actionable alerts.
 * - Prevent duplicate active alerts.
 * - Track alert acknowledgment and resolution.
 * - Preserve an auditable alert lifecycle.
 * - Support deterministic alert prioritization.
 *
 * Important:
 * This service does not move money, change account balances,
 * or independently execute financial transactions.
 */

export type RiskAlertSeverity =
  | "low"
  | "medium"
  | "high"
  | "critical";

export type RiskAlertStatus =
  | "open"
  | "acknowledged"
  | "resolved";

export interface FinancialRiskFinding {
  code: string;
  severity: RiskAlertSeverity;
  title: string;
  description: string;
  recommendation?: string;
}

export interface FinancialRiskAssessment {
  assessmentId: string;
  subjectId: string;
  assessedAt: string;
  findings: FinancialRiskFinding[];
}

export interface FinancialRiskAlert {
  id: string;
  dedupeKey: string;
  assessmentId: string;
  subjectId: string;
  riskCode: string;
  severity: RiskAlertSeverity;
  title: string;
  description: string;
  recommendation?: string;
  status: RiskAlertStatus;
  createdAt: string;
  updatedAt: string;
  acknowledgedAt?: string;
  acknowledgedBy?: string;
  resolvedAt?: string;
  resolvedBy?: string;
  resolutionNote?: string;
}

export interface FinancialRiskAlertEvent {
  id: string;
  alertId: string;
  eventType:
    | "created"
    | "acknowledged"
    | "resolved";
  actorId: string;
  occurredAt: string;
  details?: string;
}

export interface CreateAlertInput {
  id: string;
  dedupeKey: string;
  assessmentId: string;
  subjectId: string;
  riskCode: string;
  severity: RiskAlertSeverity;
  title: string;
  description: string;
  recommendation?: string;
  createdAt: string;
}

/**
 * Repository contract.
 *
 * Implementations must guarantee that createOrGetActive
 * is atomic for a given dedupeKey.
 *
 * recordTransition must persist the alert update and
 * corresponding event together in one transaction.
 */
export interface FinancialRiskAlertRepository {
  createOrGetActive(
    input: CreateAlertInput
  ): Promise<FinancialRiskAlert>;

  findById(
    alertId: string
  ): Promise<FinancialRiskAlert | null>;

  recordTransition(
    alert: FinancialRiskAlert,
    event: FinancialRiskAlertEvent
  ): Promise<FinancialRiskAlert>;

  listBySubject(
    subjectId: string
  ): Promise<FinancialRiskAlert[]>;

  listEvents(
    alertId: string
  ): Promise<FinancialRiskAlertEvent[]>;
}

export interface FinancialRiskAlertServiceOptions {
  repository: FinancialRiskAlertRepository;
  idGenerator?: () => string;
  clock?: () => Date;
}

export class FinancialRiskAlertError extends Error {
  constructor(
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = "FinancialRiskAlertError";
  }
}

const SEVERITY_WEIGHT: Record<RiskAlertSeverity, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

function requireText(
  value: string,
  field: string
): string {
  if (
    typeof value !== "string" ||
    value.trim().length === 0
  ) {
    throw new FinancialRiskAlertError(
      `${field} is required.`,
      "INVALID_INPUT"
    );
  }

  return value.trim();
}

function validateDate(
  value: string,
  field: string
): void {
  if (
    !Number.isFinite(Date.parse(value))
  ) {
    throw new FinancialRiskAlertError(
      `${field} must be a valid date.`,
      "INVALID_DATE"
    );
  }
}

function createDedupeKey(
  subjectId: string,
  riskCode: string
): string {
  return `${encodeURIComponent(subjectId)}:${encodeURIComponent(
    riskCode
  )}`;
}

function sortAlerts(
  alerts: FinancialRiskAlert[]
): FinancialRiskAlert[] {
  return [...alerts].sort((a, b) => {
    const severityDifference =
      SEVERITY_WEIGHT[b.severity] -
      SEVERITY_WEIGHT[a.severity];

    if (severityDifference !== 0) {
      return severityDifference;
    }

    return (
      Date.parse(a.createdAt) -
      Date.parse(b.createdAt)
    );
  });
}

export class FinancialRiskAlertService {
  private readonly repository:
    FinancialRiskAlertRepository;

  private readonly idGenerator: () => string;

  private readonly clock: () => Date;

  constructor(
    options: FinancialRiskAlertServiceOptions
  ) {
    this.repository = options.repository;

    this.idGenerator =
      options.idGenerator ??
      (() =>
        globalThis.crypto.randomUUID());

    this.clock =
      options.clock ?? (() => new Date());
  }

  /**
   * Process a completed financial risk assessment.
   *
   * Existing active alerts are reused rather than
   * duplicated. Resolved alerts may be reopened as
   * new alert records when a risk returns.
   */
  async processAssessment(
    assessment: FinancialRiskAssessment
  ): Promise<FinancialRiskAlert[]> {
    requireText(
      assessment.assessmentId,
      "assessmentId"
    );

    requireText(
      assessment.subjectId,
      "subjectId"
    );

    validateDate(
      assessment.assessedAt,
      "assessedAt"
    );

    if (!Array.isArray(assessment.findings)) {
      throw new FinancialRiskAlertError(
        "Assessment findings must be an array.",
        "INVALID_FINDINGS"
      );
    }

    const results: FinancialRiskAlert[] = [];

    for (const finding of assessment.findings) {
      requireText(finding.code, "finding.code");
      requireText(finding.title, "finding.title");
      requireText(
        finding.description,
        "finding.description"
      );

      if (!(finding.severity in SEVERITY_WEIGHT)) {
        throw new FinancialRiskAlertError(
          "Invalid risk severity.",
          "INVALID_SEVERITY"
        );
      }

      const now = this.clock().toISOString();

      const alert =
        await this.repository.createOrGetActive({
          id: this.idGenerator(),
          dedupeKey: createDedupeKey(
            assessment.subjectId,
            finding.code
          ),
          assessmentId: assessment.assessmentId,
          subjectId: assessment.subjectId,
          riskCode: finding.code,
          severity: finding.severity,
          title: finding.title,
          description: finding.description,
          recommendation: finding.recommendation,
          createdAt: now,
        });

      results.push(alert);
    }

    return sortAlerts(results);
  }

  /**
   * Acknowledge an open financial risk alert.
   */
  async acknowledge(
    alertId: string,
    actorId: string
  ): Promise<FinancialRiskAlert> {
    requireText(alertId, "alertId");
    requireText(actorId, "actorId");

    const alert = await this.getRequiredAlert(alertId);

    if (alert.status === "resolved") {
      throw new FinancialRiskAlertError(
        "A resolved alert cannot be acknowledged.",
        "ALERT_ALREADY_RESOLVED"
      );
    }

    if (alert.status === "acknowledged") {
      return alert;
    }

    const now = this.clock().toISOString();

    return this.repository.recordTransition(
      {
        ...alert,
        status: "acknowledged",
        updatedAt: now,
        acknowledgedAt: now,
        acknowledgedBy: actorId,
      },
      {
        id: this.idGenerator(),
        alertId,
        eventType: "acknowledged",
        actorId,
        occurredAt: now,
      }
    );
  }

  /**
   * Resolve an alert with an accountable actor
   * and a documented resolution note.
   */
  async resolve(
    alertId: string,
    actorId: string,
    resolutionNote: string
  ): Promise<FinancialRiskAlert> {
    requireText(alertId, "alertId");
    requireText(actorId, "actorId");

    const note = requireText(
      resolutionNote,
      "resolutionNote"
    );

    const alert = await this.getRequiredAlert(alertId);

    if (alert.status === "resolved") {
      throw new FinancialRiskAlertError(
        "Alert has already been resolved.",
        "ALERT_ALREADY_RESOLVED"
      );
    }

    const now = this.clock().toISOString();

    return this.repository.recordTransition(
      {
        ...alert,
        status: "resolved",
        updatedAt: now,
        resolvedAt: now,
        resolvedBy: actorId,
        resolutionNote: note,
      },
      {
        id: this.idGenerator(),
        alertId,
        eventType: "resolved",
        actorId,
        occurredAt: now,
        details: note,
      }
    );
  }

  /**
   * Retrieve an individual alert.
   */
  async getAlert(
    alertId: string
  ): Promise<FinancialRiskAlert | null> {
    requireText(alertId, "alertId");

    return this.repository.findById(alertId);
  }

  /**
   * Retrieve alerts for a household or financial subject.
   */
  async getSubjectAlerts(
    subjectId: string
  ): Promise<FinancialRiskAlert[]> {
    requireText(subjectId, "subjectId");

    const alerts =
      await this.repository.listBySubject(subjectId);

    return sortAlerts(alerts);
  }

  /**
   * Return the alert audit history.
   */
  async getAlertHistory(
    alertId: string
  ): Promise<FinancialRiskAlertEvent[]> {
    requireText(alertId, "alertId");

    await this.getRequiredAlert(alertId);

    return this.repository.listEvents(alertId);
  }

  /**
   * Calculate an operational summary.
   */
  async getSubjectSummary(
    subjectId: string
  ): Promise<{
    total: number;
    open: number;
    acknowledged: number;
    resolved: number;
    critical: number;
    high: number;
  }> {
    const alerts =
      await this.getSubjectAlerts(subjectId);

    return {
      total: alerts.length,

      open: alerts.filter(
        (alert) => alert.status === "open"
      ).length,

      acknowledged: alerts.filter(
        (alert) => alert.status === "acknowledged"
      ).length,

      resolved: alerts.filter(
        (alert) => alert.status === "resolved"
      ).length,

      critical: alerts.filter(
        (alert) =>
          alert.severity === "critical" &&
          alert.status !== "resolved"
      ).length,

      high: alerts.filter(
        (alert) =>
          alert.severity === "high" &&
          alert.status !== "resolved"
      ).length,
    };
  }

  private async getRequiredAlert(
    alertId: string
  ): Promise<FinancialRiskAlert> {
    const alert =
      await this.repository.findById(alertId);

    if (!alert) {
      throw new FinancialRiskAlertError(
        `Financial risk alert not found: ${alertId}`,
        "ALERT_NOT_FOUND"
      );
    }

    return alert;
  }
}
