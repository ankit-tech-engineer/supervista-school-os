import { sql } from 'drizzle-orm';
import type { Database } from './client.js';
import { parseTenantContext, type TenantContext } from './context.js';
import { TENANT_SETTING_KEYS } from './roles.js';

export type TenantTransaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/**
 * Runs a callback inside a PostgreSQL transaction with transaction-local
 * tenant settings (`set_config(..., true)`).
 *
 * The third argument `true` guarantees settings are scoped strictly to the
 * current transaction and cleared automatically on COMMIT or ROLLBACK,
 * preventing connection-pool tenant context leakage.
 */
export async function withTenantTransaction<T>(
  db: Database,
  rawContext: TenantContext,
  fn: (tx: TenantTransaction) => Promise<T>,
): Promise<T> {
  const ctx = parseTenantContext(rawContext);

  return db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT set_config(${TENANT_SETTING_KEYS.organizationId}, ${ctx.organizationId}, true)`,
    );
    await tx.execute(
      sql`SELECT set_config(${TENANT_SETTING_KEYS.schoolId}, ${ctx.schoolId ?? ''}, true)`,
    );
    return fn(tx);
  });
}
