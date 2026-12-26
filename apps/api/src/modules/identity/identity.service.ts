import { randomUUID } from 'node:crypto';
import {
  generateOpaqueToken,
  generateOtpCode,
  hashOpaqueToken,
  hashOtpCode,
  signAccessToken,
  verifyDummyPassword,
  verifyOtpCode,
  verifyPassword,
} from '@supervista/auth';
import type {
  AuthTokenResponse,
  AuthUserSummary,
  LogoutResponse,
  OtpRequest,
  OtpRequestResponse,
  OtpVerifyRequest,
  OtpVerifyResponse,
  SessionsListResponse,
} from '@supervista/contracts';
import { normalizeIdentifier } from '@supervista/contracts';
import type { Logger } from 'pino';
import type { AuthEnv } from '../../config/env.js';
import { AppError } from '../../platform/errors/app-error.js';
import type { OtpDeliveryProvider } from './identity.otp-provider.js';
import type { IdentityRepository } from './identity.repository.js';
import type { IdentityUserRecord, RequestMeta } from './identity.types.js';

export type IssuedAuthSession = {
  response: AuthTokenResponse;
  rawRefreshToken: string;
  refreshMaxAgeSeconds: number;
};

export type IdentityService = {
  login(input: {
    identifier: string;
    password: string;
    meta: RequestMeta;
  }): Promise<IssuedAuthSession>;
  refresh(input: { rawRefreshToken: string; meta: RequestMeta }): Promise<IssuedAuthSession>;
  logout(rawRefreshToken: string | undefined): Promise<LogoutResponse>;
  logoutAll(userId: string): Promise<LogoutResponse>;
  listSessions(userId: string, currentSessionId: string): Promise<SessionsListResponse>;
  requestOtp(input: OtpRequest, ipAddress: string | null): Promise<OtpRequestResponse>;
  verifyOtp(
    input: OtpVerifyRequest,
    meta: RequestMeta,
  ): Promise<{ response: OtpVerifyResponse; issued?: IssuedAuthSession }>;
};

const GENERIC_OTP_ACCEPTED_MESSAGE =
  'If the account is eligible, a verification code has been sent.';

function toUserSummary(user: IdentityUserRecord): AuthUserSummary {
  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    displayName: user.displayName,
    preferredLocale: user.preferredLocale,
    status: user.status,
  };
}

function isLocked(user: IdentityUserRecord, now: Date): boolean {
  return user.lockedUntil !== null && user.lockedUntil.getTime() > now.getTime();
}

