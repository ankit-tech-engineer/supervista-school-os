import type { ActiveTenantContext } from '@supervista/contracts';
import type { RequestHandler, Response } from 'express';
import { z } from 'zod';
import { membershipCoversScope } from '../../modules/tenancy/tenancy.service.js';
import type { TenancyRepository } from '../../modules/tenancy/tenancy.repository.js';
import { AppError } from '../errors/app-error.js';
import { getAuthPrincipal } from './require-auth.js';

const UuidSchema = z.uuid();

export function getVerifiedTenantContext(res: Response): ActiveTenantContext {
  const ctx = res.locals['tenantContext'];
  if (typeof ctx === 'object' && ctx !== null && 'organizationId' in ctx) {
    return ctx as ActiveTenantContext;
  }
  throw new AppError({
    statusCode: 400,
    code: 'TENANT_SCOPE_REQUIRED',
    message: 'A verified tenant context is required.',
  });
}

/**
 * Verifies untrusted client tenant selectors (`x-organization-id`, `x-school-id`, `x-branch-id`)
 * or active session context against the user's active memberships in PostgreSQL.
 */
export function createRequireTenantContextMiddleware(options: {
  tenancyRepository: TenancyRepository;
  requireSchool?: boolean;
}): RequestHandler {
  return async (req, res, next) => {
    try {
      const principal = getAuthPrincipal(res);
      const headerOrg = req.headers['x-organization-id'];
      const headerSchool = req.headers['x-school-id'];
      const headerBranch = req.headers['x-branch-id'];

      let organizationId: string | null =
        typeof headerOrg === 'string' && headerOrg.trim().length > 0 ? headerOrg.trim() : null;
      let schoolId: string | null =
        typeof headerSchool === 'string' && headerSchool.trim().length > 0
          ? headerSchool.trim()
          : null;
      let branchId: string | null =
        typeof headerBranch === 'string' && headerBranch.trim().length > 0
          ? headerBranch.trim()
          : null;

      if (organizationId === null) {
        const sessionCtx = await options.tenancyRepository.getSessionActiveContext(
          principal.userId,
          principal.sessionId,
        );
        organizationId = sessionCtx.organizationId;
        schoolId = schoolId ?? sessionCtx.schoolId;
        branchId = branchId ?? sessionCtx.branchId;
      }

      if (organizationId === null || !UuidSchema.safeParse(organizationId).success) {
        throw new AppError({
          statusCode: 400,
          code: 'TENANT_SCOPE_REQUIRED',
          message: 'A valid organization context is required.',
        });
      }
      if (schoolId !== null && !UuidSchema.safeParse(schoolId).success) {
        throw new AppError({
          statusCode: 400,
          code: 'TENANT_CONTEXT_INVALID',
          message: 'Invalid school identifier.',
        });
      }
      if (branchId !== null && !UuidSchema.safeParse(branchId).success) {
        throw new AppError({
          statusCode: 400,
          code: 'TENANT_CONTEXT_INVALID',
          message: 'Invalid branch identifier.',
        });
      }
      if (options.requireSchool === true && schoolId === null) {
        throw new AppError({
          statusCode: 400,
          code: 'TENANT_SCOPE_REQUIRED',
          message: 'A valid school context is required.',
        });
      }

      const memberships = await options.tenancyRepository.listActiveMembershipsForUser(
        principal.userId,
      );
      if (!memberships.some((m) => membershipCoversScope(m, organizationId, schoolId, branchId))) {
        throw new AppError({
          statusCode: 403,
          code: 'FORBIDDEN',
          message: 'You do not have an active membership for the requested tenant context.',
        });
      }

      res.locals['tenantContext'] = {
        organizationId,
        schoolId,
        branchId,
      } satisfies ActiveTenantContext;
      next();
    } catch (err) {
      next(err);
    }
  };
}
