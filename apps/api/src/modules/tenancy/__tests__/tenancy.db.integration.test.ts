import { randomUUID } from 'node:crypto';
import { hashPassword, verifyAccessToken } from '@supervista/auth';
import {
  ApiErrorEnvelopeSchema,
  BranchesListResponseSchema,
  BranchSummarySchema,
  MeContextResponseSchema,
  SchoolsListResponseSchema,
  SchoolSummarySchema,
  SwitchContextResponseSchema,
} from '@supervista/contracts';
import {
  branches,
  closeDbPool,
  createDbPool,
  createRuntimeDb,
  DB_ROLES,
  memberships,
  organizations,
  parseRuntimeDbEnv,
  schools,
  TENANCY_TABLES,
  userCredentials,
  userProfiles,
  users,
  withTenantTransaction,
  type Database,
} from '@supervista/database';
import { eq } from 'drizzle-orm';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../../app.js';
import { parseApiEnv, parseAuthEnv } from '../../../config/env.js';
import { createLogger } from '../../../platform/logging/logger.js';
import { InMemoryRateLimiter } from '../../../platform/middleware/rate-limit.js';
import { createRequireAuthMiddleware } from '../../../platform/middleware/require-auth.js';
import { createIdentityController } from '../../identity/identity.controller.js';
import { createDrizzleIdentityRepository } from '../../identity/identity.repository.js';
import { createIdentityRouter } from '../../identity/identity.routes.js';
import { createIdentityService } from '../../identity/identity.service.js';
import { createTenancyController } from '../tenancy.controller.js';
import { createDrizzleTenancyRepository } from '../tenancy.repository.js';
import { createTenancyRoutes } from '../tenancy.routes.js';
import { createTenancyService } from '../tenancy.service.js';

async function expectPgError(operation: Promise<unknown>, expectedCode: string): Promise<void> {
  try {
    await operation;
  } catch (err) {
    const pgErr =
      err instanceof Error && err.cause instanceof Error
        ? (err.cause as Error & { code?: string })
        : (err as Error & { code?: string });
    expect(pgErr.code).toBe(expectedCode);
    return;
  }
  throw new Error(`Expected PostgreSQL error ${expectedCode}`);
}

