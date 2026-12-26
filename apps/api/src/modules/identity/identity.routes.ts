import { normalizeIdentifier } from '@supervista/contracts';
import { Router, type Request, type RequestHandler } from 'express';
import {
  createRateLimitMiddleware,
  type RateLimiter,
} from '../../platform/middleware/rate-limit.js';
import type { createIdentityController } from './identity.controller.js';

function identifierKeyBuilder(req: Request): string[] {
  const body = req.body as Record<string, unknown> | undefined;
  const identifier = body?.['identifier'];
  if (typeof identifier === 'string' && identifier.trim().length > 0) {
    return [`id:${normalizeIdentifier(identifier)}`];
  }
  return [];
}

export function createIdentityRouter(options: {
  controller: ReturnType<typeof createIdentityController>;
  requireAuth: RequestHandler;
  rateLimiter: RateLimiter;
}): Router {
  const router = Router();
  const { controller, requireAuth, rateLimiter } = options;

  router.post(
    '/login',
    createRateLimitMiddleware({
      limiter: rateLimiter,
      scope: 'auth:login',
      maxRequests: 10,
      windowMs: 15 * 60_000,
      keyBuilder: identifierKeyBuilder,
    }),
    controller.login,
  );

  router.post(
    '/refresh',
    createRateLimitMiddleware({
      limiter: rateLimiter,
      scope: 'auth:refresh',
      maxRequests: 30,
      windowMs: 15 * 60_000,
    }),
    controller.refresh,
  );

  router.post('/logout', controller.logout);
  router.post('/logout-all', requireAuth, controller.logoutAll);
  router.get('/sessions', requireAuth, controller.listSessions);

  router.post(
    '/otp/request',
    createRateLimitMiddleware({
      limiter: rateLimiter,
      scope: 'auth:otp_request',
      maxRequests: 5,
      windowMs: 15 * 60_000,
      keyBuilder: identifierKeyBuilder,
    }),
    controller.requestOtp,
  );

  router.post(
    '/otp/verify',
    createRateLimitMiddleware({
      limiter: rateLimiter,
      scope: 'auth:otp_verify',
      maxRequests: 10,
      windowMs: 15 * 60_000,
      keyBuilder: identifierKeyBuilder,
    }),
    controller.verifyOtp,
  );

  return router;
}
