import { z } from 'zod';

function isPostgresUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === 'postgresql:' || parsed.protocol === 'postgres:') &&
      parsed.hostname.length > 0 &&
      parsed.pathname.length > 1
    );
  } catch {
    return false;
  }
}

const PostgresUrlSchema = z
  .string()
  .trim()
  .min(1)
  .refine(isPostgresUrl, 'Must be a valid postgresql:// or postgres:// connection URL');

const RawRuntimeDbEnvSchema = z.object({
  DATABASE_URL: PostgresUrlSchema,
  DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  DB_IDLE_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(300_000).default(30_000),
  DB_CONNECTION_TIMEOUT_MS: z.coerce.number().int().min(500).max(60_000).default(5_000),
  DB_SSL: z.enum(['true', 'false']).default('false'),
});

const RawMigrationDbEnvSchema = z.object({
  DATABASE_MIGRATION_URL: PostgresUrlSchema,
  DB_SSL: z.enum(['true', 'false']).default('false'),
});

export type RuntimeDbConfig = {
  connectionString: string;
  max: number;
  idleTimeoutMillis: number;
  connectionTimeoutMillis: number;
  ssl: boolean;
};

export type MigrationDbConfig = {
  connectionString: string;
  ssl: boolean;
};

function formatConfigErrors(error: z.ZodError): string {
  // Never emit raw env values or connection strings (credentials safety).
  return error.issues
    .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('; ');
}

export function parseRuntimeDbEnv(source: NodeJS.ProcessEnv = process.env): RuntimeDbConfig {
  const result = RawRuntimeDbEnvSchema.safeParse(source);
  if (!result.success) {
    throw new Error(
      `Invalid runtime database environment configuration: ${formatConfigErrors(result.error)}`,
    );
  }

  return {
    connectionString: result.data.DATABASE_URL,
    max: result.data.DB_POOL_MAX,
    idleTimeoutMillis: result.data.DB_IDLE_TIMEOUT_MS,
    connectionTimeoutMillis: result.data.DB_CONNECTION_TIMEOUT_MS,
    ssl: result.data.DB_SSL === 'true',
  };
}

export function parseMigrationDbEnv(source: NodeJS.ProcessEnv = process.env): MigrationDbConfig {
  const result = RawMigrationDbEnvSchema.safeParse(source);
  if (!result.success) {
    throw new Error(
      `Invalid migration database environment configuration: ${formatConfigErrors(result.error)}`,
    );
  }

  return {
    connectionString: result.data.DATABASE_MIGRATION_URL,
    ssl: result.data.DB_SSL === 'true',
  };
}
