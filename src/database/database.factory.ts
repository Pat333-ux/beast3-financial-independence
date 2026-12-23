
/**
 * BEAST 3.0 — Financial Independence
 * Phase 2: Operational Integration
 *
 * File: src/database/database.factory.ts
 *
 * Purpose:
 * Centralize database client creation, lifecycle
 * management, health checks, and error handling.
 *
 * Architecture:
 * - Provider-neutral database factory.
 * - Dependency-injected database driver.
 * - Controlled connection lifecycle.
 * - Safe diagnostic handling.
 * - Explicit shutdown management.
 *
 * Security:
 * - Never expose database credentials.
 * - Never log query parameters.
 * - Validate configuration before initialization.
 * - Reject operations after shutdown.
 */

import {
  DatabaseClient,
  DatabaseConnectionConfig,
  DatabaseError,
  DatabaseHealth,
  DatabaseTransaction,
  DatabaseTransactionOptions,
  DatabaseQueryOptions,
  DatabaseQueryResult,
  validateDatabaseConfig,
  createDatabaseHealth
} from "./database.types";

import {
  DatabaseApplicationConfig
} from "./database.config";

/**
 * Provider factory contract.
 *
 * A database provider must implement DatabaseClient
 * and return an initialized client.
 */
export type DatabaseDriverFactory = (
  config: DatabaseConnectionConfig
) => Promise<DatabaseClient> | DatabaseClient;

/**
 * Database factory options.
 */
export interface DatabaseFactoryOptions {
  config: DatabaseConnectionConfig;
  driverFactory: DatabaseDriverFactory;
}

/**
 * Application-level database factory options.
 */
export interface ApplicationDatabaseFactoryOptions {
  applicationConfig: DatabaseApplicationConfig;
  driverFactory: DatabaseDriverFactory;
}

/**
 * Creates a standardized database error.
 */
function createFactoryError(
  message: string,
  code: string,
  operation?: string,
  cause?: unknown
): DatabaseError {
  return new DatabaseError({
    message,
    code,
    operation,
    retryable: false,
    cause
  });
}

/**
 * Creates a database client using an injected provider.
 *
 * This factory deliberately does not import a database
 * driver directly. PostgreSQL and other providers can
 * implement the same DatabaseClient contract.
 */
