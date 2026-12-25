import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { parseApiEnv } from '../src/config/env.js';
import { createLogger } from '../src/platform/logging/logger.js';

function createSecurityTestApp(overrides: NodeJS.ProcessEnv = {}) {
  const env = parseApiEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    CORS_ORIGINS: 'https://school.supervista.in',
    REQUEST_BODY_LIMIT: '1kb',
    ...overrides,
  });
  const logger = createLogger({ level: 'silent', env: 'test' });
  return createApp({
    env,
    logger,
    configureRoutes(router) {
      router.post('/test/payload', (req, res) => {
        res.status(200).json({ ok: true, body: req.body });
      });
    },
  });
}

describe('API middleware and security baseline', () => {
  it('sets helmet headers and disables x-powered-by', async () => {
    const { app } = createSecurityTestApp();
    const res = await request(app).get('/api/v1/health/live');

    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('echoes valid incoming x-request-id and replaces invalid values', async () => {
    const { app } = createSecurityTestApp();

    const validRes = await request(app)
      .get('/api/v1/health/live')
      .set('x-request-id', 'trace-abc_123.ok');
    expect(validRes.headers['x-request-id']).toBe('trace-abc_123.ok');

    const invalidRes = await request(app)
      .get('/api/v1/health/live')
      .set('x-request-id', 'bad id with spaces;drop table');
    expect(invalidRes.headers['x-request-id']).toMatch(/^req_/);
  });

  it('allows only configured CORS origins', async () => {
    const { app } = createSecurityTestApp();

    const allowed = await request(app)
      .get('/api/v1/health/live')
      .set('Origin', 'https://school.supervista.in');
    expect(allowed.headers['access-control-allow-origin']).toBe('https://school.supervista.in');

    const denied = await request(app)
      .get('/api/v1/health/live')
      .set('Origin', 'https://evil.example.com');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('returns 413 PAYLOAD_TOO_LARGE when request body exceeds configured limit', async () => {
    const { app } = createSecurityTestApp({ REQUEST_BODY_LIMIT: '1kb' });
    const res = await request(app)
      .post('/api/v1/test/payload')
      .send({ data: 'x'.repeat(4096) });

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});
