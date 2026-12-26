import {
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  foreignKey,
  index,
} from 'drizzle-orm/pg-core';

/**
 * Sprint 2 RLS isolation verification tables (LLD v1.0 Section 16).
 * Production tenancy tables (`organizations`, `schools`, `branches`) will be
 * designed and introduced in Sprint 4.
 */

export const rlsDemoOrganizations = pgTable('rls_demo_organizations', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const rlsDemoSchools = pgTable(
  'rls_demo_schools',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => rlsDemoOrganizations.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('rls_demo_schools_org_id_id_uidx').on(table.organizationId, table.id),
    index('rls_demo_schools_org_id_idx').on(table.organizationId),
  ],
);

export const rlsDemoRecords = pgTable(
  'rls_demo_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id').notNull(),
    schoolId: uuid('school_id').notNull(),
    label: text('label').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      name: 'rls_demo_records_org_school_fk',
      columns: [table.organizationId, table.schoolId],
      foreignColumns: [rlsDemoSchools.organizationId, rlsDemoSchools.id],
    }).onDelete('restrict'),
    index('rls_demo_records_org_school_created_idx').on(
      table.organizationId,
      table.schoolId,
      table.createdAt,
    ),
  ],
);
