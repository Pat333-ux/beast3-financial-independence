
/**
 * BEAST 3.0 — Financial Independence
 * Phase 2: Operational Integration
 *
 * File: src/database/database.config.ts
 *
 * Purpose:
 * Load, validate, and expose database configuration
 * from environment variables.
 *
 * Security:
 * - Never hardcode production credentials.
 * - Never log passwords or connection strings.
 * - Require SSL for production PostgreSQL connections.
 * - Keep configuration separate from application logic.
 */

import {
  DatabaseConnectionConfig,
  DatabaseDialect,
  DatabaseError,
  validateDatabaseConfig
} from "./database.types";

export interface DatabaseEnvironment {
  NODE_ENV?: string;
  DATABASE_DIALECT?: string;
  DATABASE_HOST?: string;
  DATABASE_PORT?: string;
  DATABASE_NAME?: string;
  DATABASE_USERNAME?: string;
  DATABASE_PASSWORD?: string;
  DATABASE_URL?: string;
  DATABASE_SSL?: string;
  DATABASE_MAX_CONNECTIONS?: string;
  DATABASE_CONNECTION_TIMEOUT_MS?: string;
  DATABASE_IDLE_TIMEOUT_MS?: string;
}

export interface DatabaseApplicationConfig {
  environment: "development" | "test" | "production";

  database: DatabaseConnectionConfig;

  logging: {
    enabled: boolean;
    includeQueryParameters: false;
  };
}

const SUPPORTED_DIALECTS: DatabaseDialect[] = [
  "postgres",
  "mysql",
  "sqlite",
  "custom"
];

function parseInteger(
  value: string | undefined,
  defaultValue: number,
  fieldName: string
): number {
  if (value === undefined || value.trim() === "") {
    return defaultValue;
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed)) {
    throw new DatabaseError({
      message: `${fieldName} must be a whole number.`,
      code: "DATABASE_CONFIG_INTEGER_INVALID"
    });
  }

  return parsed;
}

function parseBoolean(
  value: string | undefined,
  defaultValue: boolean
): boolean {
  if (value === undefined || value.trim() === "") {
    return defaultValue;
  }

  const normalized = value.trim().toLowerCase();

  if (["true", "1", "yes"].includes(normalized)) {
    return true;
  }

  if (["false", "0", "no"].includes(normalized)) {
    return false;
  }

  throw new DatabaseError({
    message: "Database boolean configuration is invalid.",
    code: "DATABASE_CONFIG_BOOLEAN_INVALID"
  });
}

function parseEnvironment(
  value: string | undefined
): DatabaseApplicationConfig["environment"] {
  const normalized = value?.trim().toLowerCase() || "development";

  if (
    normalized !== "development" &&
    normalized !== "test" &&
    normalized !== "production"
  ) {
    throw new DatabaseError({
      message: "NODE_ENV must be development, test, or production.",
      code: "APPLICATION_ENVIRONMENT_INVALID"
    });
  }

  return normalized;
}

function parseDialect(
  value: string | undefined
): DatabaseDialect {
  const normalized = value?.trim().toLowerCase() || "postgres";

  if (
    !SUPPORTED_DIALECTS.includes(
      normalized as DatabaseDialect
    )
  ) {
    throw new DatabaseError({
      message: "The configured database dialect is unsupported.",
      code: "DATABASE_DIALECT_UNSUPPORTED"
    });
  }

  return normalized as DatabaseDialect;
}

/**
 * Builds validated application database configuration.
 *
 * Pass an environment object explicitly to make testing
 * deterministic and avoid dependence on global process state.
 */
export function loadDatabaseConfig(
  env: DatabaseEnvironment
): DatabaseApplicationConfig {
  const environment = parseEnvironment(env.NODE_ENV);
  const dialect = parseDialect(env.DATABASE_DIALECT);

  const database: DatabaseConnectionConfig = {
    dialect,

    ...(env.DATABASE_HOST
      ? { host: env.DATABASE_HOST.trim() }
      : {}),

    ...(env.DATABASE_NAME
      ? { database: env.DATABASE_NAME.trim() }
      : {}),

    ...(env.DATABASE_USERNAME
      ? { username: env.DATABASE_USERNAME.trim() }
      : {}),

    ...(env.DATABASE_PASSWORD
      ? { password: env.DATABASE_PASSWORD }
      : {}),

    ...(env.DATABASE_URL
      ? { connectionString: env.DATABASE_URL.trim() }
      : {}),

    ...(env.DATABASE_PORT
      ? {
          port: parseInteger(
            env.DATABASE_PORT,
            5432,
            "DATABASE_PORT"
          )
        }
      : {}),

    ssl: parseBoolean(
      env.DATABASE_SSL,
      environment === "production"
    ),

    maxConnections: parseInteger(
      env.DATABASE_MAX_CONNECTIONS,
      environment === "production" ? 20 : 5,
      "DATABASE_MAX_CONNECTIONS"
    ),

    connectionTimeoutMs: parseInteger(
      env.DATABASE_CONNECTION_TIMEOUT_MS,
      10000,
      "DATABASE_CONNECTION_TIMEOUT_MS"
    ),

    idleTimeoutMs: parseInteger(
      env.DATABASE_IDLE_TIMEOUT_MS,
      30000,
      "DATABASE_IDLE_TIMEOUT_MS"
    )
  };

  validateDatabaseConfig(database);

  if (
    environment === "production" &&
    dialect === "postgres" &&
    database.ssl !== true
  ) {
    throw new DatabaseError({
      message: "Production PostgreSQL connections require SSL.",
      code: "DATABASE_SSL_REQUIRED"
    });
  }

  if (
    environment === "production" &&
    !database.connectionString &&
    (
      !database.host ||
      !database.database ||
      !database.username ||
      !database.password
    )
  ) {
    throw new DatabaseError({
      message: "Production database connection settings are incomplete.",
      code: "DATABASE_PRODUCTION_CONFIG_INCOMPLETE"
    });
  }

  return {
    environment,
    database,
    logging: {
      enabled: environment !== "production",
      includeQueryParameters: false
    }
  };
}

/**
 * Returns a safe diagnostic view.
 *
 * Credentials and connection strings are deliberately excluded.
 */
export function getSafeDatabaseConfigSummary(
  config: DatabaseApplicationConfig
): Record<string, unknown> {
  return {
    environment: config.environment,
    dialect: config.database.dialect,
    hostConfigured: Boolean(config.database.host),
    databaseConfigured: Boolean(config.database.database),
    connectionStringConfigured: Boolean(
      config.database.connectionString
    ),
    sslEnabled: config.database.ssl === true,
    maxConnections: config.database.maxConnections,
    connectionTimeoutMs:
      config.database.connectionTimeoutMs,
    loggingEnabled: config.logging.enabled
  };
}
