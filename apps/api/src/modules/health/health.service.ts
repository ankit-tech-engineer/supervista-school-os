import { API_SERVICE_NAME } from '../../config/constants.js';
import type { ReadinessRegistry } from '../../platform/http/readiness.js';
import type { LivenessResponse, ReadinessResponse } from './health.schema.js';

export type HealthService = {
  getLiveness: () => LivenessResponse;
  getReadiness: () => Promise<{ httpStatus: 200 | 503; body: ReadinessResponse }>;
};

export function createHealthService(options: {
  serviceVersion: string;
  readinessRegistry: ReadinessRegistry;
  serviceName?: string;
}): HealthService {
  const service = options.serviceName ?? API_SERVICE_NAME;

  return {
    getLiveness(): LivenessResponse {
      return {
        status: 'ok',
        service,
        version: options.serviceVersion,
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.round(process.uptime() * 100) / 100,
      };
    },

    async getReadiness(): Promise<{ httpStatus: 200 | 503; body: ReadinessResponse }> {
      const evaluation = await options.readinessRegistry.evaluate();
      return {
        httpStatus: evaluation.ready ? 200 : 503,
        body: {
          status: evaluation.ready ? 'ready' : 'not_ready',
          service,
          timestamp: new Date().toISOString(),
          checks: evaluation.checks,
        },
      };
    },
  };
}
