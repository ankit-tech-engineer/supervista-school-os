import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import type { MigrationDbConfig, RuntimeDbConfig } from './config.js';
import * as schema from './schema/index.js';

export type AppSchema = typeof schema;
export type Database = NodePgDatabase<AppSchema>;

export function createDbPool(config: RuntimeDbConfig): Pool {
  const poolConfig: PoolConfig = {
    connectionString: config.connectionString,
    max: config.max,
    idleTimeoutMillis: config.idleTimeoutMillis,
    connectionTimeoutMillis: config.connectionTimeoutMillis,
    ssl: config.ssl ? { rejectUnauthorized: true } : false,
  };

  return new Pool(poolConfig);
}

export function createRuntimeDb(pool: Pool): Database {
  return drizzle({ client: pool, schema });
}

export function createMigrationPool(config: MigrationDbConfig): Pool {
  return new Pool({
    connectionString: config.connectionString,
    max: 1,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
    ssl: config.ssl ? { rejectUnauthorized: true } : false,
  });
}

export async function closeDbPool(pool: Pool): Promise<void> {
  await pool.end();
}
