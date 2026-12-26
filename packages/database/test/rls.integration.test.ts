import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDbPool, createDbPool, createRuntimeDb, type Database } from '../src/client.js';
import { parseRuntimeDbEnv } from '../src/config.js';
import { createDatabaseReadinessCheck } from '../src/readiness.js';
import { DB_ROLES, RLS_DEMO_TABLES } from '../src/roles.js';
import { rlsDemoOrganizations, rlsDemoRecords, rlsDemoSchools } from '../src/schema/index.js';
import { withTenantTransaction } from '../src/transaction.js';

async function expectPgError(
  operation: Promise<unknown>,
  expectedCode: string,
  expectedPattern: RegExp,
): Promise<void> {
  try {
    await operation;
  } catch (err) {
    const pgErr =
      err instanceof Error && err.cause instanceof Error
        ? (err.cause as Error & { code?: string })
        : (err as Error & { code?: string });
    expect(pgErr.code).toBe(expectedCode);
    expect(pgErr.message).toMatch(expectedPattern);
    return;
  }
  throw new Error(`Expected PostgreSQL error ${expectedCode} matching ${expectedPattern}`);
}

describe('Mandatory PostgreSQL RLS isolation suite (LLD v1.0 Section 15.1)', () => {
  let pool: Pool;
  let db: Database;

  const orgAId = randomUUID();
  const orgBId = randomUUID();
  const schoolA1Id = randomUUID();
  const schoolA2Id = randomUUID();
  const schoolB1Id = randomUUID();
  const recordA1Id = randomUUID();
  const recordB1Id = randomUUID();

  beforeAll(async () => {
    const config = parseRuntimeDbEnv(process.env);
    pool = createDbPool({ ...config, max: 4 });
    db = createRuntimeDb(pool);

    // Seed Tenant A
    await withTenantTransaction(db, { organizationId: orgAId }, async (tx) => {
      await tx.insert(rlsDemoOrganizations).values({ id: orgAId, name: 'Org A' });
      await tx.insert(rlsDemoSchools).values([
        { id: schoolA1Id, organizationId: orgAId, name: 'School A1' },
        { id: schoolA2Id, organizationId: orgAId, name: 'School A2' },
      ]);
    });
    await withTenantTransaction(
      db,
      { organizationId: orgAId, schoolId: schoolA1Id },
      async (tx) => {
        await tx.insert(rlsDemoRecords).values({
          id: recordA1Id,
          organizationId: orgAId,
          schoolId: schoolA1Id,
          label: 'Tenant A confidential record',
        });
      },
    );

    // Seed Tenant B
    await withTenantTransaction(db, { organizationId: orgBId }, async (tx) => {
      await tx.insert(rlsDemoOrganizations).values({ id: orgBId, name: 'Org B' });
      await tx.insert(rlsDemoSchools).values({
        id: schoolB1Id,
        organizationId: orgBId,
        name: 'School B1',
      });
    });
    await withTenantTransaction(
      db,
      { organizationId: orgBId, schoolId: schoolB1Id },
      async (tx) => {
        await tx.insert(rlsDemoRecords).values({
          id: recordB1Id,
          organizationId: orgBId,
          schoolId: schoolB1Id,
          label: 'Tenant B confidential record',
        });
      },
    );
  });

  afterAll(async () => {
    try {
      await withTenantTransaction(
        db,
        { organizationId: orgAId, schoolId: schoolA1Id },
        async (tx) => {
          await tx.delete(rlsDemoRecords).where(eq(rlsDemoRecords.id, recordA1Id));
        },
      );
      await withTenantTransaction(db, { organizationId: orgAId }, async (tx) => {
        await tx.delete(rlsDemoSchools).where(eq(rlsDemoSchools.organizationId, orgAId));
        await tx.delete(rlsDemoOrganizations).where(eq(rlsDemoOrganizations.id, orgAId));
      });
      await withTenantTransaction(
        db,
        { organizationId: orgBId, schoolId: schoolB1Id },
        async (tx) => {
          await tx.delete(rlsDemoRecords).where(eq(rlsDemoRecords.id, recordB1Id));
        },
      );
      await withTenantTransaction(db, { organizationId: orgBId }, async (tx) => {
        await tx.delete(rlsDemoSchools).where(eq(rlsDemoSchools.organizationId, orgBId));
        await tx.delete(rlsDemoOrganizations).where(eq(rlsDemoOrganizations.id, orgBId));
      });
    } finally {
      await closeDbPool(pool);
    }
  });

  it('verifies runtime role is least-privilege with NOBYPASSRLS and does not own RLS tables', async () => {
    const roleResult = await pool.query<{
      rolname: string;
      rolsuper: boolean;
      rolbypassrls: boolean;
      rolcreatedb: boolean;
      rolcreaterole: boolean;
      rolinherit: boolean;
    }>(
      `SELECT rolname, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole, rolinherit
       FROM pg_roles WHERE rolname = current_user`,
    );

    const role = roleResult.rows[0];
    expect(role).toBeDefined();
    expect(role?.rolname).toBe(DB_ROLES.runtime);
    expect(role?.rolsuper).toBe(false);
    expect(role?.rolbypassrls).toBe(false);
    expect(role?.rolcreatedb).toBe(false);
    expect(role?.rolcreaterole).toBe(false);
    expect(role?.rolinherit).toBe(false);

    const ownerResult = await pool.query<{ tablename: string; tableowner: string }>(
      `SELECT tablename, tableowner FROM pg_tables
       WHERE schemaname = 'public' AND tablename = ANY($1::text[])`,
      [[...RLS_DEMO_TABLES]],
    );
    expect(ownerResult.rows).toHaveLength(RLS_DEMO_TABLES.length);
    for (const row of ownerResult.rows) {
      expect(row.tableowner).not.toBe(DB_ROLES.runtime);
      expect(row.tableowner).toBe(DB_ROLES.migrator);
    }

    const rlsResult = await pool.query<{
      relname: string;
      relrowsecurity: boolean;
      relforcerowsecurity: boolean;
    }>(
      `SELECT relname, relrowsecurity, relforcerowsecurity
       FROM pg_class
       WHERE relname = ANY($1::text[])`,
      [[...RLS_DEMO_TABLES]],
    );
    expect(rlsResult.rows).toHaveLength(RLS_DEMO_TABLES.length);
    for (const row of rlsResult.rows) {
      expect(row.relrowsecurity).toBe(true);
      expect(row.relforcerowsecurity).toBe(true);
    }
  });

  it('passes database readiness check', async () => {
    const check = createDatabaseReadinessCheck(pool);
    expect(await check.check()).toBe(true);
  });

  it('fails closed when tenant context is missing (no hidden bypass)', async () => {
    const orgs = await db.select().from(rlsDemoOrganizations);
    const schools = await db.select().from(rlsDemoSchools);
    const records = await db.select().from(rlsDemoRecords);

    expect(orgs).toHaveLength(0);
    expect(schools).toHaveLength(0);
    expect(records).toHaveLength(0);

    await expectPgError(
      db.insert(rlsDemoOrganizations).values({ id: randomUUID(), name: 'No Context Org' }),
      '42501',
      /row-level security/i,
    );
  });

  it('prevents Tenant A from reading Tenant B rows even when knowing Tenant B UUIDs', async () => {
    await withTenantTransaction(
      db,
      { organizationId: orgAId, schoolId: schoolA1Id },
      async (tx) => {
        const crossOrg = await tx
          .select()
          .from(rlsDemoOrganizations)
          .where(eq(rlsDemoOrganizations.id, orgBId));
        const crossSchool = await tx
          .select()
          .from(rlsDemoSchools)
          .where(eq(rlsDemoSchools.id, schoolB1Id));
        const crossRecord = await tx
          .select()
          .from(rlsDemoRecords)
          .where(eq(rlsDemoRecords.id, recordB1Id));
        const ownRecords = await tx.select().from(rlsDemoRecords);

        expect(crossOrg).toHaveLength(0);
        expect(crossSchool).toHaveLength(0);
        expect(crossRecord).toHaveLength(0);
        expect(ownRecords.map((r) => r.id)).toEqual([recordA1Id]);
      },
    );
  });

  it('scopes rls_demo_schools to org in org context and single school in school context', async () => {
    const orgScopedSchools = await withTenantTransaction(
      db,
      { organizationId: orgAId },
      async (tx) => tx.select().from(rlsDemoSchools),
    );
    expect(orgScopedSchools.map((s) => s.id).sort()).toEqual([schoolA1Id, schoolA2Id].sort());

    const schoolScopedSchools = await withTenantTransaction(
      db,
      { organizationId: orgAId, schoolId: schoolA1Id },
      async (tx) => tx.select().from(rlsDemoSchools),
    );
    expect(schoolScopedSchools.map((s) => s.id)).toEqual([schoolA1Id]);
  });

  it('prevents Tenant A from updating, deleting, or inserting rows belonging to Tenant B', async () => {
    await withTenantTransaction(
      db,
      { organizationId: orgAId, schoolId: schoolA1Id },
      async (tx) => {
        const updated = await tx
          .update(rlsDemoRecords)
          .set({ label: 'Tampered by Tenant A' })
          .where(eq(rlsDemoRecords.id, recordB1Id))
          .returning();
        expect(updated).toHaveLength(0);

        const deleted = await tx
          .delete(rlsDemoRecords)
          .where(eq(rlsDemoRecords.id, recordB1Id))
          .returning();
        expect(deleted).toHaveLength(0);
      },
    );

    await expectPgError(
      withTenantTransaction(db, { organizationId: orgAId, schoolId: schoolA1Id }, async (tx) => {
        await tx.insert(rlsDemoRecords).values({
          id: randomUUID(),
          organizationId: orgBId,
          schoolId: schoolB1Id,
          label: 'Spoofed cross-tenant insert',
        });
      }),
      '42501',
      /row-level security/i,
    );

    // Mismatched (organizationA, schoolB) violates composite FK even if school context matches.
    await expectPgError(
      withTenantTransaction(db, { organizationId: orgAId, schoolId: schoolB1Id }, async (tx) => {
        await tx.insert(rlsDemoRecords).values({
          id: randomUUID(),
          organizationId: orgAId,
          schoolId: schoolB1Id,
          label: 'Mismatched org-school FK insert',
        });
      }),
      '23503',
      /rls_demo_records_org_school_fk|foreign key/i,
    );

    // Confirm Tenant B row is completely untouched.
    const untouched = await withTenantTransaction(
      db,
      { organizationId: orgBId, schoolId: schoolB1Id },
      async (tx) => {
        return tx.select().from(rlsDemoRecords).where(eq(rlsDemoRecords.id, recordB1Id));
      },
    );
    expect(untouched[0]?.label).toBe('Tenant B confidential record');
  });

  it('requires schoolId context for school-scoped rls_demo_records', async () => {
    const recordsWithoutSchool = await withTenantTransaction(
      db,
      { organizationId: orgAId },
      async (tx) => tx.select().from(rlsDemoRecords),
    );
    expect(recordsWithoutSchool).toHaveLength(0);

    const settingCheck = await withTenantTransaction(db, { organizationId: orgAId }, async (tx) => {
      const res = await tx.execute(sql`SELECT current_setting('app.school_id', true) AS val`);
      return res.rows[0];
    });
    expect((settingCheck as { val?: string } | undefined)?.val).toBe('');
  });
});
