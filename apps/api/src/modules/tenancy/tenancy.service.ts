import { signAccessToken, type AccessTokenPayload } from '@supervista/auth';
import type {
  ActiveTenantContext,
  BranchesListResponse,
  BranchSummary,
  CreateBranchRequest,
  CreateSchoolRequest,
  MeContextResponse,
  MembershipSummary,
  OrganizationSummary,
  SchoolsListResponse,
  SchoolSummary,
  SwitchContextRequest,
  SwitchContextResponse,
} from '@supervista/contracts';
import type { AuthEnv } from '../../config/env.js';
import { AppError } from '../../platform/errors/app-error.js';
import type { IdentityRepository } from '../identity/identity.repository.js';
import type { TenancyRepository } from './tenancy.repository.js';

export type TenancyService = {
  getMeContext(principal: AccessTokenPayload): Promise<MeContextResponse>;
  switchContext(
    principal: AccessTokenPayload,
    input: SwitchContextRequest,
  ): Promise<SwitchContextResponse>;
  getOrganization(userId: string, orgId: string): Promise<OrganizationSummary>;
  listSchools(userId: string, orgId: string): Promise<SchoolsListResponse>;
  createSchool(userId: string, orgId: string, input: CreateSchoolRequest): Promise<SchoolSummary>;
  listBranches(userId: string, orgId: string, schoolId: string): Promise<BranchesListResponse>;
  createBranch(
    userId: string,
    orgId: string,
    schoolId: string,
    input: CreateBranchRequest,
  ): Promise<BranchSummary>;
};

export function membershipCoversScope(
  membership: MembershipSummary,
  orgId: string,
  schoolId: string | null,
  branchId: string | null,
): boolean {
  if (membership.status !== 'active' || membership.organizationId !== orgId) {
    return false;
  }
  if (membership.scopeType === 'organization') {
    return true;
  }
  if (membership.scopeType === 'school') {
    return schoolId !== null && membership.schoolId === schoolId;
  }
  return (
    schoolId !== null &&
    branchId !== null &&
    membership.schoolId === schoolId &&
    membership.branchId === branchId
  );
}

function isUniqueConstraintError(err: unknown): boolean {
  const pgErr =
    err instanceof Error && err.cause instanceof Error
      ? (err.cause as Error & { code?: string })
      : (err as { code?: string } | null);
  return pgErr?.code === '23505';
}