export async function createDatabaseClient(
  options: DatabaseFactoryOptions
): Promise<DatabaseClient> {

  const { config, driverFactory } = options;

  validateDatabaseConfig(config);

  if (typeof driverFactory !== "function") {
    throw createFactoryError(
      "A valid database driver factory is required.",
      "DATABASE_DRIVER_FACTORY_REQUIRED",
      "initialize"
    );
  }

  let driver: DatabaseClient;

  try {
    driver = await driverFactory(config);
  } catch (error) {
    throw createFactoryError(
      "Database provider initialization failed.",
      "DATABASE_INITIALIZATION_FAILED",
      "initialize",
      error
    );
  }

  if (
    !driver ||
    typeof driver.query !== "function" ||
    typeof driver.transaction !== "function" ||
    typeof driver.ping !== "function" ||
    typeof driver.close !== "function"
  ) {
    throw createFactoryError(
      "Database provider returned an invalid client.",
      "DATABASE_DRIVER_INVALID",
      "initialize"
    );
  }

  let closed = false;

  /**
   * Ensures the client remains available.
   */
  function assertAvailable(): void {
    if (closed) {
      throw createFactoryError(
        "Database client has already been closed.",
        "DATABASE_CLIENT_CLOSED",
        "operation"
      );
    }
  }

  /**
   * Executes parameterized database queries.
   */
  async function query<
    T extends Record<string, unknown> = Record<string, unknown>
  >(
    sql: string,
    parameters?: import("./database.types").DatabaseParameters,
    queryOptions?: DatabaseQueryOptions
  ): Promise<DatabaseQueryResult<T>> {

    assertAvailable();

    try {
      return await driver.query<T>(
        sql,
        parameters,
        queryOptions
      );
    } catch (error) {
      if (error instanceof DatabaseError) {
        throw error;
      }

      throw createFactoryError(
        "Database query execution failed.",
        "DATABASE_QUERY_FAILED",
        queryOptions?.operationName ?? "query",
        error
      );
    }
  }

  /**
   * Executes a transaction.
   */
  async function transaction<T>(
    work: (
      transaction: DatabaseTransaction
    ) => Promise<T>,
    transactionOptions?: DatabaseTransactionOptions
  ): Promise<T> {

    assertAvailable();

    if (typeof work !== "function") {
      throw createFactoryError(
        "A valid transaction callback is required.",
        "DATABASE_TRANSACTION_CALLBACK_INVALID",
        "transaction"
      );
    }

    try {
      return await driver.transaction(
        work,
        transactionOptions
      );
    } catch (error) {
      if (error instanceof DatabaseError) {
        throw error;
      }

      throw createFactoryError(
        "Database transaction failed.",
        "DATABASE_TRANSACTION_FAILED",
        "transaction",
        error
      );
    }
  }

  /**
   * Checks database availability.
   */
  async function ping(): Promise<boolean> {
    if (closed) {
      return false;
    }

    try {
      return await driver.ping();
    } catch {
      return false;
    }
  }

  /**
   * Returns a sanitized database health report.
   */
  async function healthCheck(): Promise<DatabaseHealth> {
    const startedAt = Date.now();

    if (closed) {
      return createDatabaseHealth(
        config.dialect,
        "unavailable",
        undefined,
        "Database client is closed."
      );
    }

    const healthy = await ping();
    const responseTimeMs = Date.now() - startedAt;

    return createDatabaseHealth(
      config.dialect,
      healthy ? "healthy" : "unavailable",
      responseTimeMs,
      healthy
        ? "Database connection is responding."
        : "Database connection is unavailable."
    );
  }

  /**
   * Closes the database client safely.
   *
   * Repeated shutdown requests do not attempt to
   * close the same provider twice.
   */
  async function close(): Promise<void> {
    if (closed) {
      return;
    }

    closed = true;

    try {
      await driver.close();
    } catch (error) {
      throw createFactoryError(
        "Database shutdown failed.",
        "DATABASE_SHUTDOWN_FAILED",
        "close",
        error
      );
    }
  }

  /**
   * Return the controlled database client.
   */
  const client: DatabaseClient & {
    healthCheck(): Promise<DatabaseHealth>;
  } = {
    dialect: config.dialect,

    get connected(): boolean {
      return !closed && driver.connected;
    },

    query,

    transaction,

    ping,

    healthCheck,

    close
  };

  return client;
}

/**
 * Creates a database client from the complete
 * application configuration.
 */
export async function createApplicationDatabaseClient(
  options: ApplicationDatabaseFactoryOptions
): Promise<DatabaseClient & {
  healthCheck(): Promise<DatabaseHealth>;
}> {

  return createDatabaseClient({
    config: options.applicationConfig.database,
    driverFactory: options.driverFactory
  });
}

/**
 * Provides a safe database health assessment.
 */
export async function getDatabaseHealth(
  client: DatabaseClient & {
    healthCheck?: () => Promise<DatabaseHealth>;
  }
): Promise<DatabaseHealth> {

  if (typeof client.healthCheck === "function") {
    return client.healthCheck();
  }

  const startedAt = Date.now();

  try {
    const healthy = await client.ping();

    return createDatabaseHealth(
      client.dialect,
      healthy ? "healthy" : "unavailable",
      Date.now() - startedAt,
      healthy
        ? "Database connection is responding."
        : "Database connection is unavailable."
    );

  } catch {
    return createDatabaseHealth(
      client.dialect,
      "unavailable",
      Date.now() - startedAt,
      "Database health check failed."
    );
  }
}
