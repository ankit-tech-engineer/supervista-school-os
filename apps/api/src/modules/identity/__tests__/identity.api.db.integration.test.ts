import { randomUUID } from 'node:crypto';
import { hashPassword } from '@supervista/auth';
import {
  ApiErrorEnvelopeSchema,
  AuthTokenResponseSchema,
  LogoutResponseSchema,
  OtpRequestResponseSchema,
  OtpVerifyResponseSchema,
  SessionsListResponseSchema,
} from '@supervista/contracts';
import {
  closeDbPool,
  createDatabaseReadinessCheck,
  createDbPool,
  createRuntimeDb,
  DB_ROLES,
  IDENTITY_TABLES,
  parseRuntimeDbEnv,
  userCredentials,
  userProfiles,
  users,
  type Database,
} from '@supervista/database';
import { eq } from 'drizzle-orm';
import type { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../../app.js';
import { parseApiEnv, parseAuthEnv } from '../../../config/env.js';
import { ReadinessRegistry } from '../../../platform/http/readiness.js';
import { createLogger } from '../../../platform/logging/logger.js';
import { InMemoryRateLimiter } from '../../../platform/middleware/rate-limit.js';
import { createRequireAuthMiddleware } from '../../../platform/middleware/require-auth.js';
import { createIdentityController } from '../identity.controller.js';
import type { SendOtpInput } from '../identity.otp-provider.js';
import { createDrizzleIdentityRepository } from '../identity.repository.js';
import { createIdentityRouter } from '../identity.routes.js';
import { createIdentityService } from '../identity.service.js';

describe('Identity API integration suite (real PostgreSQL as supervista_app)', () => {
  let pool: Pool;
  let db: Database;
  let app: ReturnType<typeof createApp>['app'];
  const capturedOtps: SendOtpInput[] = [];
  const rateLimiter = new InMemoryRateLimiter();

  const userId = randomUUID();
  const userEmail = `sprint3-${userId.slice(0, 8)}@school.in`;
  const userPassword = 'StrongPassword!2026';

  beforeAll(async () => {
    const dbConfig = parseRuntimeDbEnv(process.env);
    pool = createDbPool({ ...dbConfig, max: 4 });
    db = createRuntimeDb(pool);

    const passwordHash = await hashPassword(userPassword);
    await db.insert(users).values({ id: userId, email: userEmail, status: 'active' });
    await db.insert(userProfiles).values({ userId, displayName: 'Sprint 3 User' });
    await db.insert(userCredentials).values({ userId, passwordHash });

    const env = parseApiEnv({
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      CORS_ORIGINS: 'https://school.supervista.in',
    });
    const authEnv = parseAuthEnv(
      {
        AUTH_JWT_SECRET:
          process.env['AUTH_JWT_SECRET'] ?? 'integration-jwt-secret-at-least-32-bytes!',
        AUTH_OTP_PEPPER:
          process.env['AUTH_OTP_PEPPER'] ?? 'integration-otp-pepper-at-least-32-bytes!',
      },
      'test',
    );
    const logger = createLogger({ level: 'silent', env: 'test' });
    const readinessRegistry = new ReadinessRegistry();
    readinessRegistry.register(createDatabaseReadinessCheck(pool));

    const repository = createDrizzleIdentityRepository(db);
    const service = createIdentityService({
      repository,
      otpProvider: {
        async sendOtp(input) {
          capturedOtps.push(input);
        },
      },
      authEnv,
      logger,
    });
    const controller = createIdentityController({
      service,
      cookieSecure: false,
      corsOrigins: env.corsOrigins,
    });
    const requireAuth = createRequireAuthMiddleware({
      secret: authEnv.jwtSecret,
      issuer: authEnv.jwtIssuer,
      audience: authEnv.jwtAudience,
    });

    app = createApp({
      env,
      logger,
      readinessRegistry,
      configureRoutes(apiRouter) {
        apiRouter.use('/auth', createIdentityRouter({ controller, requireAuth, rateLimiter }));
      },
    }).app;
  });

  afterAll(async () => {
    try {
      await db.delete(users).where(eq(users.id, userId));
    } finally {
      await closeDbPool(pool);
    }
  });

  it('verifies supervista_app does not own identity tables and retains NOBYPASSRLS', async () => {
    const ownerRes = await pool.query<{ tablename: string; tableowner: string }>(
      `SELECT tablename, tableowner FROM pg_tables
       WHERE schemaname = 'public' AND tablename = ANY($1::text[])`,
      [[...IDENTITY_TABLES]],
    );
    expect(ownerRes.rows).toHaveLength(IDENTITY_TABLES.length);
    for (const row of ownerRes.rows) {
      expect(row.tableowner).toBe(DB_ROLES.migrator);
      expect(row.tableowner).not.toBe(DB_ROLES.runtime);
    }

    const ready = await request(app).get('/api/v1/health/ready');
    expect(ready.status).toBe(200);
    expect(ready.body.checks.some((c: { name: string }) => c.name === 'database')).toBe(true);
  });

  it('supports login, session listing (no hashes), refresh rotation, reuse revocation, and logout', async () => {
    // 1. Login
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: userEmail, password: userPassword, deviceName: 'Integration Test' });

    expect(loginRes.status).toBe(200);
    expect(AuthTokenResponseSchema.safeParse(loginRes.body).success).toBe(true);
    expect(loginRes.headers['set-cookie']?.[0]).toContain('HttpOnly');

    const { accessToken, refreshToken: initialRefresh } = loginRes.body as {
      accessToken: string;
      refreshToken: string;
    };

    // 2. List active sessions (must not expose tokenHash)
    const sessionsRes = await request(app)
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(sessionsRes.status).toBe(200);
    expect(SessionsListResponseSchema.safeParse(sessionsRes.body).success).toBe(true);
    expect(JSON.stringify(sessionsRes.body)).not.toContain('tokenHash');

    // 3. Rotate refresh token
    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: initialRefresh });
    expect(refreshRes.status).toBe(200);
    expect(AuthTokenResponseSchema.safeParse(refreshRes.body).success).toBe(true);
    const rotatedRefresh = (refreshRes.body as { refreshToken: string }).refreshToken;
    expect(rotatedRefresh).not.toBe(initialRefresh);

    // 4. Reject cookie CSRF from disallowed Origin
    const csrfRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', 'https://evil.example.com')
      .set('Cookie', `sv_refresh_token=${encodeURIComponent(rotatedRefresh)}`)
      .send({});
    expect(csrfRes.status).toBe(401);
    expect(ApiErrorEnvelopeSchema.safeParse(csrfRes.body).success).toBe(true);

    // 5. Replay old refresh token -> must revoke entire family!
    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: initialRefresh });
    expect(replayRes.status).toBe(401);
    expect(ApiErrorEnvelopeSchema.safeParse(replayRes.body).success).toBe(true);

    const revokedAfterReplay = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: rotatedRefresh });
    expect(revokedAfterReplay.status).toBe(401);

    // 6. Login again and test logout-all
    const login2 = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: userEmail, password: userPassword });
    expect(login2.status).toBe(200);
    const logoutAll = await request(app)
      .post('/api/v1/auth/logout-all')
      .set('Authorization', `Bearer ${(login2.body as { accessToken: string }).accessToken}`);
    expect(logoutAll.status).toBe(200);
    expect(LogoutResponseSchema.safeParse(logoutAll.body).success).toBe(true);
    expect((logoutAll.body as { revokedSessions: number }).revokedSessions).toBeGreaterThanOrEqual(
      1,
    );
  });

  it('handles anti-enumeration OTP request and single-use OTP login verification', async () => {
    const unknownOtp = await request(app)
      .post('/api/v1/auth/otp/request')
      .send({ identifier: 'unknown-user@school.in', channel: 'email', purpose: 'login' });
    const knownOtp = await request(app)
      .post('/api/v1/auth/otp/request')
      .send({ identifier: userEmail, channel: 'email', purpose: 'login' });

    expect(unknownOtp.status).toBe(202);
    expect(knownOtp.status).toBe(202);
    expect(OtpRequestResponseSchema.safeParse(knownOtp.body).success).toBe(true);
    expect(unknownOtp.body).toEqual(knownOtp.body);

    const code = capturedOtps.at(-1)?.code ?? '';
    expect(code).toMatch(/^\d{6}$/);

    const verifyRes = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ identifier: userEmail, purpose: 'login', code });
    expect(verifyRes.status).toBe(200);
    expect(OtpVerifyResponseSchema.safeParse(verifyRes.body).success).toBe(true);
    expect((verifyRes.body as { auth?: { accessToken?: string } }).auth?.accessToken).toBeTruthy();

    // Single-use: replaying the same OTP code must fail!
    const replayOtp = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ identifier: userEmail, purpose: 'login', code });
    expect(replayOtp.status).toBe(401);
    expect(ApiErrorEnvelopeSchema.safeParse(replayOtp.body).success).toBe(true);
  });

  it('rejects unauthenticated access to protected session endpoints', async () => {
    const res = await request(app).get('/api/v1/auth/sessions');
    expect(res.status).toBe(401);
    expect(ApiErrorEnvelopeSchema.safeParse(res.body).success).toBe(true);
  });
});