describe('Tenancy API, RLS, and worker isolation suite (real PostgreSQL)', () => {
  let pool: Pool;
  let db: Database;
  let app: ReturnType<typeof createApp>['app'];
  let authEnv: ReturnType<typeof parseAuthEnv>;

  const password = 'StrongPassword!2026';
  const orgAdminId = randomUUID();
  const orgAdminEmail = `orgadmin-${orgAdminId.slice(0, 8)}@school.in`;
  const schoolAdminId = randomUUID();
  const schoolAdminEmail = `schooladmin-${schoolAdminId.slice(0, 8)}@school.in`;

  const orgAId = randomUUID();
  const orgBId = randomUUID();
  const schoolA1Id = randomUUID();
  const schoolA2Id = randomUUID();
  const schoolB1Id = randomUUID();
  const branchA1Id = randomUUID();
  const branchB1Id = randomUUID();

  beforeAll(async () => {
    const dbConfig = parseRuntimeDbEnv(process.env);
    pool = createDbPool({ ...dbConfig, max: 4 });
    db = createRuntimeDb(pool);

    const passwordHash = await hashPassword(password);
    await db.insert(users).values([
      { id: orgAdminId, email: orgAdminEmail, status: 'active' },
      { id: schoolAdminId, email: schoolAdminEmail, status: 'active' },
    ]);
    await db.insert(userProfiles).values([
      { userId: orgAdminId, displayName: 'Org A Admin' },
      { userId: schoolAdminId, displayName: 'School A1 Admin' },
    ]);
    await db.insert(userCredentials).values([
      { userId: orgAdminId, passwordHash },
      { userId: schoolAdminId, passwordHash },
    ]);

    // Seed Org A with two schools + one branch + memberships
    await withTenantTransaction(db, { organizationId: orgAId }, async (tx) => {
      await tx.insert(organizations).values({
        id: orgAId,
        slug: `org-a-${orgAId.slice(0, 8)}`,
        name: 'Organization A',
      });
      await tx.insert(schools).values([
        {
          id: schoolA1Id,
          organizationId: orgAId,
          code: 'A1',
          name: 'School A1',
          boardCode: 'CBSE',
        },
        {
          id: schoolA2Id,
          organizationId: orgAId,
          code: 'A2',
          name: 'School A2',
          boardCode: 'ICSE',
        },
      ]);
      await tx.insert(branches).values({
        id: branchA1Id,
        organizationId: orgAId,
        schoolId: schoolA1Id,
        code: 'MAIN',
        name: 'Main Campus A1',
        isPrimary: true,
      });
      await tx.insert(memberships).values([
        {
          userId: orgAdminId,
          organizationId: orgAId,
          scopeType: 'organization',
          status: 'active',
        },
        {
          userId: schoolAdminId,
          organizationId: orgAId,
          schoolId: schoolA1Id,
          scopeType: 'school',
          status: 'active',
        },
      ]);
    });

    // Seed Org B (completely isolated tenant)
    await withTenantTransaction(db, { organizationId: orgBId }, async (tx) => {
      await tx.insert(organizations).values({
        id: orgBId,
        slug: `org-b-${orgBId.slice(0, 8)}`,
        name: 'Organization B',
      });
      await tx.insert(schools).values({
        id: schoolB1Id,
        organizationId: orgBId,
        code: 'B1',
        name: 'School B1',
      });
      await tx.insert(branches).values({
        id: branchB1Id,
        organizationId: orgBId,
        schoolId: schoolB1Id,
        code: 'MAIN',
        name: 'Main Campus B1',
        isPrimary: true,
      });
    });

    const env = parseApiEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent' });
    authEnv = parseAuthEnv(
      {
        AUTH_JWT_SECRET:
          process.env['AUTH_JWT_SECRET'] ?? 'integration-jwt-secret-at-least-32-bytes!',
        AUTH_OTP_PEPPER:
          process.env['AUTH_OTP_PEPPER'] ?? 'integration-otp-pepper-at-least-32-bytes!',
      },
      'test',
    );
    const logger = createLogger({ level: 'silent', env: 'test' });
    const identityRepo = createDrizzleIdentityRepository(db);
    const identityService = createIdentityService({
      repository: identityRepo,
      otpProvider: { sendOtp: async () => {} },
      authEnv,
      logger,
    });
    const identityController = createIdentityController({
      service: identityService,
      cookieSecure: false,
      corsOrigins: [],
    });
    const requireAuth = createRequireAuthMiddleware({
      secret: authEnv.jwtSecret,
      issuer: authEnv.jwtIssuer,
      audience: authEnv.jwtAudience,
    });
    const tenancyRepo = createDrizzleTenancyRepository(db);
    const tenancyService = createTenancyService({
      tenancyRepository: tenancyRepo,
      identityRepository: identityRepo,
      authEnv,
    });
    const tenancyController = createTenancyController(tenancyService);
    const tenancyRoutes = createTenancyRoutes({ controller: tenancyController, requireAuth });

    app = createApp({
      env,
      logger,
      configureRoutes(apiRouter) {
        apiRouter.use(
          '/auth',
          createIdentityRouter({
            controller: identityController,
            requireAuth,
            rateLimiter: new InMemoryRateLimiter(),
          }),
        );
        apiRouter.use('/me', tenancyRoutes.meRouter);
        apiRouter.use('/context', tenancyRoutes.contextRouter);
        apiRouter.use('/organizations', tenancyRoutes.organizationsRouter);
      },
    }).app;
  });

  afterAll(async () => {
    try {
      await withTenantTransaction(db, { organizationId: orgAId }, async (tx) => {
        await tx.delete(memberships).where(eq(memberships.organizationId, orgAId));
        await tx.delete(branches).where(eq(branches.organizationId, orgAId));
        await tx.delete(schools).where(eq(schools.organizationId, orgAId));
        await tx.delete(organizations).where(eq(organizations.id, orgAId));
      });
      await withTenantTransaction(db, { organizationId: orgBId }, async (tx) => {
        await tx.delete(branches).where(eq(branches.organizationId, orgBId));
        await tx.delete(schools).where(eq(schools.organizationId, orgBId));
        await tx.delete(organizations).where(eq(organizations.id, orgBId));
      });
      await db.delete(users).where(eq(users.id, orgAdminId));
      await db.delete(users).where(eq(users.id, schoolAdminId));
    } finally {
      await closeDbPool(pool);
    }
  });

  it('verifies tenancy tables have ENABLE+FORCE RLS and are not owned by supervista_app', async () => {
    const ownerRes = await pool.query<{ tablename: string; tableowner: string }>(
      `SELECT tablename, tableowner FROM pg_tables
       WHERE schemaname = 'public' AND tablename = ANY($1::text[])`,
      [[...TENANCY_TABLES]],
    );
    expect(ownerRes.rows).toHaveLength(TENANCY_TABLES.length);
    for (const row of ownerRes.rows) {
      expect(row.tableowner).toBe(DB_ROLES.migrator);
      expect(row.tableowner).not.toBe(DB_ROLES.runtime);
    }

    const rlsRes = await pool.query<{
      relname: string;
      relrowsecurity: boolean;
      relforcerowsecurity: boolean;
    }>(
      `SELECT relname, relrowsecurity, relforcerowsecurity
       FROM pg_class WHERE relname = ANY($1::text[])`,
      [[...TENANCY_TABLES]],
    );
    expect(rlsRes.rows).toHaveLength(TENANCY_TABLES.length);
    for (const row of rlsRes.rows) {
      expect(row.relrowsecurity).toBe(true);
      expect(row.relforcerowsecurity).toBe(true);
    }
  });

  it('fails closed without user/org context and enforces composite FKs', async () => {
    expect(await db.select().from(organizations)).toHaveLength(0);
    expect(await db.select().from(schools)).toHaveLength(0);
    expect(await db.select().from(branches)).toHaveLength(0);
    expect(await db.select().from(memberships)).toHaveLength(0);

    await expectPgError(db.insert(organizations).values({ slug: 'nope', name: 'Nope' }), '42501');

    await expectPgError(
      withTenantTransaction(db, { organizationId: orgAId }, async (tx) => {
        await tx.insert(branches).values({
          organizationId: orgAId,
          schoolId: schoolB1Id, // belongs to Org B!
          code: 'BAD',
          name: 'Cross-Org Branch',
        });
      }),
      '23503',
    );
  });

  it('enforces recursion-free membership discovery, context switching, and school/branch scoping', async () => {
    // Login as Org A Admin
    const orgLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: orgAdminEmail, password });
    expect(orgLogin.status).toBe(200);
    const orgToken = (orgLogin.body as { accessToken: string }).accessToken;

    // GET /me/context sees ONLY Org A (never Org B!)
    const meRes = await request(app)
      .get('/api/v1/me/context')
      .set('Authorization', `Bearer ${orgToken}`);
    expect(meRes.status).toBe(200);
    expect(MeContextResponseSchema.safeParse(meRes.body).success).toBe(true);
    expect(
      (meRes.body as { organizations: Array<{ id: string }> }).organizations.map((o) => o.id),
    ).toEqual([orgAId]);

    // Switch into Org A / School A1 / Branch A1 -> fresh JWT carries tenant claims
    const switchRes = await request(app)
      .post('/api/v1/context/switch')
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ organizationId: orgAId, schoolId: schoolA1Id, branchId: branchA1Id });
    expect(switchRes.status).toBe(200);
    expect(SwitchContextResponseSchema.safeParse(switchRes.body).success).toBe(true);
    const switchedClaims = await verifyAccessToken(
      (switchRes.body as { accessToken: string }).accessToken,
      { secret: authEnv.jwtSecret, issuer: authEnv.jwtIssuer, audience: authEnv.jwtAudience },
    );
    expect(switchedClaims.organizationId).toBe(orgAId);
    expect(switchedClaims.schoolId).toBe(schoolA1Id);
    expect(switchedClaims.branchId).toBe(branchA1Id);

    // Cross-tenant switch into Org B -> 403 FORBIDDEN even knowing exact UUID
    const crossSwitch = await request(app)
      .post('/api/v1/context/switch')
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ organizationId: orgBId });
    expect(crossSwitch.status).toBe(403);
    expect(ApiErrorEnvelopeSchema.safeParse(crossSwitch.body).success).toBe(true);

    // Org Admin creates school + branch -> 201; duplicate code -> 409
    const createdSchool = await request(app)
      .post(`/api/v1/organizations/${orgAId}/schools`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ code: 'A3', name: 'School A3', boardCode: 'STATE' });
    expect(createdSchool.status).toBe(201);
    expect(SchoolSummarySchema.safeParse(createdSchool.body).success).toBe(true);
    const schoolA3Id = (createdSchool.body as { id: string }).id;

    const dupSchool = await request(app)
      .post(`/api/v1/organizations/${orgAId}/schools`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ code: 'a3', name: 'Duplicate School A3' });
    expect(dupSchool.status).toBe(409);

    const createdBranch = await request(app)
      .post(`/api/v1/organizations/${orgAId}/schools/${schoolA3Id}/branches`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ code: 'WEST', name: 'West Campus', isPrimary: true });
    expect(createdBranch.status).toBe(201);
    expect(BranchSummarySchema.safeParse(createdBranch.body).success).toBe(true);

    // Login as School A1 Admin -> strictly confined to A1
    const schoolLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: schoolAdminEmail, password });
    const schoolToken = (schoolLogin.body as { accessToken: string }).accessToken;

    const a1Schools = await request(app)
      .get(`/api/v1/organizations/${orgAId}/schools`)
      .set('Authorization', `Bearer ${schoolToken}`);
    expect(a1Schools.status).toBe(200);
    expect(SchoolsListResponseSchema.safeParse(a1Schools.body).success).toBe(true);
    expect((a1Schools.body as { schools: Array<{ id: string }> }).schools.map((s) => s.id)).toEqual(
      [schoolA1Id],
    );

    // School A1 Admin cannot create schools or view/create branches in A2
    expect(
      (
        await request(app)
          .post(`/api/v1/organizations/${orgAId}/schools`)
          .set('Authorization', `Bearer ${schoolToken}`)
          .send({ code: 'NOPE', name: 'Unauthorized School' })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .get(`/api/v1/organizations/${orgAId}/schools/${schoolA2Id}/branches`)
          .set('Authorization', `Bearer ${schoolToken}`)
      ).status,
    ).toBe(403);

    const a1Branches = await request(app)
      .get(`/api/v1/organizations/${orgAId}/schools/${schoolA1Id}/branches`)
      .set('Authorization', `Bearer ${schoolToken}`);
    expect(a1Branches.status).toBe(200);
    expect(BranchesListResponseSchema.safeParse(a1Branches.body).success).toBe(true);
  });

  it('isolates non-HTTP worker tasks across tenants', async () => {
    const workerRows = await withTenantTransaction(
      db,
      { organizationId: orgAId, schoolId: schoolA1Id },
      async (tx) => tx.select().from(branches),
    );
    expect(workerRows.map((b) => b.id)).toEqual([branchA1Id]);

    const crossWorkerRows = await withTenantTransaction(
      db,
      { organizationId: orgAId, schoolId: schoolA1Id },
      async (tx) => tx.select().from(branches).where(eq(branches.id, branchB1Id)),
    );
    expect(crossWorkerRows).toHaveLength(0);
  });
});
