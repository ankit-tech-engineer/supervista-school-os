import { LivenessResponseSchema, ReadinessResponseSchema } from '@supervista/contracts';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../../app.js';
import { parseApiEnv } from '../../../config/env.js';
import { ReadinessRegistry } from '../../../platform/http/readiness.js';
import { createLogger } from '../../../platform/logging/logger.js';

function buildTestApp(readinessRegistry = new ReadinessRegistry()) {
  const env = parseApiEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent' });
  const logger = createLogger({ level: 'silent', env: 'test' });
  return createApp({ env, logger, readinessRegistry });
}

describe('Health API endpoints', () => {
  it('GET /api/v1/health/live conforms to LivenessResponseSchema', async () => {
    const { app } = buildTestApp();

    const response = await request(app).get('/api/v1/health/live');
    expect(response.status).toBe(200);
    expect(LivenessResponseSchema.safeParse(response.body).success).toBe(true);
    expect(response.headers['x-request-id']).toMatch(/^req_/);
  });

  it('GET /api/v1/health/ready returns 200 when ready and 503 when draining', async () => {
    const registry = new ReadinessRegistry();
    const { app } = buildTestApp(registry);

    const readyResponse = await request(app).get('/api/v1/health/ready');
    expect(readyResponse.status).toBe(200);
    expect(ReadinessResponseSchema.safeParse(readyResponse.body).success).toBe(true);
    expect(readyResponse.body.status).toBe('ready');

    registry.markDraining();

    const drainingResponse = await request(app).get('/api/v1/health/ready');
    expect(drainingResponse.status).toBe(503);
    expect(ReadinessResponseSchema.safeParse(drainingResponse.body).success).toBe(true);
    expect(drainingResponse.body.status).toBe('not_ready');
  });
});
