import { ApiErrorEnvelopeSchema } from '@supervista/contracts';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApp } from '../src/app.js';
import { parseApiEnv } from '../src/config/env.js';
import { AppError } from '../src/platform/errors/app-error.js';
import { createLogger } from '../src/platform/logging/logger.js';

function createTestApp() {
  const env = parseApiEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent' });
  const logger = createLogger({ level: 'silent', env: 'test' });

  return createApp({
    env,
    logger,
    configureRoutes(router) {
      router.get('/test/app-error', () => {
        throw new AppError({
          statusCode: 400,
          code: 'BAD_REQUEST',
          message: 'Explicit domain error.',
          details: [{ field: 'schoolId', message: 'Invalid UUID format.' }],
        });
      });

      router.get('/test/zod-error', () => {
        z.object({ email: z.email() }).parse({ email: 'not-an-email' });
      });

      router.get('/test/unexpected-error', () => {
        throw new Error('sensitive internal stack info');
      });

      router.post('/test/echo', (req, res) => {
        res.status(200).json({ received: req.body });
      });
    },
  });
}

describe('Centralized error handling', () => {
  it('formats unknown routes as 404 NOT_FOUND envelope', async () => {
    const { app } = createTestApp();
    const res = await request(app).get('/api/v1/does-not-exist');

    expect(res.status).toBe(404);
    expect(ApiErrorEnvelopeSchema.safeParse(res.body).success).toBe(true);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
  });

  it('formats AppError cleanly', async () => {
    const { app } = createTestApp();
    const res = await request(app).get('/api/v1/test/app-error');

    expect(res.status).toBe(400);
    expect(ApiErrorEnvelopeSchema.safeParse(res.body).success).toBe(true);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.details).toHaveLength(1);
  });

  it('formats ZodError as 400 VALIDATION_ERROR', async () => {
    const { app } = createTestApp();
    const res = await request(app).get('/api/v1/test/zod-error');

    expect(res.status).toBe(400);
    expect(ApiErrorEnvelopeSchema.safeParse(res.body).success).toBe(true);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('hides stack traces and internal messages on unexpected 500 errors', async () => {
    const { app } = createTestApp();
    const res = await request(app).get('/api/v1/test/unexpected-error');

    expect(res.status).toBe(500);
    expect(ApiErrorEnvelopeSchema.safeParse(res.body).success).toBe(true);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(res.body)).not.toContain('sensitive internal stack info');
  });

  it('returns 400 BAD_REQUEST for malformed JSON bodies', async () => {
    const { app } = createTestApp();
    const res = await request(app)
      .post('/api/v1/test/echo')
      .set('Content-Type', 'application/json')
      .send('{invalid-json');

    expect(res.status).toBe(400);
    expect(ApiErrorEnvelopeSchema.safeParse(res.body).success).toBe(true);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });
});
