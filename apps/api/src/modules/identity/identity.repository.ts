import type { OtpChannel, OtpPurpose } from '@supervista/contracts';
import {
  otpChallenges,
  refreshSessions,
  userCredentials,
  userProfiles,
  users,
  type Database,
} from '@supervista/database';
import { and, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import type {
  IdentityUserRecord,
  OtpChallengeRecord,
  RefreshSessionRecord,
  RequestMeta,
} from './identity.types.js';

export interface IdentityRepository {
  findUserByIdentifier(identifier: string): Promise<IdentityUserRecord | null>;
  findUserById(userId: string): Promise<IdentityUserRecord | null>;
  recordFailedLogin(
    userId: string,
    maxFailedLogins: number,
    lockoutUntil: Date,
  ): Promise<{ failedLoginCount: number; lockedUntil: Date | null }>;
  resetFailedLogins(userId: string): Promise<void>;
  createRefreshSession(input: {
    userId: string;
    tokenFamilyId: string;
    tokenHash: string;
    expiresAt: Date;
    meta: RequestMeta;
  }): Promise<RefreshSessionRecord>;
  findRefreshSessionByHash(tokenHash: string): Promise<RefreshSessionRecord | null>;
  rotateRefreshSession(input: {
    oldSessionId: string;
    userId: string;
    tokenFamilyId: string;
    newTokenHash: string;
    expiresAt: Date;
    meta: RequestMeta;
  }): Promise<RefreshSessionRecord | null>;
  revokeSessionByHash(tokenHash: string, reason: string): Promise<number>;
  revokeSessionFamily(tokenFamilyId: string, reason: string): Promise<number>;
  revokeAllUserSessions(userId: string, reason: string): Promise<number>;
  listActiveUserSessions(userId: string, now: Date): Promise<RefreshSessionRecord[]>;
  createOtpChallenge(input: {
    userId: string | null;
    identifier: string;
    channel: OtpChannel;
    purpose: OtpPurpose;
    codeHash: string;
    maxAttempts: number;
    expiresAt: Date;
    ipAddress: string | null;
  }): Promise<OtpChallengeRecord>;
  findLatestActiveOtpChallenge(
    identifier: string,
    purpose: OtpPurpose,
    now: Date,
  ): Promise<OtpChallengeRecord | null>;
  incrementOtpAttempts(challengeId: string): Promise<number>;
  consumeOtpChallenge(challengeId: string): Promise<boolean>;
  markIdentifierVerified(userId: string, channel: OtpChannel): Promise<void>;
}

function mapUserRow(row: {
  id: string;
  email: string | null;
  phone: string | null;
  status: IdentityUserRecord['status'];
  emailVerifiedAt: Date | null;
  phoneVerifiedAt: Date | null;
  failedLoginCount: number;
  lockedUntil: Date | null;
  displayName: string | null;
  preferredLocale: string | null;
  passwordHash: string | null;
}): IdentityUserRecord {
  return {
    id: row.id,
    email: row.email,
    phone: row.phone,
    status: row.status,
    emailVerifiedAt: row.emailVerifiedAt,
    phoneVerifiedAt: row.phoneVerifiedAt,
    failedLoginCount: row.failedLoginCount,
    lockedUntil: row.lockedUntil,
    displayName: row.displayName,
    preferredLocale: row.preferredLocale ?? 'en',
    passwordHash: row.passwordHash,
  };
}

export function createDrizzleIdentityRepository(db: Database): IdentityRepository {
  async function selectUserWithDetails(whereClause: ReturnType<typeof eq>) {
    const rows = await db
      .select({
        id: users.id,
        email: users.email,
        phone: users.phone,
        status: users.status,
        emailVerifiedAt: users.emailVerifiedAt,
        phoneVerifiedAt: users.phoneVerifiedAt,
        failedLoginCount: users.failedLoginCount,
        lockedUntil: users.lockedUntil,
        displayName: userProfiles.displayName,
        preferredLocale: userProfiles.preferredLocale,
        passwordHash: userCredentials.passwordHash,
      })
      .from(users)
      .leftJoin(userProfiles, eq(userProfiles.userId, users.id))
      .leftJoin(userCredentials, eq(userCredentials.userId, users.id))
      .where(whereClause)
      .limit(1);

    const row = rows[0];
    return row !== undefined ? mapUserRow(row) : null;
  }

  return {
    async findUserByIdentifier(identifier: string): Promise<IdentityUserRecord | null> {
      if (identifier.includes('@')) {
        const rows = await db
          .select({
            id: users.id,
            email: users.email,
            phone: users.phone,
            status: users.status,
            emailVerifiedAt: users.emailVerifiedAt,
            phoneVerifiedAt: users.phoneVerifiedAt,
            failedLoginCount: users.failedLoginCount,
            lockedUntil: users.lockedUntil,
            displayName: userProfiles.displayName,
            preferredLocale: userProfiles.preferredLocale,
            passwordHash: userCredentials.passwordHash,
          })
          .from(users)
          .leftJoin(userProfiles, eq(userProfiles.userId, users.id))
          .leftJoin(userCredentials, eq(userCredentials.userId, users.id))
          .where(sql`lower(${users.email}) = ${identifier.toLowerCase()}`)
          .limit(1);

        const row = rows[0];
        return row !== undefined ? mapUserRow(row) : null;
      }

      return selectUserWithDetails(eq(users.phone, identifier));
    },

    async findUserById(userId: string): Promise<IdentityUserRecord | null> {
      return selectUserWithDetails(eq(users.id, userId));
    },

    async recordFailedLogin(userId, maxFailedLogins, lockoutUntil) {
      const updated = await db
        .update(users)
        .set({
          failedLoginCount: sql`${users.failedLoginCount} + 1`,
          lockedUntil: sql`CASE WHEN ${users.failedLoginCount} + 1 >= ${maxFailedLogins} THEN ${lockoutUntil.toISOString()}::timestamptz ELSE ${users.lockedUntil} END`,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId))
        .returning({
          failedLoginCount: users.failedLoginCount,
          lockedUntil: users.lockedUntil,
        });

      const row = updated[0];
      return {
        failedLoginCount: row?.failedLoginCount ?? 0,
        lockedUntil: row?.lockedUntil ?? null,
      };
    },

    async resetFailedLogins(userId) {
      await db
        .update(users)
        .set({ failedLoginCount: 0, lockedUntil: null, updatedAt: new Date() })
        .where(eq(users.id, userId));
    },

    async createRefreshSession(input) {
      const rows = await db
        .insert(refreshSessions)
        .values({
          userId: input.userId,
          tokenFamilyId: input.tokenFamilyId,
          tokenHash: input.tokenHash,
          deviceName: input.meta.deviceName,
          userAgent: input.meta.userAgent,
          ipAddress: input.meta.ipAddress,
          expiresAt: input.expiresAt,
        })
        .returning();

      const row = rows[0];
      if (row === undefined) {
        throw new Error('Failed to create refresh session.');
      }
      return row;
    },

    async findRefreshSessionByHash(tokenHash) {
      const rows = await db
        .select()
        .from(refreshSessions)
        .where(eq(refreshSessions.tokenHash, tokenHash))
        .limit(1);
      return rows[0] ?? null;
    },

    async rotateRefreshSession(input) {
      return db.transaction(async (tx) => {
        const now = new Date();
        // Atomic single-use claim: only succeeds if session is still active.
        const claimed = await tx
          .update(refreshSessions)
          .set({ revokedAt: now, revokedReason: 'rotated', lastUsedAt: now })
          .where(
            and(
              eq(refreshSessions.id, input.oldSessionId),
              isNull(refreshSessions.revokedAt),
              gt(refreshSessions.expiresAt, now),
            ),
          )
          .returning({
            id: refreshSessions.id,
            activeOrganizationId: refreshSessions.activeOrganizationId,
            activeSchoolId: refreshSessions.activeSchoolId,
            activeBranchId: refreshSessions.activeBranchId,
          });

        const claimedRow = claimed[0];
        if (claimedRow === undefined) {
          return null;
        }

        const inserted = await tx
          .insert(refreshSessions)
          .values({
            userId: input.userId,
            tokenFamilyId: input.tokenFamilyId,
            tokenHash: input.newTokenHash,
            deviceName: input.meta.deviceName,
            userAgent: input.meta.userAgent,
            ipAddress: input.meta.ipAddress,
            expiresAt: input.expiresAt,
            lastUsedAt: now,
            activeOrganizationId: claimedRow.activeOrganizationId,
            activeSchoolId: claimedRow.activeSchoolId,
            activeBranchId: claimedRow.activeBranchId,
          })
          .returning();

        const newSession = inserted[0];
        if (newSession === undefined) {
          throw new Error('Failed to insert rotated refresh session.');
        }

        await tx
          .update(refreshSessions)
          .set({ replacedBySessionId: newSession.id })
          .where(eq(refreshSessions.id, input.oldSessionId));

        return newSession;
      });
    },

    async revokeSessionByHash(tokenHash, reason) {
      const revoked = await db
        .update(refreshSessions)
        .set({ revokedAt: new Date(), revokedReason: reason })
        .where(and(eq(refreshSessions.tokenHash, tokenHash), isNull(refreshSessions.revokedAt)))
        .returning({ id: refreshSessions.id });
      return revoked.length;
    },

    async revokeSessionFamily(tokenFamilyId, reason) {
      const revoked = await db
        .update(refreshSessions)
        .set({ revokedAt: new Date(), revokedReason: reason })
        .where(
          and(eq(refreshSessions.tokenFamilyId, tokenFamilyId), isNull(refreshSessions.revokedAt)),
        )
        .returning({ id: refreshSessions.id });
      return revoked.length;
    },

    async revokeAllUserSessions(userId, reason) {
      const revoked = await db
        .update(refreshSessions)
        .set({ revokedAt: new Date(), revokedReason: reason })
        .where(and(eq(refreshSessions.userId, userId), isNull(refreshSessions.revokedAt)))
        .returning({ id: refreshSessions.id });
      return revoked.length;
    },

    async listActiveUserSessions(userId, now) {
      return db
        .select()
        .from(refreshSessions)
        .where(
          and(
            eq(refreshSessions.userId, userId),
            isNull(refreshSessions.revokedAt),
            gt(refreshSessions.expiresAt, now),
          ),
        )
        .orderBy(desc(refreshSessions.createdAt));
    },

    async createOtpChallenge(input) {
      const rows = await db
        .insert(otpChallenges)
        .values({
          userId: input.userId,
          identifier: input.identifier,
          channel: input.channel,
          purpose: input.purpose,
          codeHash: input.codeHash,
          maxAttempts: input.maxAttempts,
          expiresAt: input.expiresAt,
          ipAddress: input.ipAddress,
        })
        .returning();

      const row = rows[0];
      if (row === undefined) {
        throw new Error('Failed to create OTP challenge.');
      }
      return row;
    },

    async findLatestActiveOtpChallenge(identifier, purpose, now) {
      const rows = await db
        .select()
        .from(otpChallenges)
        .where(
          and(
            eq(otpChallenges.identifier, identifier),
            eq(otpChallenges.purpose, purpose),
            isNull(otpChallenges.consumedAt),
            gt(otpChallenges.expiresAt, now),
          ),
        )
        .orderBy(desc(otpChallenges.createdAt))
        .limit(1);

      return rows[0] ?? null;
    },

    async incrementOtpAttempts(challengeId) {
      const updated = await db
        .update(otpChallenges)
        .set({ attempts: sql`${otpChallenges.attempts} + 1` })
        .where(eq(otpChallenges.id, challengeId))
        .returning({ attempts: otpChallenges.attempts });
      return updated[0]?.attempts ?? 0;
    },

    async consumeOtpChallenge(challengeId) {
      const claimed = await db
        .update(otpChallenges)
        .set({ consumedAt: new Date() })
        .where(and(eq(otpChallenges.id, challengeId), isNull(otpChallenges.consumedAt)))
        .returning({ id: otpChallenges.id });
      return claimed.length > 0;
    },

    async markIdentifierVerified(userId, channel) {
      const now = new Date();
      if (channel === 'email') {
        await db
          .update(users)
          .set({ emailVerifiedAt: now, updatedAt: now })
          .where(eq(users.id, userId));
        return;
      }
      await db
        .update(users)
        .set({ phoneVerifiedAt: now, updatedAt: now })
        .where(eq(users.id, userId));
    },
  };
}
