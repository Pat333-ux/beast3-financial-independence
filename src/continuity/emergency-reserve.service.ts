
/**
 * BEAST 3.0 — Financial Independence Engine
 * Emergency Reserve Management Service
 *
 * File: src/continuity/emergency-reserve.service.ts
 *
 * Purpose:
 * Establishes a controlled emergency reserve management framework.
 *
 * Responsibilities:
 * - Calculate emergency reserve targets.
 * - Track reserve balances and allocations.
 * - Monitor reserve adequacy.
 * - Record withdrawal requests.
 * - Require authorized approval before withdrawals.
 * - Prevent withdrawals exceeding available reserves.
 * - Maintain an auditable transaction history.
 *
 * Security:
 * - No payment credentials are stored.
 * - Withdrawals are not automatically transferred.
 * - Approval authority must be independently verified
 *   by the integrating authorization system.
 * - This implementation uses in-memory storage.
 *   Production deployments require persistent storage.
 */

export type ReserveStatus =
  | "ADEQUATE"
  | "BELOW_TARGET"
  | "DEPLETED";

export type WithdrawalStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "EXECUTED";

export interface ReserveConfiguration {
  monthlyEssentialExpenses: number;
  targetMonths: number;
}

export interface ReserveAccount {
  reserveId: string;
  targetAmount: number;
  availableBalance: number;
  totalAllocated: number;
  status: ReserveStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ReserveAllocation {
  allocationId: string;
  reserveId: string;
  amount: number;
  reference: string;
  createdAt: string;
}

export interface WithdrawalRequest {
  requestId: string;
  reserveId: string;
  amount: number;
  purpose: string;
  requestedBy: string;
  approvedBy?: string;
  status: WithdrawalStatus;
  requestedAt: string;
  approvedAt?: string;
  executedAt?: string;
}

export interface ReserveAuditEvent {
  eventId: string;
  reserveId: string;
  eventType:
    | "RESERVE_CREATED"
    | "FUNDS_ALLOCATED"
    | "WITHDRAWAL_REQUESTED"
    | "WITHDRAWAL_APPROVED"
    | "WITHDRAWAL_REJECTED"
    | "WITHDRAWAL_EXECUTED";
  description: string;
  amount?: number;
  actor: string;
  timestamp: string;
}

export class EmergencyReserveService {
  private readonly reserves = new Map<
    string,
    ReserveAccount
  >();

  private readonly allocations: ReserveAllocation[] = [];

  private readonly withdrawals = new Map<
    string,
    WithdrawalRequest
  >();

  private readonly auditEvents: ReserveAuditEvent[] = [];

  private sequence = 0;

  private validateAmount(amount: number): void {
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error(
        "Amount must be a positive finite number."
      );
    }
  }

  private validateActor(actor: string): void {
    if (!actor || !actor.trim()) {
      throw new Error("A valid actor is required.");
    }
  }

  private generateId(prefix: string): string {
    this.sequence += 1;
    return `${prefix}-${this.sequence}`;
  }

  private recordEvent(
    reserveId: string,
    eventType: ReserveAuditEvent["eventType"],
    description: string,
    actor: string,
    amount?: number
  ): void {
    this.auditEvents.push({
      eventId: this.generateId("AUDIT"),
      reserveId,
      eventType,
      description,
      actor,
      amount,
      timestamp: new Date().toISOString(),
    });
  }

  private updateStatus(reserve: ReserveAccount): void {
    if (reserve.availableBalance <= 0) {
      reserve.status = "DEPLETED";
    } else if (
      reserve.availableBalance < reserve.targetAmount
    ) {
      reserve.status = "BELOW_TARGET";
    } else {
      reserve.status = "ADEQUATE";
    }

    reserve.updatedAt = new Date().toISOString();
  }