export function createTenancyService(options: {
  tenancyRepository: TenancyRepository;
  identityRepository: IdentityRepository;
  authEnv: AuthEnv;
}): TenancyService {
  const { tenancyRepository, identityRepository, authEnv } = options;

  async function requireAnyOrgMembership(
    userId: string,
    orgId: string,
  ): Promise<MembershipSummary[]> {
    const memberships = await tenancyRepository.listActiveMembershipsForUser(userId);
    const matching = memberships.filter((m) => m.organizationId === orgId);
    if (matching.length === 0) {
      throw new AppError({
        statusCode: 403,
        code: 'FORBIDDEN',
        message: 'You do not have access to this organization.',
      });
    }
    return matching;
  }

  return {
    async getMeContext(principal) {
      const user = await identityRepository.findUserById(principal.userId);
      if (user === null) {
        throw new AppError({
          statusCode: 401,
          code: 'UNAUTHORIZED',
          message: 'User account not found.',
        });
      }

      const [activeContext, memberships, organizations, schools, branches] = await Promise.all([
        tenancyRepository.getSessionActiveContext(principal.userId, principal.sessionId),
        tenancyRepository.listActiveMembershipsForUser(principal.userId),
        tenancyRepository.listAccessibleOrganizations(principal.userId),
        tenancyRepository.listAccessibleSchools(principal.userId),
        tenancyRepository.listAccessibleBranches(principal.userId),
      ]);

      return {
        user: {
          id: user.id,
          email: user.email,
          phone: user.phone,
          displayName: user.displayName,
          preferredLocale: user.preferredLocale,
          status: user.status,
        },
        activeContext,
        memberships,
        organizations,
        schools,
        branches,
      };
    },

    async switchContext(principal, input) {
      const schoolId = input.schoolId ?? null;
      const branchId = input.branchId ?? null;

      if (branchId !== null && schoolId === null) {
        throw new AppError({
          statusCode: 400,
          code: 'TENANT_CONTEXT_INVALID',
          message: 'schoolId is required when selecting a branchId.',
        });
      }

      const memberships = await tenancyRepository.listActiveMembershipsForUser(principal.userId);
      const allowed = memberships.some((m) =>
        membershipCoversScope(m, input.organizationId, schoolId, branchId),
      );
      if (!allowed) {
        throw new AppError({
          statusCode: 403,
          code: 'FORBIDDEN',
          message: 'You do not have an active membership for the requested tenant context.',
        });
      }

      const org = await tenancyRepository.findOrganizationForUser(
        principal.userId,
        input.organizationId,
      );
      if (org === null || org.status !== 'active') {
        throw new AppError({
          statusCode: 403,
          code: 'FORBIDDEN',
          message: 'Requested organization is unavailable.',
        });
      }

      if (schoolId !== null) {
        const school = await tenancyRepository.findSchoolForUser(
          principal.userId,
          input.organizationId,
          schoolId,
        );
        if (school === null || school.status !== 'active') {
          throw new AppError({
            statusCode: 403,
            code: 'FORBIDDEN',
            message: 'Requested school does not belong to the organization or is unavailable.',
          });
        }
      }

      if (schoolId !== null && branchId !== null) {
        const branch = await tenancyRepository.findBranchForUser(
          principal.userId,
          input.organizationId,
          schoolId,
          branchId,
        );
        if (branch === null || branch.status !== 'active') {
          throw new AppError({
            statusCode: 403,
            code: 'FORBIDDEN',
            message: 'Requested branch does not belong to the school or is unavailable.',
          });
        }
      }

      const activeContext: ActiveTenantContext = {
        organizationId: input.organizationId,
        schoolId,
        branchId,
      };

      await tenancyRepository.updateSessionActiveContext(
        principal.userId,
        principal.sessionId,
        activeContext,
      );

      const tokenPayload: AccessTokenPayload = {
        userId: principal.userId,
        sessionId: principal.sessionId,
        organizationId: input.organizationId,
      };
      if (schoolId !== null) {
        tokenPayload.schoolId = schoolId;
      }
      if (branchId !== null) {
        tokenPayload.branchId = branchId;
      }

      const { token: accessToken, expiresInSeconds } = await signAccessToken(tokenPayload, {
        secret: authEnv.jwtSecret,
        issuer: authEnv.jwtIssuer,
        audience: authEnv.jwtAudience,
        ttlSeconds: authEnv.accessTokenTtlSeconds,
      });

      return {
        activeContext,
        accessToken,
        tokenType: 'Bearer',
        expiresInSeconds,
      };
    },

    async getOrganization(userId, orgId) {
      await requireAnyOrgMembership(userId, orgId);
      const org = await tenancyRepository.findOrganizationForUser(userId, orgId);
      if (org === null) {
        throw new AppError({
          statusCode: 404,
          code: 'NOT_FOUND',
          message: 'Organization not found.',
        });
      }
      return org;
    },

    async listSchools(userId, orgId) {
      await requireAnyOrgMembership(userId, orgId);
      const schools = await tenancyRepository.listAccessibleSchools(userId, orgId);
      return { schools };
    },

    async createSchool(userId, orgId, input) {
      const memberships = await requireAnyOrgMembership(userId, orgId);
      const canCreate = memberships.some((m) => m.scopeType === 'organization');
      if (!canCreate) {
        throw new AppError({
          statusCode: 403,
          code: 'FORBIDDEN',
          message: 'An active organization-level membership is required to create a school.',
        });
      }

      try {
        return await tenancyRepository.createSchool(orgId, input);
      } catch (err) {
        if (isUniqueConstraintError(err)) {
          throw new AppError({
            statusCode: 409,
            code: 'CONFLICT',
            message: 'A school with this code already exists in the organization.',
          });
        }
        throw err;
      }
    },

    async listBranches(userId, orgId, schoolId) {
      const memberships = await requireAnyOrgMembership(userId, orgId);
      const canAccessSchool = memberships.some((m) =>
        membershipCoversScope(m, orgId, schoolId, null),
      )
        ? true
        : memberships.some((m) => m.scopeType === 'branch' && m.schoolId === schoolId);

      if (!canAccessSchool) {
        throw new AppError({
          statusCode: 403,
          code: 'FORBIDDEN',
          message: 'You do not have access to this school.',
        });
      }

      const branches = await tenancyRepository.listAccessibleBranches(userId, orgId, schoolId);
      return { branches };
    },

    async createBranch(userId, orgId, schoolId, input) {
      const memberships = await requireAnyOrgMembership(userId, orgId);
      const canCreate = memberships.some((m) => membershipCoversScope(m, orgId, schoolId, null));
      if (!canCreate) {
        throw new AppError({
          statusCode: 403,
          code: 'FORBIDDEN',
          message:
            'An active organization- or school-level membership is required to create a branch.',
        });
      }

      const school = await tenancyRepository.findSchoolForUser(userId, orgId, schoolId);
      if (school === null) {
        throw new AppError({
          statusCode: 404,
          code: 'NOT_FOUND',
          message: 'School not found in organization.',
        });
      }

      try {
        return await tenancyRepository.createBranch(orgId, schoolId, input);
      } catch (err) {
        if (isUniqueConstraintError(err)) {
          throw new AppError({
            statusCode: 409,
            code: 'CONFLICT',
            message: 'A branch with this code already exists in the school.',
          });
        }
        throw err;
      }
    },
  };
}
