import { pathToFileURL } from 'node:url';
import { hashPassword } from '@supervista/auth';
import {
  branches,
  closeDbPool,
  createDbPool,
  createRuntimeDb,
  memberships,
  organizations,
  parseRuntimeDbEnv,
  schools,
  userCredentials,
  userProfiles,
  users,
  withTenantTransaction,
  type Database,
} from '@supervista/database';
import { and, eq, sql } from 'drizzle-orm';

export const DEV_SEED_DEFAULTS = {
  orgAdmin: {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'admin@supervista.in',
    displayName: 'Demo Org Admin',
  },
  schoolAdmin: {
    id: '11111111-1111-4111-8111-111111111112',
    email: 'schooladmin@supervista.in',
    displayName: 'Demo School Admin',
  },
  organization: {
    id: '22222222-2222-4222-8222-222222222222',
    slug: 'supervista-group',
    name: 'SuperVista Education Group',
    legalName: 'SuperVista Pvt. Ltd.',
  },
  schools: {
    main: {
      id: '33333333-3333-4333-8333-333333333333',
      code: 'SVPS_MAIN',
      name: 'SuperVista Public School',
      boardCode: 'CBSE',
    },
    west: {
      id: '33333333-3333-4333-8333-333333333334',
      code: 'SVPS_WEST',
      name: 'SuperVista West Academy',
      boardCode: 'ICSE',
    },
  },
  branches: {
    north: {
      id: '44444444-4444-4444-8444-444444444444',
      code: 'NORTH',
      name: 'North Campus',
      isPrimary: true,
    },
  },
  defaultPassword: 'DemoPassword!2026',
} as const;

export type DevSeedSummary = {
  organization: { id: string; slug: string; name: string };
  schools: Array<{ id: string; code: string; name: string }>;
  branches: Array<{ id: string; schoolId: string; code: string; name: string }>;
  users: Array<{ id: string; email: string; scope: 'organization' | 'school' }>;
  created: {
    users: number;
    organizations: number;
    schools: number;
    branches: number;
    memberships: number;
  };
};

export function assertDevSeedAllowed(env: NodeJS.ProcessEnv = process.env): void {
  const nodeEnv = (env['NODE_ENV'] ?? 'development').trim().toLowerCase();
  if (nodeEnv === 'production') {
    throw new Error('Refusing to run local dev seed script when NODE_ENV=production.');
  }
}

export function resolveDevSeedPassword(env: NodeJS.ProcessEnv = process.env): string {
  const configured = env['DEV_SEED_PASSWORD'];
  if (configured === undefined || configured.length === 0) {
    return DEV_SEED_DEFAULTS.defaultPassword;
  }
  if (configured.length < 8) {
    throw new Error('DEV_SEED_PASSWORD must be at least 8 characters long.');
  }
  return configured;
}

async function ensureSeedUser(
  db: Database,
  input: { id: string; email: string; displayName: string },
  passwordHash: string,
): Promise<{ id: string; email: string; created: boolean }> {
  const [existing] = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(sql`lower(${users.email}) = lower(${input.email})`)
    .limit(1);

  let userId = existing?.id;
  let created = false;

  if (userId === undefined) {
    const [inserted] = await db
      .insert(users)
      .values({
        id: input.id,
        email: input.email,
        status: 'active',
        emailVerifiedAt: new Date(),
      })
      .onConflictDoNothing()
      .returning({ id: users.id });

    if (inserted !== undefined) {
      userId = inserted.id;
      created = true;
    } else {
      const [reloaded] = await db
        .select({ id: users.id })
        .from(users)
        .where(sql`lower(${users.email}) = lower(${input.email})`)
        .limit(1);
      if (reloaded === undefined) {
        throw new Error(`Failed to resolve seeded user for ${input.email}.`);
      }
      userId = reloaded.id;
    }
  }

  await db
    .insert(userProfiles)
    .values({
      userId,
      displayName: input.displayName,
      preferredLocale: 'en',
    })
    .onConflictDoNothing();

  await db
    .insert(userCredentials)
    .values({
      userId,
      passwordHash,
      hashAlgorithm: 'argon2id',
    })
    .onConflictDoNothing();

  return { id: userId, email: input.email, created };
}

/**
 * Seeds deterministic, idempotent local development data using the least-privilege
 * runtime role (`supervista_app`, NOBYPASSRLS) so all writes exercise real RLS policies.
 */
