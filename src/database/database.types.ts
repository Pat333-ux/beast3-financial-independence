
/**
 * BEAST 3.0 — Financial Independence
 * Phase 2: Operational Integration
 *
 * File: src/database/database.types.ts
 *
 * Purpose:
 * Establish database-independent contracts for persistent
 * financial-independence data storage.
 *
 * This file defines interfaces only. A database provider
 * must implement these contracts separately.
 *
 * Security principles:
 * - Parameterized database queries.
 * - Explicit transaction boundaries.
 * - No credentials in source code.
 * - No financial data in diagnostic messages.
 * - Explicit connection lifecycle management.
 */

export type DatabaseDialect =
  | "postgres"
  | "mysql"
  | "sqlite"
  | "custom";

export type DatabasePrimitive =
  | string
  | number
  | bigint
  | boolean
  | Date
  | Uint8Array
  | null;

export type DatabaseParameters =
  | readonly DatabasePrimitive[]
  | Readonly<Record<string, DatabasePrimitive>>;

export interface DatabaseQueryOptions {
  timeoutMs?: number;
  operationName?: string;
}

export interface DatabaseQueryResult<
  T extends Record<string, unknown> = Record<string, unknown>
> {
  rows: T[];
  rowCount: number;
  affectedRows?: number;
}

export interface DatabaseTransactionOptions {
  isolationLevel?:
    | "read_committed"
    | "repeatable_read"
    | "serializable";

  readOnly?: boolean;
  timeoutMs?: number;
}

export interface DatabaseExecutor {
  /**
   * Executes a parameterized SQL query.
   *
   * Implementations must not construct SQL by directly
   * interpolating untrusted user input.
   */
  query<
    T extends Record<string, unknown> = Record<string, unknown>
  >(
    sql: string,
    parameters?: DatabaseParameters,
    options?: DatabaseQueryOptions
  ): Promise<DatabaseQueryResult<T>>;
}

export interface DatabaseTransaction
  extends DatabaseExecutor {
  readonly transactionId: string;

  readonly active: boolean;
}

export interface DatabaseClient extends DatabaseExecutor {
  readonly dialect: DatabaseDialect;

  readonly connected: boolean;

  /**
   * Runs work inside a database transaction.
   *
   * Implementations must commit when work succeeds
   * and roll back when work throws an error.
   */
  transaction<T>(
    work: (
      transaction: DatabaseTransaction
    ) => Promise<T>,
    options?: DatabaseTransactionOptions
  ): Promise<T>;

  /**
   * Verifies that the database can respond to requests.
   */
  ping(): Promise<boolean>;

  /**
   * Closes the active database connection or pool.
   */
  close(): Promise<void>;
}

export interface DatabaseConnectionConfig {
  dialect: DatabaseDialect;

  host?: string;
  port?: number;
  database?: string;
  username?: string;

  /**
   * Resolve credentials from a secure environment
   * or secret manager. Never commit credentials.
   */
  password?: string;

  connectionString?: string;

  ssl?: boolean;

  maxConnections?: number;
  connectionTimeoutMs?: number;
  idleTimeoutMs?: number;
}

export interface DatabaseHealth {
  status: "healthy" | "degraded" | "unavailable";

  dialect: DatabaseDialect;

  checkedAt: string;

  responseTimeMs?: number;

  /**
   * Diagnostic information must not contain
   * passwords, tokens, connection strings, or PII.
   */
  message?: string;
}

export interface DatabaseMigration {
  id: string;
  name: string;
  checksum: string;
  appliedAt: string;
  executionTimeMs: number;
}

export interface DatabaseMigrationStatus {
  applied: DatabaseMigration[];

  pending: string[];

  successful: boolean;
}

export interface DatabaseMigrationRunner {
  getStatus(): Promise<DatabaseMigrationStatus>;

  applyPending(): Promise<DatabaseMigrationStatus>;
}

export class DatabaseError extends Error {
  readonly code: string;

  readonly operation?: string;

  readonly retryable: boolean;

  constructor(input: {
    message: string;
    code: string;
    operation?: string;
    retryable?: boolean;
    cause?: unknown;
  }) {
    super(input.message, {
      cause: input.cause
    });

    this.name = "DatabaseError";
    this.code = input.code;
    this.operation = input.operation;
    this.retryable = input.retryable ?? false;
  }
}

/**
 * Validates basic database configuration before
 * a provider attempts to establish a connection.
 */
export function validateDatabaseConfig(
  config: DatabaseConnectionConfig
): void {
  if (!config.dialect) {
    throw new DatabaseError({
      message: "Database dialect is required.",
      code: "DATABASE_DIALECT_REQUIRED"
    });
  }

  if (
    config.port !== undefined &&
    (
      !Number.isInteger(config.port) ||
      config.port < 1 ||
      config.port > 65535
    )
  ) {
    throw new DatabaseError({
      message: "Database port is invalid.",
      code: "DATABASE_PORT_INVALID"
    });
  }

  if (
    config.maxConnections !== undefined &&
    (
      !Number.isInteger(config.maxConnections) ||
      config.maxConnections < 1
    )
  ) {
    throw new DatabaseError({
      message: "Maximum connections must be a positive integer.",
      code: "DATABASE_POOL_SIZE_INVALID"
    });
  }

  if (
    config.connectionTimeoutMs !== undefined &&
    config.connectionTimeoutMs < 1
  ) {
    throw new DatabaseError({
      message: "Connection timeout must be positive.",
      code: "DATABASE_TIMEOUT_INVALID"
    });
  }

  if (
    config.connectionString !== undefined &&
    config.connectionString.trim().length === 0
  ) {
    throw new DatabaseError({
      message: "Database connection string cannot be empty.",
      code: "DATABASE_CONNECTION_STRING_INVALID"
    });
  }
}

/**
 * Creates a safe health result without exposing
 * connection credentials or financial information.
 */
export function createDatabaseHealth(
  dialect: DatabaseDialect,
  status: DatabaseHealth["status"],
  responseTimeMs?: number,
  message?: string
): DatabaseHealth {
  return {
    status,
    dialect,
    checkedAt: new Date().toISOString(),
    ...(responseTimeMs !== undefined
      ? { responseTimeMs }
      : {}),
    ...(message !== undefined
      ? { message }
      : {})
  };
}
