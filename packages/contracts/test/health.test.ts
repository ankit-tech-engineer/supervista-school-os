import { describe, expect, it } from 'vitest';
import { LivenessResponseSchema, ReadinessResponseSchema } from '../src/index.js';

describe('Health contract schemas', () => {
  it('validates liveness responses and rejects unknown fields', () => {
    const valid = LivenessResponseSchema.safeParse({
      status: 'ok',
      service: 'supervista-api',
      version: '0.1.0',
      timestamp: '2026-12-25T10:00:00.000Z',
      uptimeSeconds: 12.5,
    });
    expect(valid.success).toBe(true);

    const invalid = LivenessResponseSchema.safeParse({
      status: 'ok',
      service: 'supervista-api',
      version: '0.1.0',
      timestamp: 'not-a-date',
      uptimeSeconds: -1,
      secret: 'nope',
    });
    expect(invalid.success).toBe(false);
  });

  it('validates readiness responses with optional latencyMs', () => {
    const valid = ReadinessResponseSchema.safeParse({
      status: 'ready',
      service: 'supervista-api',
      timestamp: '2026-12-25T10:00:00.000Z',
      checks: [
        { name: 'runtime', status: 'ok', latencyMs: 0.4 },
        { name: 'placeholder', status: 'fail' },
      ],
    });
    expect(valid.success).toBe(true);

    const invalid = ReadinessResponseSchema.safeParse({
      status: 'ready',
      service: 'supervista-api',
      timestamp: '2026-12-25T10:00:00.000Z',
      checks: [{ name: 'db', status: 'fail', detail: 'secret-dsn' }],
    });
    expect(invalid.success).toBe(false);
  });
});