export function createIdentityService(options: {
  repository: IdentityRepository;
  otpProvider: OtpDeliveryProvider;
  authEnv: AuthEnv;
  logger: Logger;
}): IdentityService {
  const { repository, otpProvider, authEnv, logger } = options;
  const refreshMaxAgeSeconds = authEnv.refreshTokenTtlDays * 24 * 60 * 60;

  async function issueSession(
    user: IdentityUserRecord,
    meta: RequestMeta,
    tokenFamilyId: string = randomUUID(),
    existingSession?: {
      id: string;
      tokenFamilyId: string;
    },
  ): Promise<IssuedAuthSession> {
    const rawRefreshToken = generateOpaqueToken();
    const tokenHash = hashOpaqueToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + refreshMaxAgeSeconds * 1000);

    const session =
      existingSession !== undefined
        ? await repository.rotateRefreshSession({
            oldSessionId: existingSession.id,
            userId: user.id,
            tokenFamilyId: existingSession.tokenFamilyId,
            newTokenHash: tokenHash,
            expiresAt,
            meta,
          })
        : await repository.createRefreshSession({
            userId: user.id,
            tokenFamilyId,
            tokenHash,
            expiresAt,
            meta,
          });

    if (session === null) {
      // Concurrent replay detected during atomic claim: revoke entire family.
      await repository.revokeSessionFamily(tokenFamilyId, 'reuse_detected');
      logger.warn({ userId: user.id, tokenFamilyId }, 'auth_refresh_token_reuse_detected');
      throw new AppError({
        statusCode: 401,
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Refresh token is invalid or has been revoked.',
      });
    }

    const { token: accessToken, expiresInSeconds } = await signAccessToken(
      { userId: user.id, sessionId: session.id },
      {
        secret: authEnv.jwtSecret,
        issuer: authEnv.jwtIssuer,
        audience: authEnv.jwtAudience,
        ttlSeconds: authEnv.accessTokenTtlSeconds,
      },
    );

    return {
      rawRefreshToken,
      refreshMaxAgeSeconds,
      response: {
        accessToken,
        tokenType: 'Bearer',
        expiresInSeconds,
        user: toUserSummary(user),
      },
    };
  }

  return {
    async login(input) {
      const identifier = normalizeIdentifier(input.identifier);
      const now = new Date();
      const user = await repository.findUserByIdentifier(identifier);

      if (user === null || user.passwordHash === null) {
        await verifyDummyPassword(input.password);
        throw new AppError({
          statusCode: 401,
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid identifier or password.',
        });
      }

      if (user.status === 'disabled' || user.status === 'locked' || isLocked(user, now)) {
        await verifyDummyPassword(input.password);
        throw new AppError({
          statusCode: 401,
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid identifier or password.',
        });
      }

      const valid = await verifyPassword(user.passwordHash, input.password);
      if (!valid) {
        const lockoutUntil = new Date(now.getTime() + authEnv.lockoutMinutes * 60_000);
        const result = await repository.recordFailedLogin(
          user.id,
          authEnv.maxFailedLogins,
          lockoutUntil,
        );
        if (result.lockedUntil !== null && result.lockedUntil.getTime() > now.getTime()) {
          logger.warn({ userId: user.id }, 'auth_account_temporarily_locked');
        }
        throw new AppError({
          statusCode: 401,
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid identifier or password.',
        });
      }

      if (user.failedLoginCount > 0 || user.lockedUntil !== null) {
        await repository.resetFailedLogins(user.id);
      }

      const issued = await issueSession(user, input.meta);
      logger.info({ userId: user.id }, 'auth_login_succeeded');
      return issued;
    },

    async refresh(input) {
      if (input.rawRefreshToken.length === 0) {
        throw new AppError({
          statusCode: 401,
          code: 'INVALID_REFRESH_TOKEN',
          message: 'Refresh token is required.',
        });
      }

      const tokenHash = hashOpaqueToken(input.rawRefreshToken);
      const session = await repository.findRefreshSessionByHash(tokenHash);

      if (session === null) {
        throw new AppError({
          statusCode: 401,
          code: 'INVALID_REFRESH_TOKEN',
          message: 'Refresh token is invalid or has been revoked.',
        });
      }

      if (session.revokedAt !== null) {
        // Reuse of a previously rotated/revoked token indicates potential theft:
        // revoke the entire token family immediately.
        await repository.revokeSessionFamily(session.tokenFamilyId, 'reuse_detected');
        logger.warn(
          { userId: session.userId, tokenFamilyId: session.tokenFamilyId },
          'auth_refresh_token_reuse_detected',
        );
        throw new AppError({
          statusCode: 401,
          code: 'INVALID_REFRESH_TOKEN',
          message: 'Refresh token is invalid or has been revoked.',
        });
      }

      const now = new Date();
      if (session.expiresAt.getTime() <= now.getTime()) {
        throw new AppError({
          statusCode: 401,
          code: 'INVALID_REFRESH_TOKEN',
          message: 'Refresh token has expired.',
        });
      }

      const user = await repository.findUserById(session.userId);
      if (
        user === null ||
        user.status === 'disabled' ||
        user.status === 'locked' ||
        isLocked(user, now)
      ) {
        await repository.revokeSessionFamily(session.tokenFamilyId, 'user_unavailable');
        throw new AppError({
          statusCode: 401,
          code: 'INVALID_REFRESH_TOKEN',
          message: 'Refresh token is invalid or has been revoked.',
        });
      }

      return issueSession(user, input.meta, session.tokenFamilyId, {
        id: session.id,
        tokenFamilyId: session.tokenFamilyId,
      });
    },

    async logout(rawRefreshToken) {
      if (rawRefreshToken === undefined || rawRefreshToken.length === 0) {
        return { loggedOut: true, revokedSessions: 0 };
      }

      const tokenHash = hashOpaqueToken(rawRefreshToken);
      const revokedSessions = await repository.revokeSessionByHash(tokenHash, 'logout');
      return { loggedOut: true, revokedSessions };
    },

    async logoutAll(userId) {
      const revokedSessions = await repository.revokeAllUserSessions(userId, 'logout_all');
      logger.info({ userId, revokedSessions }, 'auth_logout_all_completed');
      return { loggedOut: true, revokedSessions };
    },

    async listSessions(userId, currentSessionId) {
      const rows = await repository.listActiveUserSessions(userId, new Date());
      return {
        sessions: rows.map((row) => ({
          id: row.id,
          deviceName: row.deviceName,
          userAgent: row.userAgent,
          ipAddress: row.ipAddress,
          createdAt: row.createdAt.toISOString(),
          lastUsedAt: row.lastUsedAt !== null ? row.lastUsedAt.toISOString() : null,
          expiresAt: row.expiresAt.toISOString(),
          current: row.id === currentSessionId,
        })),
      };
    },

    async requestOtp(input, ipAddress) {
      const identifier = normalizeIdentifier(input.identifier);
      const user = await repository.findUserByIdentifier(identifier);

      // Anti-enumeration: only create & deliver challenge if account is eligible,
      // but always return the exact same generic 202 response.
      if (user !== null && user.status !== 'disabled') {
        const code = generateOtpCode();
        const codeHash = hashOtpCode({
          code,
          identifier,
          purpose: input.purpose,
          pepper: authEnv.otpPepper,
        });
        const expiresAt = new Date(Date.now() + authEnv.otpTtlSeconds * 1000);

        await repository.createOtpChallenge({
          userId: user.id,
          identifier,
          channel: input.channel,
          purpose: input.purpose,
          codeHash,
          maxAttempts: authEnv.otpMaxAttempts,
          expiresAt,
          ipAddress,
        });

        await otpProvider.sendOtp({
          identifier,
          channel: input.channel,
          purpose: input.purpose,
          code,
          expiresInSeconds: authEnv.otpTtlSeconds,
        });
      }

      return {
        message: GENERIC_OTP_ACCEPTED_MESSAGE,
        expiresInSeconds: authEnv.otpTtlSeconds,
      };
    },

    async verifyOtp(input, meta) {
      const identifier = normalizeIdentifier(input.identifier);
      const now = new Date();
      const challenge = await repository.findLatestActiveOtpChallenge(
        identifier,
        input.purpose,
        now,
      );

      if (challenge === null || challenge.attempts >= challenge.maxAttempts) {
        throw new AppError({
          statusCode: 401,
          code: 'OTP_INVALID_OR_EXPIRED',
          message: 'Verification code is invalid or has expired.',
        });
      }

      const valid = verifyOtpCode({
        expectedHashHex: challenge.codeHash,
        candidateCode: input.code,
        identifier,
        purpose: input.purpose,
        pepper: authEnv.otpPepper,
      });

      if (!valid) {
        await repository.incrementOtpAttempts(challenge.id);
        throw new AppError({
          statusCode: 401,
          code: 'OTP_INVALID_OR_EXPIRED',
          message: 'Verification code is invalid or has expired.',
        });
      }

      const consumed = await repository.consumeOtpChallenge(challenge.id);
      if (!consumed) {
        throw new AppError({
          statusCode: 401,
          code: 'OTP_INVALID_OR_EXPIRED',
          message: 'Verification code is invalid or has expired.',
        });
      }

      if (challenge.userId !== null) {
        if (input.purpose === 'verify_email' || input.purpose === 'verify_phone') {
          await repository.markIdentifierVerified(challenge.userId, challenge.channel);
        }

        if (input.purpose === 'login') {
          const user = await repository.findUserById(challenge.userId);
          if (
            user === null ||
            user.status === 'disabled' ||
            user.status === 'locked' ||
            isLocked(user, now)
          ) {
            throw new AppError({
              statusCode: 401,
              code: 'OTP_INVALID_OR_EXPIRED',
              message: 'Verification code is invalid or has expired.',
            });
          }

          const issued = await issueSession(user, meta);
          return {
            issued,
            response: {
              verified: true,
              purpose: input.purpose,
              auth: issued.response,
            },
          };
        }
      }

      return {
        response: {
          verified: true,
          purpose: input.purpose,
        },
      };
    },
  };
}
