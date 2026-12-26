import type {
  ActiveTenantContext,
  BranchSummary,
  MembershipSummary,
  OrganizationSummary,
  SchoolSummary,
} from '@supervista/contracts';

export type VerifiedTenantScope = {
  organizationId: string;
  schoolId: string | null;
  branchId: string | null;
  membership: MembershipSummary;
};

export type UserTenancySnapshot = {
  activeContext: ActiveTenantContext;
  memberships: MembershipSummary[];
  organizations: OrganizationSummary[];
  schools: SchoolSummary[];
  branches: BranchSummary[];
};
