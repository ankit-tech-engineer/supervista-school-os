import type {
  ActiveTenantContext,
  BoardCode,
  BranchSummary,
  CreateBranchRequest,
  CreateSchoolRequest,
  MembershipSummary,
  OrganizationSummary,
  SchoolSummary,
} from '@supervista/contracts';
import {
  branches,
  memberships,
  organizations,
  refreshSessions,
  schools,
  withTenantTransaction,
  withUserTransaction,
  type Database,
} from '@supervista/database';
import { and, asc, eq, isNull } from 'drizzle-orm';

export interface TenancyRepository {
  getSessionActiveContext(userId: string, sessionId: string): Promise<ActiveTenantContext>;
  updateSessionActiveContext(
    userId: string,
    sessionId: string,
    context: ActiveTenantContext,
  ): Promise<void>;
  listActiveMembershipsForUser(userId: string): Promise<MembershipSummary[]>;
  listAccessibleOrganizations(userId: string): Promise<OrganizationSummary[]>;
  listAccessibleSchools(userId: string, organizationId?: string): Promise<SchoolSummary[]>;
  listAccessibleBranches(
    userId: string,
    organizationId?: string,
    schoolId?: string,
  ): Promise<BranchSummary[]>;
  findOrganizationForUser(userId: string, orgId: string): Promise<OrganizationSummary | null>;
  findSchoolForUser(userId: string, orgId: string, schoolId: string): Promise<SchoolSummary | null>;
  findBranchForUser(
    userId: string,
    orgId: string,
    schoolId: string,
    branchId: string,
  ): Promise<BranchSummary | null>;
  createSchool(orgId: string, input: CreateSchoolRequest): Promise<SchoolSummary>;
  createBranch(orgId: string, schoolId: string, input: CreateBranchRequest): Promise<BranchSummary>;
}

function toOrgSummary(row: typeof organizations.$inferSelect): OrganizationSummary {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    legalName: row.legalName,
    status: row.status,
    defaultLocale: row.defaultLocale,
    defaultTimezone: row.defaultTimezone,
    defaultCurrency: row.defaultCurrency,
  };
}

function toSchoolSummary(row: typeof schools.$inferSelect): SchoolSummary {
  return {
    id: row.id,
    organizationId: row.organizationId,
    code: row.code,
    name: row.name,
    status: row.status,
    boardCode: (row.boardCode as BoardCode | null) ?? null,
    locale: row.locale,
    timezone: row.timezone,
    currency: row.currency,
  };
}

function toBranchSummary(row: typeof branches.$inferSelect): BranchSummary {
  return {
    id: row.id,
    organizationId: row.organizationId,
    schoolId: row.schoolId,
    code: row.code,
    name: row.name,
    status: row.status,
    isPrimary: row.isPrimary,
  };
}

function toMembershipSummary(row: typeof memberships.$inferSelect): MembershipSummary {
  return {
    id: row.id,
    userId: row.userId,
    organizationId: row.organizationId,
    schoolId: row.schoolId,
    branchId: row.branchId,
    scopeType: row.scopeType,
    status: row.status,
  };
}

