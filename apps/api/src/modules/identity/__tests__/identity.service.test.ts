import { hashPassword } from '@supervista/auth';
import { describe, expect, it, vi } from 'vitest';
import { parseAuthEnv } from '../../../config/env.js';
import { createLogger } from '../../../platform/logging/logger.js';
import type { OtpDeliveryProvider, SendOtpInput } from '../identity.otp-provider.js';
import type { IdentityRepository } from '../identity.repository.js';
import { createIdentityService } from '../identity.service.js';
import type {
  IdentityUserRecord,
  OtpChallengeRecord,
  RefreshSessionRecord,
} from '../identity.types.js';

const testAuthEnv = parseAuthEnv(
  {
    AUTH_JWT_SECRET: 'unit-test-jwt-secret-with-more-than-32-bytes!',
    AUTH_OTP_PEPPER: 'unit-test-otp-pepper-with-more-than-32-bytes!',
    AUTH_MAX_FAILED_LOGINS: '3',
    AUTH_LOCKOUT_MINUTES: '15',
    AUTH_OTP_MAX_ATTEMPTS: '2',
  },
  'test',
);

function createFakeRepo(seedUsers: IdentityUserRecord[] = []) {
  const users = new Map(seedUsers.map((u) => [u.id, { ...u }]));
  const sessions = new Map<string, RefreshSessionRecord>();
  const challenges: OtpChallengeRecord[] = [];
  let idSeq = 0;
  const nextId = () => `00000000-0000-4000-8000-${String(++idSeq).padStart(12, '0')}`;

  const repository: IdentityRepository = {
    async findUserByIdentifier(identifier) {
      for (const u of users.values()) {
        if (u.email?.toLowerCase() === identifier.toLowerCase() || u.phone === identifier) {
          return { ...u };
        }
      }
      return null;
    },
    async findUserById(userId) {
      const u = users.get(userId);
      return u !== undefined ? { ...u } : null;
    },
    async recordFailedLogin(userId, maxFailed, lockoutUntil) {
      const u = users.get(userId);
      if (u === undefined) return { failedLoginCount: 0, lockedUntil: null };
      u.failedLoginCount += 1;
      if (u.failedLoginCount >= maxFailed) {
        u.lockedUntil = lockoutUntil;
      }
      return { failedLoginCount: u.failedLoginCount, lockedUntil: u.lockedUntil };
    },
    async resetFailedLogins(userId) {
      const u = users.get(userId);
      if (u !== undefined) {
        u.failedLoginCount = 0;
        u.lockedUntil = null;
      }
    },
    async createRefreshSession(input) {
      const session: RefreshSessionRecord = {
        id: nextId(),
        userId: input.userId,
        tokenFamilyId: input.tokenFamilyId,
        tokenHash: input.tokenHash,
        deviceName: input.meta.deviceName,
        userAgent: input.meta.userAgent,
        ipAddress: input.meta.ipAddress,
        expiresAt: input.expiresAt,
        lastUsedAt: null,
        revokedAt: null,
        revokedReason: null,
        replacedBySessionId: null,
        createdAt: new Date(),
      };
      sessions.set(session.id, session);
      return session;
    },
    async findRefreshSessionByHash(tokenHash) {
      for (const s of sessions.values()) {
        if (s.tokenHash === tokenHash) return { ...s };
      }
      return null;
    },
    async rotateRefreshSession(input) {
      const old = sessions.get(input.oldSessionId);
      if (old === undefined || old.revokedAt !== null) return null;
      old.revokedAt = new Date();
      old.revokedReason = 'rotated';
      const nextSession = await repository.createRefreshSession({
        userId: input.userId,
        tokenFamilyId: input.tokenFamilyId,
        tokenHash: input.newTokenHash,
        expiresAt: input.expiresAt,
        meta: input.meta,
      });
      old.replacedBySessionId = nextSession.id;
      return nextSession;
    },
    async revokeSessionByHash(tokenHash, reason) {
      let count = 0;
      for (const s of sessions.values()) {
        if (s.tokenHash === tokenHash && s.revokedAt === null) {
          s.revokedAt = new Date();
          s.revokedReason = reason;
          count++;
        }
      }
      return count;
    },
    async revokeSessionFamily(familyId, reason) {
      let count = 0;
      for (const s of sessions.values()) {
        if (s.tokenFamilyId === familyId && s.revokedAt === null) {
          s.revokedAt = new Date();
          s.revokedReason = reason;
          count++;
        }
      }
      return count;
    },
    async revokeAllUserSessions(userId, reason) {
      let count = 0;
      for (const s of sessions.values()) {
        if (s.userId === userId && s.revokedAt === null) {
          s.revokedAt = new Date();
          s.revokedReason = reason;
          count++;
        }
      }
      return count;
    },
    async listActiveUserSessions(userId, now) {
      return [...sessions.values()].filter(
        (s) => s.userId === userId && s.revokedAt === null && s.expiresAt > now,
      );
    },
    async createOtpChallenge(input) {
      const row: OtpChallengeRecord = {
        id: nextId(),
        userId: input.userId,
        identifier: input.identifier,
        channel: input.channel,
        purpose: input.purpose,
        codeHash: input.codeHash,
        attempts: 0,
        maxAttempts: input.maxAttempts,
        expiresAt: input.expiresAt,
        consumedAt: null,
        ipAddress: input.ipAddress,
        createdAt: new Date(),
      };
      challenges.push(row);
      return row;
    },
    async findLatestActiveOtpChallenge(identifier, purpose, now) {
      const matching = challenges.filter(
        (c) =>
          c.identifier === identifier &&
          c.purpose === purpose &&
          c.consumedAt === null &&
          c.expiresAt > now,
      );
      return matching.at(-1) ?? null;
    },
    async incrementOtpAttempts(id) {
      const c = challenges.find((ch) => ch.id === id);
      if (c === undefined) return 0;
      c.attempts += 1;
      return c.attempts;
    },
    async consumeOtpChallenge(id) {
      const c = challenges.find((ch) => ch.id === id);
      if (c === undefined || c.consumedAt !== null) return false;
      c.consumedAt = new Date();
      return true;
    },
    async markIdentifierVerified(userId, channel) {
      const u = users.get(userId);
      if (u === undefined) return;
      if (channel === 'email') u.emailVerifiedAt = new Date();
      else u.phoneVerifiedAt = new Date();
    },
  };

  return { repository, sessions, users };
}

