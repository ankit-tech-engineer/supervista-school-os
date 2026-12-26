import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDbPool, createDbPool, createRuntimeDb, type Database } from '../src/client.js';
import { parseRuntimeDbEnv } from '../src/config.js';
import { rlsDemoOrganizations, rlsDemoRecords, rlsDemoSchools } from '../src/schema/index.js';
import { withTenantTransaction } from '../src/transaction.js';

describe('Connection-pool tenant context isolation (max: 1)', () => {
  let pool: Pool;
  let db: Database;

  const orgAId = randomUUID();
  const orgBId = randomUUID();
  const schoolAId = randomUUID();
  const schoolBId = randomUUID();
  const recordAId = randomUUID();
  const recordBId = randomUUID();

  beforeAll(async () => {
    const config = parseRuntimeDbEnv(process.env);
    // Single physical connection forces every sequential query to reuse the same session.
    pool = createDbPool({ ...config, max: 1 });
    db = createRuntimeDb(pool);

    await withTenantTransaction(db, { organizationId: orgAId }, async (tx) => {
      await tx.insert(rlsDemoOrganizations).values({ id: orgAId, name: 'Pool Org A' });
      await tx.insert(rlsDemoSchools).values({
        id: schoolAId,
        organizationId: orgAId,
        name: 'Pool School A',
      });
    });
    await withTenantTransaction(db, { organizationId: orgAId, schoolId: schoolAId }, async (tx) => {
      await tx.insert(rlsDemoRecords).values({
        id: recordAId,
        organizationId: orgAId,
        schoolId: schoolAId,
        label: 'Pool record A',
      });
    });

    await withTenantTransaction(db, { organizationId: orgBId }, async (tx) => {
      await tx.insert(rlsDemoOrganizations).values({ id: orgBId, name: 'Pool Org B' });
      await tx.insert(rlsDemoSchools).values({
        id: schoolBId,
        organizationId: orgBId,
        name: 'Pool School B',
      });
    });
    await withTenantTransaction(db, { organizationId: orgBId, schoolId: schoolBId }, async (tx) => {
      await tx.insert(rlsDemoRecords).values({
        id: recordBId,
        organizationId: orgBId,
        schoolId: schoolBId,
        label: 'Pool record B',
      });
    });
  });

  afterAll(async () => {
    try {
      await withTenantTransaction(
        db,
        { organizationId: orgAId, schoolId: schoolAId },
        async (tx) => {
          await tx.delete(rlsDemoRecords).where(eq(rlsDemoRecords.id, recordAId));
        },
      );
      await withTenantTransaction(db, { organizationId: orgAId }, async (tx) => {
        await tx.delete(rlsDemoSchools).where(eq(rlsDemoSchools.id, schoolAId));
        await tx.delete(rlsDemoOrganizations).where(eq(rlsDemoOrganizations.id, orgAId));
      });
      await withTenantTransaction(
        db,
        { organizationId: orgBId, schoolId: schoolBId },
        async (tx) => {
          await tx.delete(rlsDemoRecords).where(eq(rlsDemoRecords.id, recordBId));
        },
      );
      await withTenantTransaction(db, { organizationId: orgBId }, async (tx) => {
        await tx.delete(rlsDemoSchools).where(eq(rlsDemoSchools.id, schoolBId));
        await tx.delete(rlsDemoOrganizations).where(eq(rlsDemoOrganizations.id, orgBId));
      });
    } finally {
      await closeDbPool(pool);
    }
  });

  it('does not leak tenant context across commit, rollback, or bare pool queries', async () => {
    // 1. Query as Tenant A and commit.
    const tenantARows = await withTenantTransaction(
      db,
      { organizationId: orgAId, schoolId: schoolAId },
      async (tx) => tx.select().from(rlsDemoRecords),
    );
    expect(tenantARows.map((r) => r.id)).toEqual([recordAId]);

    // 2. Immediate bare query on the SAME physical connection must see ZERO rows.
    const leakedAfterCommit = await db.select().from(rlsDemoRecords);
    expect(leakedAfterCommit).toHaveLength(0);

    // 3. Transaction as Tenant A that throws (triggers ROLLBACK).
    await expect(
      withTenantTransaction(db, { organizationId: orgAId, schoolId: schoolAId }, async () => {
        throw new Error('simulated failure');
      }),
    ).rejects.toThrow('simulated failure');

    // 4. Immediate bare query after ROLLBACK must see ZERO rows.
    const leakedAfterRollback = await db.select().from(rlsDemoRecords);
    expect(leakedAfterRollback).toHaveLength(0);

    // 5. Subsequent transaction as Tenant B sees ONLY Tenant B rows.
    const tenantBRows = await withTenantTransaction(
      db,
      { organizationId: orgBId, schoolId: schoolBId },
      async (tx) => tx.select().from(rlsDemoRecords),
    );
    expect(tenantBRows.map((r) => r.id)).toEqual([recordBId]);
  });
});