  /**
   * Calculate the recommended emergency reserve target.
   */
  calculateTarget(
    configuration: ReserveConfiguration
  ): number {
    const { monthlyEssentialExpenses, targetMonths } =
      configuration;

    if (
      !Number.isFinite(monthlyEssentialExpenses) ||
      monthlyEssentialExpenses < 0
    ) {
      throw new Error(
        "Monthly essential expenses must be non-negative."
      );
    }

    if (
      !Number.isFinite(targetMonths) ||
      targetMonths <= 0
    ) {
      throw new Error(
        "Target months must be greater than zero."
      );
    }

    return monthlyEssentialExpenses * targetMonths;
  }

  /**
   * Create a new emergency reserve account.
   */
  createReserve(
    configuration: ReserveConfiguration,
    actor: string
  ): ReserveAccount {
    this.validateActor(actor);

    const targetAmount = this.calculateTarget(
      configuration
    );

    const now = new Date().toISOString();

    const reserve: ReserveAccount = {
      reserveId: this.generateId("RESERVE"),
      targetAmount,
      availableBalance: 0,
      totalAllocated: 0,
      status: "DEPLETED",
      createdAt: now,
      updatedAt: now,
    };

    this.reserves.set(reserve.reserveId, reserve);

    this.recordEvent(
      reserve.reserveId,
      "RESERVE_CREATED",
      "Emergency reserve account created.",
      actor,
      targetAmount
    );

    return { ...reserve };
  }

  /**
   * Retrieve an emergency reserve account.
   */
  getReserve(reserveId: string): ReserveAccount {
    const reserve = this.reserves.get(reserveId);

    if (!reserve) {
      throw new Error("Emergency reserve not found.");
    }

    return { ...reserve };
  }

  /**
   * Allocate funds to an emergency reserve.
   *
   * This records an allocation only.
   * It does not initiate a bank transfer.
   */
  allocateFunds(
    reserveId: string,
    amount: number,
    reference: string,
    actor: string
  ): ReserveAllocation {
    this.validateAmount(amount);
    this.validateActor(actor);

    if (!reference || !reference.trim()) {
      throw new Error(
        "An allocation reference is required."
      );
    }

    const reserve = this.reserves.get(reserveId);

    if (!reserve) {
      throw new Error("Emergency reserve not found.");
    }

    reserve.availableBalance += amount;
    reserve.totalAllocated += amount;

    this.updateStatus(reserve);

    const allocation: ReserveAllocation = {
      allocationId: this.generateId("ALLOC"),
      reserveId,
      amount,
      reference,
      createdAt: new Date().toISOString(),
    };

    this.allocations.push(allocation);

    this.recordEvent(
      reserveId,
      "FUNDS_ALLOCATED",
      "Funds allocated to emergency reserve.",
      actor,
      amount
    );

    return { ...allocation };
  }

  /**
   * Submit a withdrawal request.
   *
   * Submission does not authorize or execute
   * a withdrawal.
   */
  requestWithdrawal(
    reserveId: string,
    amount: number,
    purpose: string,
    requestedBy: string
  ): WithdrawalRequest {
    this.validateAmount(amount);
    this.validateActor(requestedBy);

    if (!purpose || !purpose.trim()) {
      throw new Error(
        "A withdrawal purpose is required."
      );
    }

    const reserve = this.reserves.get(reserveId);

    if (!reserve) {
      throw new Error("Emergency reserve not found.");
    }

    if (amount > reserve.availableBalance) {
      throw new Error(
        "Withdrawal exceeds available reserve balance."
      );
    }

    const request: WithdrawalRequest = {
      requestId: this.generateId("WITHDRAW"),
      reserveId,
      amount,
      purpose,
      requestedBy,
      status: "PENDING",
      requestedAt: new Date().toISOString(),
    };

    this.withdrawals.set(request.requestId, request);

    this.recordEvent(
      reserveId,
      "WITHDRAWAL_REQUESTED",
      purpose,
      requestedBy,
      amount
    );

    return { ...request };
  }

