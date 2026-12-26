import { z } from 'zod';
import { AuthUserSummarySchema } from './auth.js';

export const TENANT_STATUSES = ['active', 'suspended', 'archived'] as const;
export const TenantStatusSchema = z.enum(TENANT_STATUSES);
export type TenantStatus = z.infer<typeof TenantStatusSchema>;

export const TENANT_SCOPE_TYPES = ['organization', 'school', 'branch'] as const;
export const TenantScopeTypeSchema = z.enum(TENANT_SCOPE_TYPES);
export type TenantScopeType = z.infer<typeof TenantScopeTypeSchema>;

export const MEMBERSHIP_STATUSES = ['active', 'invited', 'suspended', 'revoked'] as const;
export const MembershipStatusSchema = z.enum(MEMBERSHIP_STATUSES);
export type MembershipStatus = z.infer<typeof MembershipStatusSchema>;

export const BOARD_CODES = ['CBSE', 'ICSE', 'STATE', 'IB', 'CAMBRIDGE', 'CUSTOM'] as const;
export const BoardCodeSchema = z.enum(BOARD_CODES);
export type BoardCode = z.infer<typeof BoardCodeSchema>;

export const OrganizationSummarySchema = z.strictObject({
  id: z.uuid(),
  slug: z.string().min(2).max(100),
  name: z.string().min(1).max(200),
  legalName: z.string().nullable(),
  status: TenantStatusSchema,
  defaultLocale: z.string().min(2).max(16),
  defaultTimezone: z.string().min(1).max(64),
  defaultCurrency: z.string().length(3),
});

export type OrganizationSummary = z.infer<typeof OrganizationSummarySchema>;

export const SchoolSummarySchema = z.strictObject({
  id: z.uuid(),
  organizationId: z.uuid(),
  code: z.string().min(1).max(64),
  name: z.string().min(1).max(200),
  status: TenantStatusSchema,
  boardCode: BoardCodeSchema.nullable(),
  locale: z.string().min(2).max(16),
  timezone: z.string().min(1).max(64),
  currency: z.string().length(3),
});

export type SchoolSummary = z.infer<typeof SchoolSummarySchema>;

export const BranchSummarySchema = z.strictObject({
  id: z.uuid(),
  organizationId: z.uuid(),
  schoolId: z.uuid(),
  code: z.string().min(1).max(64),
  name: z.string().min(1).max(200),
  status: TenantStatusSchema,
  isPrimary: z.boolean(),
});

export type BranchSummary = z.infer<typeof BranchSummarySchema>;

export const MembershipSummarySchema = z.strictObject({
  id: z.uuid(),
  userId: z.uuid(),
  organizationId: z.uuid(),
  schoolId: z.uuid().nullable(),
  branchId: z.uuid().nullable(),
  scopeType: TenantScopeTypeSchema,
  status: MembershipStatusSchema,
});

export type MembershipSummary = z.infer<typeof MembershipSummarySchema>;

export const ActiveTenantContextSchema = z.strictObject({
  organizationId: z.uuid().nullable(),
  schoolId: z.uuid().nullable(),
  branchId: z.uuid().nullable(),
});

export type ActiveTenantContext = z.infer<typeof ActiveTenantContextSchema>;

export const MeContextResponseSchema = z.strictObject({
  user: AuthUserSummarySchema,
  activeContext: ActiveTenantContextSchema,
  memberships: z.array(MembershipSummarySchema),
  organizations: z.array(OrganizationSummarySchema),
  schools: z.array(SchoolSummarySchema),
  branches: z.array(BranchSummarySchema),
});

export type MeContextResponse = z.infer<typeof MeContextResponseSchema>;

export const SwitchContextRequestSchema = z.strictObject({
  organizationId: z.uuid(),
  schoolId: z.uuid().nullable().optional(),
  branchId: z.uuid().nullable().optional(),
});

export type SwitchContextRequest = z.infer<typeof SwitchContextRequestSchema>;

export const SwitchContextResponseSchema = z.strictObject({
  activeContext: ActiveTenantContextSchema,
  accessToken: z.string().min(1),
  tokenType: z.literal('Bearer'),
  expiresInSeconds: z.number().int().positive(),
});

export type SwitchContextResponse = z.infer<typeof SwitchContextResponseSchema>;

export const CreateSchoolRequestSchema = z.strictObject({
  code: z.string().regex(/^[A-Za-z0-9_-]{2,64}$/, 'Code must be 2-64 alphanumeric, _ or - chars'),
  name: z.string().min(2).max(200),
  boardCode: BoardCodeSchema.nullable().optional(),
  locale: z.string().min(2).max(16).optional(),
  timezone: z.string().min(1).max(64).optional(),
  currency: z.string().length(3).optional(),
});

export type CreateSchoolRequest = z.infer<typeof CreateSchoolRequestSchema>;

export const SchoolsListResponseSchema = z.strictObject({
  schools: z.array(SchoolSummarySchema),
});

export type SchoolsListResponse = z.infer<typeof SchoolsListResponseSchema>;

export const CreateBranchRequestSchema = z.strictObject({
  code: z.string().regex(/^[A-Za-z0-9_-]{2,64}$/, 'Code must be 2-64 alphanumeric, _ or - chars'),
  name: z.string().min(2).max(200),
  isPrimary: z.boolean().optional(),
});

export type CreateBranchRequest = z.infer<typeof CreateBranchRequestSchema>;

export const BranchesListResponseSchema = z.strictObject({
  branches: z.array(BranchSummarySchema),
});

export type BranchesListResponse = z.infer<typeof BranchesListResponseSchema>;
