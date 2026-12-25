import type { RequestHandler } from 'express';
import type { HealthService } from './health.service.js';

export function createHealthController(healthService: HealthService): {
  live: RequestHandler;
  ready: RequestHandler;
} {
  return {
    live(_req, res) {
      res.status(200).json(healthService.getLiveness());
    },

    async ready(_req, res) {
      const result = await healthService.getReadiness();
      res.status(result.httpStatus).json(result.body);
    },
  };
}
