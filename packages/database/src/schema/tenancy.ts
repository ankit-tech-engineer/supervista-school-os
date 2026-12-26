import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './identity.js';

export const tenantStatusEnum = pgEnum('tenant_status', ['active', 'suspended', 'archived']);
export const tenantScopeTypeEnum = pgEnum('tenant_scope_type', [
  'organization',
  'school',
  'branch',
]);
export const membershipStatusEnum = pgEnum('membership_status', [
  'active',
  'invited',
  'suspended',
  'revoked',
]);

export const organizations = pgTable(
  'organizations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    legalName: text('legal_name'),
    status: tenantStatusEnum('status').default('active').notNull(),
    defaultLocale: text('default_locale').default('en').notNull(),
    defaultTimezone: text('default_timezone').default('Asia/Kolkata').notNull(),
    defaultCurrency: text('default_currency').default('INR').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('organizations_slug_lower_uidx').on(sql`lower(${table.slug})`)],
);

export const schools = pgTable(
  'schools',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    status: tenantStatusEnum('status').default('active').notNull(),
    boardCode: text('board_code'),
    locale: text('locale').default('en').notNull(),
    timezone: text('timezone').default('Asia/Kolkata').notNull(),
    currency: text('currency').default('INR').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    // Table-level UNIQUE constraint guarantees creation BEFORE composite FKs reference it.
    unique('schools_org_id_id_uq').on(table.organizationId, table.id),
    uniqueIndex('schools_org_code_lower_uidx').on(table.organizationId, sql`lower(${table.code})`),
    index('schools_org_id_idx').on(table.organizationId),
  ],
);

export const branches = pgTable(
  'branches',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    code: text('code').notNull(),
    name: text('name').notNull(),
    status: tenantStatusEnum('status').default('active').notNull(),
    isPrimary: boolean('is_primary').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('branches_org_school_id_uq').on(table.organizationId, table.schoolId, table.id),
    foreignKey({
      name: 'branches_org_school_fk',
      columns: [table.organizationId, table.schoolId],
      foreignColumns: [schools.organizationId, schools.id],
    }).onDelete('restrict'),
    uniqueIndex('branches_org_school_code_lower_uidx').on(
      table.organizationId,
      table.schoolId,
      sql`lower(${table.code})`,
    ),
    index('branches_org_school_idx').on(table.organizationId, table.schoolId),
  ],
);

export const memberships = pgTable(
  'memberships',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    schoolId: uuid('school_id'),
    branchId: uuid('branch_id'),
    scopeType: tenantScopeTypeEnum('scope_type').notNull(),
    status: membershipStatusEnum('status').default('active').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check(
      'memberships_scope_consistency_chk',
      sql`(
        (${table.scopeType} = 'organization' AND ${table.schoolId} IS NULL AND ${table.branchId} IS NULL) OR
        (${table.scopeType} = 'school' AND ${table.schoolId} IS NOT NULL AND ${table.branchId} IS NULL) OR
        (${table.scopeType} = 'branch' AND ${table.schoolId} IS NOT NULL AND ${table.branchId} IS NOT NULL)
      )`,
    ),
    foreignKey({
      name: 'memberships_org_school_fk',
      columns: [table.organizationId, table.schoolId],
      foreignColumns: [schools.organizationId, schools.id],
    }).onDelete('restrict'),
    foreignKey({
      name: 'memberships_org_school_branch_fk',
      columns: [table.organizationId, table.schoolId, table.branchId],
      foreignColumns: [branches.organizationId, branches.schoolId, branches.id],
    }).onDelete('restrict'),
    index('memberships_user_status_idx').on(table.userId, table.status),
    index('memberships_org_user_idx').on(table.organizationId, table.userId),
    uniqueIndex('memberships_active_org_uidx')
      .on(table.userId, table.organizationId)
      .where(sql`${table.scopeType} = 'organization' AND ${table.status} = 'active'`),
    uniqueIndex('memberships_active_school_uidx')
      .on(table.userId, table.organizationId, table.schoolId)
      .where(sql`${table.scopeType} = 'school' AND ${table.status} = 'active'`),
    uniqueIndex('memberships_active_branch_uidx')
      .on(table.userId, table.organizationId, table.schoolId, table.branchId)
      .where(sql`${table.scopeType} = 'branch' AND ${table.status} = 'active'`),
  ],
);

export const tenantSettings = pgTable(
  'tenant_settings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'restrict' }),
    schoolId: uuid('school_id'),
    key: text('key').notNull(),
    value: jsonb('value').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      name: 'tenant_settings_org_school_fk',
      columns: [table.organizationId, table.schoolId],
      foreignColumns: [schools.organizationId, schools.id],
    }).onDelete('restrict'),
    uniqueIndex('tenant_settings_org_key_uidx')
      .on(table.organizationId, table.key)
      .where(sql`${table.schoolId} IS NULL`),
    uniqueIndex('tenant_settings_school_key_uidx')
      .on(table.organizationId, table.schoolId, table.key)
      .where(sql`${table.schoolId} IS NOT NULL`),
  ],
);
