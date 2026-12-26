import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * Global identity-plane tables (LLD v1.0 Sections 5.1 & 7).
 * Intentionally NOT organization_id-scoped because a single user identity can
 * hold memberships across multiple schools/organizations (added in Sprint 4).
 * Platform administrator identities (`platform_users`) live in separate tables (Sprint 5).
 */

export const userStatusEnum = pgEnum('user_status', ['active', 'invited', 'locked', 'disabled']);
export const otpChannelEnum = pgEnum('otp_channel', ['email', 'sms']);
export const otpPurposeEnum = pgEnum('otp_purpose', [
  'login',
  'verify_email',
  'verify_phone',
  'reset_password',
]);

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email'),
    phone: text('phone'),
    status: userStatusEnum('status').default('active').notNull(),
    emailVerifiedAt: timestamp('email_verified_at', { withTimezone: true }),
    phoneVerifiedAt: timestamp('phone_verified_at', { withTimezone: true }),
    failedLoginCount: integer('failed_login_count').default(0).notNull(),
    lockedUntil: timestamp('locked_until', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check(
      'users_email_or_phone_required',
      sql`${table.email} IS NOT NULL OR ${table.phone} IS NOT NULL`,
    ),
    uniqueIndex('users_email_lower_uidx')
      .on(sql`lower(${table.email})`)
      .where(sql`${table.email} IS NOT NULL`),
    uniqueIndex('users_phone_uidx')
      .on(table.phone)
      .where(sql`${table.phone} IS NOT NULL`),
  ],
);

export const userProfiles = pgTable('user_profiles', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  displayName: text('display_name').notNull(),
  preferredLocale: text('preferred_locale').default('en').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const userCredentials = pgTable('user_credentials', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  passwordHash: text('password_hash').notNull(),
  hashAlgorithm: text('hash_algorithm').default('argon2id').notNull(),
  passwordUpdatedAt: timestamp('password_updated_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
  mustChangePassword: boolean('must_change_password').default(false).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const refreshSessions = pgTable(
  'refresh_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenFamilyId: uuid('token_family_id').notNull(),
    tokenHash: text('token_hash').notNull(),
    deviceName: text('device_name'),
    userAgent: text('user_agent'),
    ipAddress: text('ip_address'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    revokedReason: text('revoked_reason'),
    replacedBySessionId: uuid('replaced_by_session_id'),
    activeOrganizationId: uuid('active_organization_id'),
    activeSchoolId: uuid('active_school_id'),
    activeBranchId: uuid('active_branch_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('refresh_sessions_token_hash_uidx').on(table.tokenHash),
    index('refresh_sessions_user_expires_idx').on(table.userId, table.expiresAt),
    index('refresh_sessions_family_id_idx').on(table.tokenFamilyId),
  ],
);

export const otpChallenges = pgTable(
  'otp_challenges',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    identifier: text('identifier').notNull(),
    channel: otpChannelEnum('channel').notNull(),
    purpose: otpPurposeEnum('purpose').notNull(),
    codeHash: text('code_hash').notNull(),
    attempts: integer('attempts').default(0).notNull(),
    maxAttempts: integer('max_attempts').default(5).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    ipAddress: text('ip_address'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('otp_challenges_identifier_purpose_created_idx').on(
      table.identifier,
      table.purpose,
      table.createdAt,
    ),
  ],
);