export function createDrizzleTenancyRepository(db: Database): TenancyRepository {
  return {
    async getSessionActiveContext(userId, sessionId) {
      const rows = await db
        .select({
          activeOrganizationId: refreshSessions.activeOrganizationId,
          activeSchoolId: refreshSessions.activeSchoolId,
          activeBranchId: refreshSessions.activeBranchId,
        })
        .from(refreshSessions)
        .where(
          and(
            eq(refreshSessions.id, sessionId),
            eq(refreshSessions.userId, userId),
            isNull(refreshSessions.revokedAt),
          ),
        )
        .limit(1);

      const row = rows[0];
      return {
        organizationId: row?.activeOrganizationId ?? null,
        schoolId: row?.activeSchoolId ?? null,
        branchId: row?.activeBranchId ?? null,
      };
    },

    async updateSessionActiveContext(userId, sessionId, context) {
      await db
        .update(refreshSessions)
        .set({
          activeOrganizationId: context.organizationId,
          activeSchoolId: context.schoolId,
          activeBranchId: context.branchId,
        })
        .where(
          and(
            eq(refreshSessions.id, sessionId),
            eq(refreshSessions.userId, userId),
            isNull(refreshSessions.revokedAt),
          ),
        );
    },

    async listActiveMembershipsForUser(userId) {
      return withUserTransaction(db, { userId }, async (tx) => {
        const rows = await tx
          .select()
          .from(memberships)
          .where(and(eq(memberships.userId, userId), eq(memberships.status, 'active')));
        return rows.map(toMembershipSummary);
      });
    },

    async listAccessibleOrganizations(userId) {
      return withUserTransaction(db, { userId }, async (tx) => {
        const rows = await tx.select().from(organizations).orderBy(asc(organizations.name));
        return rows.map(toOrgSummary);
      });
    },

    async listAccessibleSchools(userId, organizationId) {
      return withUserTransaction(db, { userId }, async (tx) => {
        const rows =
          organizationId !== undefined
            ? await tx
                .select()
                .from(schools)
                .where(eq(schools.organizationId, organizationId))
                .orderBy(asc(schools.name))
            : await tx.select().from(schools).orderBy(asc(schools.name));
        return rows.map(toSchoolSummary);
      });
    },

    async listAccessibleBranches(userId, organizationId, schoolId) {
      return withUserTransaction(db, { userId }, async (tx) => {
        if (organizationId !== undefined && schoolId !== undefined) {
          const rows = await tx
            .select()
            .from(branches)
            .where(
              and(eq(branches.organizationId, organizationId), eq(branches.schoolId, schoolId)),
            )
            .orderBy(asc(branches.name));
          return rows.map(toBranchSummary);
        }
        if (organizationId !== undefined) {
          const rows = await tx
            .select()
            .from(branches)
            .where(eq(branches.organizationId, organizationId))
            .orderBy(asc(branches.name));
          return rows.map(toBranchSummary);
        }
        const rows = await tx.select().from(branches).orderBy(asc(branches.name));
        return rows.map(toBranchSummary);
      });
    },

    async findOrganizationForUser(userId, orgId) {
      return withUserTransaction(db, { userId }, async (tx) => {
        const rows = await tx
          .select()
          .from(organizations)
          .where(eq(organizations.id, orgId))
          .limit(1);
        return rows[0] !== undefined ? toOrgSummary(rows[0]) : null;
      });
    },

    async findSchoolForUser(userId, orgId, schoolId) {
      return withUserTransaction(db, { userId }, async (tx) => {
        const rows = await tx
          .select()
          .from(schools)
          .where(and(eq(schools.organizationId, orgId), eq(schools.id, schoolId)))
          .limit(1);
        return rows[0] !== undefined ? toSchoolSummary(rows[0]) : null;
      });
    },

    async findBranchForUser(userId, orgId, schoolId, branchId) {
      return withUserTransaction(db, { userId }, async (tx) => {
        const rows = await tx
          .select()
          .from(branches)
          .where(
            and(
              eq(branches.organizationId, orgId),
              eq(branches.schoolId, schoolId),
              eq(branches.id, branchId),
            ),
          )
          .limit(1);
        return rows[0] !== undefined ? toBranchSummary(rows[0]) : null;
      });
    },

    async createSchool(orgId, input) {
      return withTenantTransaction(db, { organizationId: orgId }, async (tx) => {
        const inserted = await tx
          .insert(schools)
          .values({
            organizationId: orgId,
            code: input.code,
            name: input.name,
            boardCode: input.boardCode ?? null,
            locale: input.locale ?? 'en',
            timezone: input.timezone ?? 'Asia/Kolkata',
            currency: input.currency ?? 'INR',
          })
          .returning();

        const row = inserted[0];
        if (row === undefined) {
          throw new Error('Failed to create school.');
        }
        return toSchoolSummary(row);
      });
    },

    async createBranch(orgId, schoolId, input) {
      return withTenantTransaction(db, { organizationId: orgId, schoolId }, async (tx) => {
        const inserted = await tx
          .insert(branches)
          .values({
            organizationId: orgId,
            schoolId,
            code: input.code,
            name: input.name,
            isPrimary: input.isPrimary ?? false,
          })
          .returning();

        const row = inserted[0];
        if (row === undefined) {
          throw new Error('Failed to create branch.');
        }
        return toBranchSummary(row);
      });
    },
  };
}