  /**
   * Approve a pending withdrawal request.
   *
   * The approver must be different from the
   * original requester.
   */
  approveWithdrawal(
    requestId: string,
    approvedBy: string
  ): WithdrawalRequest {
    this.validateActor(approvedBy);

    const request = this.withdrawals.get(requestId);

    if (!request) {
      throw new Error("Withdrawal request not found.");
    }

    if (request.status !== "PENDING") {
      throw new Error(
        "Only pending withdrawal requests can be approved."
      );
    }

    if (request.requestedBy === approvedBy) {
      throw new Error(
        "A requester cannot approve their own withdrawal."
      );
    }

    request.approvedBy = approvedBy;
    request.approvedAt = new Date().toISOString();
    request.status = "APPROVED";

    this.recordEvent(
      request.reserveId,
      "WITHDRAWAL_APPROVED",
      `Withdrawal ${requestId} approved.`,
      approvedBy,
      request.amount
    );

    return { ...request };
  }

  /**
   * Reject a pending withdrawal request.
   */
  rejectWithdrawal(
    requestId: string,
    rejectedBy: string
  ): WithdrawalRequest {
    this.validateActor(rejectedBy);

    const request = this.withdrawals.get(requestId);

    if (!request) {
      throw new Error("Withdrawal request not found.");
    }

    if (request.status !== "PENDING") {
      throw new Error(
        "Only pending withdrawal requests can be rejected."
      );
    }

    request.status = "REJECTED";

    this.recordEvent(
      request.reserveId,
      "WITHDRAWAL_REJECTED",
      `Withdrawal ${requestId} rejected.`,
      rejectedBy,
      request.amount
    );

    return { ...request };
  }

  /**
   * Execute an approved withdrawal in the internal
   * reserve ledger.
   *
   * This does not transfer money externally.
   */
  executeWithdrawal(
    requestId: string,
    executedBy: string
  ): WithdrawalRequest {
    this.validateActor(executedBy);

    const request = this.withdrawals.get(requestId);

    if (!request) {
      throw new Error("Withdrawal request not found.");
    }

    if (request.status !== "APPROVED") {
      throw new Error(
        "Only approved withdrawals can be executed."
      );
    }

    const reserve = this.reserves.get(request.reserveId);

    if (!reserve) {
      throw new Error("Emergency reserve not found.");
    }

    if (request.amount > reserve.availableBalance) {
      throw new Error(
        "Insufficient available reserve balance."
      );
    }

    reserve.availableBalance -= request.amount;

    this.updateStatus(reserve);

    request.status = "EXECUTED";
    request.executedAt = new Date().toISOString();

    this.recordEvent(
      request.reserveId,
      "WITHDRAWAL_EXECUTED",
      `Withdrawal ${requestId} recorded in reserve ledger.`,
      executedBy,
      request.amount
    );

    return { ...request };
  }

  /**
   * Return all reserve allocations.
   */
  getAllocations(
    reserveId: string
  ): ReserveAllocation[] {
    return this.allocations
      .filter((item) => item.reserveId === reserveId)
      .map((item) => ({ ...item }));
  }

  /**
   * Return all withdrawal requests.
   */
  getWithdrawals(
    reserveId: string
  ): WithdrawalRequest[] {
    return Array.from(this.withdrawals.values())
      .filter((item) => item.reserveId === reserveId)
      .map((item) => ({ ...item }));
  }

  /**
   * Return the audit history for a reserve.
   */
  getAuditHistory(
    reserveId: string
  ): ReserveAuditEvent[] {
    return this.auditEvents
      .filter((event) => event.reserveId === reserveId)
      .map((event) => ({ ...event }));
  }

  /**
   * Calculate the remaining amount required
   * to reach the reserve target.
   */
  getFundingGap(reserveId: string): number {
    const reserve = this.getReserve(reserveId);

    return Math.max(
      0,
      reserve.targetAmount - reserve.availableBalance
    );
  }
}
