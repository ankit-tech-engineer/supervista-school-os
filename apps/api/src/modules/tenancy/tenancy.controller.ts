import type { RequestHandler } from 'express';
import { z } from 'zod';
import { getAuthPrincipal } from '../../platform/middleware/require-auth.js';
import {
  CreateBranchRequestSchema,
  CreateSchoolRequestSchema,
  SwitchContextRequestSchema,
} from './tenancy.schema.js';
import type { TenancyService } from './tenancy.service.js';

const UuidParamSchema = z.uuid();

export function createTenancyController(service: TenancyService): {
  getMeContext: RequestHandler;
  switchContext: RequestHandler;
  getOrganization: RequestHandler;
  listSchools: RequestHandler;
  createSchool: RequestHandler;
  listBranches: RequestHandler;
  createBranch: RequestHandler;
} {
  return {
    async getMeContext(_req, res) {
      const principal = getAuthPrincipal(res);
      res.status(200).json(await service.getMeContext(principal));
    },

    async switchContext(req, res) {
      const principal = getAuthPrincipal(res);
      const body = SwitchContextRequestSchema.parse(req.body);
      res.status(200).json(await service.switchContext(principal, body));
    },

    async getOrganization(req, res) {
      const principal = getAuthPrincipal(res);
      const orgId = UuidParamSchema.parse(req.params['orgId']);
      res.status(200).json(await service.getOrganization(principal.userId, orgId));
    },

    async listSchools(req, res) {
      const principal = getAuthPrincipal(res);
      const orgId = UuidParamSchema.parse(req.params['orgId']);
      res.status(200).json(await service.listSchools(principal.userId, orgId));
    },

    async createSchool(req, res) {
      const principal = getAuthPrincipal(res);
      const orgId = UuidParamSchema.parse(req.params['orgId']);
      const body = CreateSchoolRequestSchema.parse(req.body);
      res.status(201).json(await service.createSchool(principal.userId, orgId, body));
    },

    async listBranches(req, res) {
      const principal = getAuthPrincipal(res);
      const orgId = UuidParamSchema.parse(req.params['orgId']);
      const schoolId = UuidParamSchema.parse(req.params['schoolId']);
      res.status(200).json(await service.listBranches(principal.userId, orgId, schoolId));
    },

    async createBranch(req, res) {
      const principal = getAuthPrincipal(res);
      const orgId = UuidParamSchema.parse(req.params['orgId']);
      const schoolId = UuidParamSchema.parse(req.params['schoolId']);
      const body = CreateBranchRequestSchema.parse(req.body);
      res.status(201).json(await service.createBranch(principal.userId, orgId, schoolId, body));
    },
  };
}
