import { describe, expect, it } from 'vitest';
import { ReadinessRegistry } from '../../../platform/http/readiness.js';
import { createHealthService } from '../health.service.js';

describe('HealthService', () => {
  it('returns ok liveness payload with process metadata', () => {
    const service = createHealthService({
      serviceVersion: '1.2.3',
      readinessRegistry: new ReadinessRegistry(),
    });

    const live = service.getLiveness();
    expect(live.status).toBe('ok');
    expect(live.service).toBe('supervista-api');
    expect(live.version).toBe('1.2.3');
    expect(live.uptimeSeconds).toBeGreaterThanOrEqual(0);
    expect(Number.isNaN(Date.parse(live.timestamp))).toBe(false);
  });

  it('returns 200 ready when all registered checks pass', async () => {
    const registry = new ReadinessRegistry();
    registry.register({
      name: 'stub_ok',
      check: async () => true,
    });

    const service = createHealthService({
      serviceVersion: '0.1.0',
      readinessRegistry: registry,
    });

    const result = await service.getReadiness();
    expect(result.httpStatus).toBe(200);
    expect(result.body.status).toBe('ready');
    expect(result.body.checks.every((check) => check.status === 'ok')).toBe(true);
  });

  it('returns 503 not_ready when a dependency check fails or throws', async () => {
    const registry = new ReadinessRegistry();
    registry.register({
      name: 'stub_throw',
      check: async () => {
        throw new Error('secret connection string leaked?');
      },
    });

    const service = createHealthService({
      serviceVersion: '0.1.0',
      readinessRegistry: registry,
    });

    const result = await service.getReadiness();
    expect(result.httpStatus).toBe(503);
    expect(result.body.status).toBe('not_ready');
    expect(JSON.stringify(result.body)).not.toContain('secret connection string');
  });

  it('returns 503 immediately when marked draining', async () => {
    const registry = new ReadinessRegistry();
    let checkCalled = false;
    registry.register({
      name: 'should_skip',
      check: async () => {
        checkCalled = true;
        return true;
      },
    });
    registry.markDraining();

    const service = createHealthService({
      serviceVersion: '0.1.0',
      readinessRegistry: registry,
    });

    const result = await service.getReadiness();
    expect(result.httpStatus).toBe(503);
    expect(result.body.status).toBe('not_ready');
    expect(checkCalled).toBe(false);
  });
});