export async function seedDevData(db: Database, rawPassword: string): Promise<DevSeedSummary> {
  const passwordHash = await hashPassword(rawPassword);

  const created = {
    users: 0,
    organizations: 0,
    schools: 0,
    branches: 0,
    memberships: 0,
  };

  const orgAdmin = await ensureSeedUser(db, DEV_SEED_DEFAULTS.orgAdmin, passwordHash);
  if (orgAdmin.created) created.users += 1;

  const schoolAdmin = await ensureSeedUser(db, DEV_SEED_DEFAULTS.schoolAdmin, passwordHash);
  if (schoolAdmin.created) created.users += 1;

  const orgDef = DEV_SEED_DEFAULTS.organization;
  const schoolSummaries: Array<{ id: string; code: string; name: string }> = [];
  const branchSummaries: Array<{ id: string; schoolId: string; code: string; name: string }> = [];

  await withTenantTransaction(db, { organizationId: orgDef.id }, async (tx) => {
    const insertedOrg = await tx
      .insert(organizations)
      .values({
        id: orgDef.id,
        slug: orgDef.slug,
        name: orgDef.name,
        legalName: orgDef.legalName,
        status: 'active',
        defaultLocale: 'en',
        defaultTimezone: 'Asia/Kolkata',
        defaultCurrency: 'INR',
      })
      .onConflictDoNothing()
      .returning({ id: organizations.id });
    if (insertedOrg.length > 0) created.organizations += 1;

    const [orgRow] = await tx
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.id, orgDef.id))
      .limit(1);
    if (orgRow === undefined) {
      throw new Error(
        `Seed organization slug "${orgDef.slug}" already exists under a different organization ID.`,
      );
    }

    for (const schoolDef of [DEV_SEED_DEFAULTS.schools.main, DEV_SEED_DEFAULTS.schools.west]) {
      const insertedSchool = await tx
        .insert(schools)
        .values({
          id: schoolDef.id,
          organizationId: orgDef.id,
          code: schoolDef.code,
          name: schoolDef.name,
          boardCode: schoolDef.boardCode,
          status: 'active',
          locale: 'en',
          timezone: 'Asia/Kolkata',
          currency: 'INR',
        })
        .onConflictDoNothing()
        .returning({ id: schools.id });
      if (insertedSchool.length > 0) created.schools += 1;

      const [schoolRow] = await tx
        .select({ id: schools.id, code: schools.code, name: schools.name })
        .from(schools)
        .where(
          and(
            eq(schools.organizationId, orgDef.id),
            sql`lower(${schools.code}) = lower(${schoolDef.code})`,
          ),
        )
        .limit(1);
      if (schoolRow === undefined) {
        throw new Error(`Failed to resolve seeded school "${schoolDef.code}".`);
      }
      schoolSummaries.push(schoolRow);
    }

    const mainSchool = schoolSummaries.find((s) => s.code === DEV_SEED_DEFAULTS.schools.main.code);
    if (mainSchool === undefined) {
      throw new Error('Failed to locate main seeded school for branch creation.');
    }

    const branchDef = DEV_SEED_DEFAULTS.branches.north;
    const insertedBranch = await tx
      .insert(branches)
      .values({
        id: branchDef.id,
        organizationId: orgDef.id,
        schoolId: mainSchool.id,
        code: branchDef.code,
        name: branchDef.name,
        status: 'active',
        isPrimary: branchDef.isPrimary,
      })
      .onConflictDoNothing()
      .returning({ id: branches.id });
    if (insertedBranch.length > 0) created.branches += 1;

    const [branchRow] = await tx
      .select({
        id: branches.id,
        schoolId: branches.schoolId,
        code: branches.code,
        name: branches.name,
      })
      .from(branches)
      .where(
        and(
          eq(branches.organizationId, orgDef.id),
          eq(branches.schoolId, mainSchool.id),
          sql`lower(${branches.code}) = lower(${branchDef.code})`,
        ),
      )
      .limit(1);
    if (branchRow === undefined) {
      throw new Error(`Failed to resolve seeded branch "${branchDef.code}".`);
    }
    branchSummaries.push(branchRow);

    const insertedOrgMembership = await tx
      .insert(memberships)
      .values({
        userId: orgAdmin.id,
        organizationId: orgDef.id,
        schoolId: null,
        branchId: null,
        scopeType: 'organization',
        status: 'active',
      })
      .onConflictDoNothing()
      .returning({ id: memberships.id });
    if (insertedOrgMembership.length > 0) created.memberships += 1;

    const insertedSchoolMembership = await tx
      .insert(memberships)
      .values({
        userId: schoolAdmin.id,
        organizationId: orgDef.id,
        schoolId: mainSchool.id,
        branchId: null,
        scopeType: 'school',
        status: 'active',
      })
      .onConflictDoNothing()
      .returning({ id: memberships.id });
    if (insertedSchoolMembership.length > 0) created.memberships += 1;
  });

  return {
    organization: { id: orgDef.id, slug: orgDef.slug, name: orgDef.name },
    schools: schoolSummaries,
    branches: branchSummaries,
    users: [
      { id: orgAdmin.id, email: orgAdmin.email, scope: 'organization' },
      { id: schoolAdmin.id, email: schoolAdmin.email, scope: 'school' },
    ],
    created,
  };
}

async function main(): Promise<void> {
  assertDevSeedAllowed(process.env);
  const rawPassword = resolveDevSeedPassword(process.env);
  const dbConfig = parseRuntimeDbEnv(process.env);
  const pool = createDbPool({ ...dbConfig, max: 2 });

  try {
    const db = createRuntimeDb(pool);
    const summary = await seedDevData(db, rawPassword);
    process.stdout.write(`${JSON.stringify({ event: 'dev_seed_completed', ...summary })}\n`);
  } finally {
    await closeDbPool(pool);
  }
}

const isDirectEntry =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectEntry) {
  main().catch((err: unknown) => {
    const message = err instanceof Error ? err.message : 'Unknown seed error';
    process.stderr.write(`${JSON.stringify({ event: 'dev_seed_failed', error: message })}\n`);
    process.exitCode = 1;
  });
}
