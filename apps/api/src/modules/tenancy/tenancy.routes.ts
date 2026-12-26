import { Router, type RequestHandler } from 'express';
import type { createTenancyController } from './tenancy.controller.js';

export function createTenancyRoutes(options: {
  controller: ReturnType<typeof createTenancyController>;
  requireAuth: RequestHandler;
}): {
  meRouter: Router;
  contextRouter: Router;
  organizationsRouter: Router;
} {
  const { controller, requireAuth } = options;

  const meRouter = Router();
  meRouter.get('/context', requireAuth, controller.getMeContext);

  const contextRouter = Router();
  contextRouter.post('/switch', requireAuth, controller.switchContext);

  const organizationsRouter = Router();
  organizationsRouter.get('/:orgId', requireAuth, controller.getOrganization);
  organizationsRouter.get('/:orgId/schools', requireAuth, controller.listSchools);
  organizationsRouter.post('/:orgId/schools', requireAuth, controller.createSchool);
  organizationsRouter.get(
    '/:orgId/schools/:schoolId/branches',
    requireAuth,
    controller.listBranches,
  );
  organizationsRouter.post(
    '/:orgId/schools/:schoolId/branches',
    requireAuth,
    controller.createBranch,
  );

  return { meRouter, contextRouter, organizationsRouter };
}