describe('IdentityService unit tests', () => {
  it('locks out an account after configured failed logins', async () => {
    const passwordHash = await hashPassword('CorrectPass!2026');
    const user: IdentityUserRecord = {
      id: '11111111-1111-4111-8111-111111111111',
      email: 'teacher@school.in',
      phone: null,
      status: 'active',
      emailVerifiedAt: null,
      phoneVerifiedAt: null,
      failedLoginCount: 0,
      lockedUntil: null,
      displayName: 'Teacher',
      preferredLocale: 'en',
      passwordHash,
    };

    const { repository, users } = createFakeRepo([user]);
    const service = createIdentityService({
      repository,
      otpProvider: { sendOtp: vi.fn(async () => {}) },
      authEnv: testAuthEnv,
      logger: createLogger({ level: 'silent', env: 'test' }),
    });

    const meta = { deviceName: 'Laptop', userAgent: 'vitest', ipAddress: '127.0.0.1' };
    for (let i = 0; i < 3; i++) {
      await expect(
        service.login({ identifier: 'teacher@school.in', password: 'WrongPassword', meta }),
      ).rejects.toThrow(/Invalid identifier or password/);
    }

    expect(users.get(user.id)?.lockedUntil).not.toBeNull();
    // Even the right password must fail while locked out.
    await expect(
      service.login({ identifier: 'teacher@school.in', password: 'CorrectPass!2026', meta }),
    ).rejects.toThrow(/Invalid identifier or password/);
  });

  it('revokes the entire token family on refresh token reuse', async () => {
    const passwordHash = await hashPassword('CorrectPass!2026');
    const user: IdentityUserRecord = {
      id: '22222222-2222-4222-8222-222222222222',
      email: 'admin@school.in',
      phone: null,
      status: 'active',
      emailVerifiedAt: null,
      phoneVerifiedAt: null,
      failedLoginCount: 0,
      lockedUntil: null,
      displayName: 'Admin',
      preferredLocale: 'en',
      passwordHash,
    };

    const { repository, sessions } = createFakeRepo([user]);
    const service = createIdentityService({
      repository,
      otpProvider: { sendOtp: vi.fn(async () => {}) },
      authEnv: testAuthEnv,
      logger: createLogger({ level: 'silent', env: 'test' }),
    });

    const meta = { deviceName: 'Web', userAgent: 'vitest', ipAddress: '127.0.0.1' };
    const login = await service.login({
      identifier: 'admin@school.in',
      password: 'CorrectPass!2026',
      meta,
    });
    const rotated = await service.refresh({ rawRefreshToken: login.rawRefreshToken, meta });

    // Replaying the old token must fail AND revoke the rotated session too.
    await expect(service.refresh({ rawRefreshToken: login.rawRefreshToken, meta })).rejects.toThrow(
      /revoked/,
    );

    const active = [...sessions.values()].filter((s) => s.revokedAt === null);
    expect(active).toHaveLength(0);

    await expect(
      service.refresh({ rawRefreshToken: rotated.rawRefreshToken, meta }),
    ).rejects.toThrow(/revoked/);
  });

  it('returns identical generic OTP request response for unknown accounts and caps verify attempts', async () => {
    const sent: SendOtpInput[] = [];
    const otpProvider: OtpDeliveryProvider = {
      async sendOtp(input) {
        sent.push(input);
      },
    };
    const user: IdentityUserRecord = {
      id: '33333333-3333-4333-8333-333333333333',
      email: 'parent@school.in',
      phone: null,
      status: 'active',
      emailVerifiedAt: null,
      phoneVerifiedAt: null,
      failedLoginCount: 0,
      lockedUntil: null,
      displayName: 'Parent',
      preferredLocale: 'en',
      passwordHash: null,
    };

    const { repository } = createFakeRepo([user]);
    const service = createIdentityService({
      repository,
      otpProvider,
      authEnv: testAuthEnv,
      logger: createLogger({ level: 'silent', env: 'test' }),
    });

    const unknownRes = await service.requestOtp(
      { identifier: 'nobody@school.in', channel: 'email', purpose: 'login' },
      '127.0.0.1',
    );
    const knownRes = await service.requestOtp(
      { identifier: 'parent@school.in', channel: 'email', purpose: 'login' },
      '127.0.0.1',
    );

    expect(unknownRes).toEqual(knownRes);
    expect(sent).toHaveLength(1);
    const code = sent[0]?.code ?? '';

    const meta = { deviceName: 'Phone', userAgent: 'vitest', ipAddress: '127.0.0.1' };
    // Exhaust max attempts (2) with wrong codes
    await expect(
      service.verifyOtp({ identifier: 'parent@school.in', purpose: 'login', code: '000000' }, meta),
    ).rejects.toThrow(/invalid or has expired/);
    await expect(
      service.verifyOtp({ identifier: 'parent@school.in', purpose: 'login', code: '000001' }, meta),
    ).rejects.toThrow(/invalid or has expired/);
    // Even the real code must now fail because attempts are exhausted.
    await expect(
      service.verifyOtp({ identifier: 'parent@school.in', purpose: 'login', code }, meta),
    ).rejects.toThrow(/invalid or has expired/);
  });
});
