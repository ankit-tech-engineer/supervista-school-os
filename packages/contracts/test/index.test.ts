import { describe, expect, expectTypeOf, it } from 'vitest';
import { SERVICE_HEALTH_STATUS, isServiceHealth, type ServiceHealth } from '../src/index.js';

describe('contracts service health', () => {
  it('exposes the scaffold-ready status constant', () => {
    expect(SERVICE_HEALTH_STATUS).toBe('scaffold-ready');
  });

  it('accepts valid ServiceHealth payloads', () => {
    const payload = {
      service: 'supervista-api',
      status: SERVICE_HEALTH_STATUS,
    };

    expect(isServiceHealth(payload)).toBe(true);
    expectTypeOf(payload).toMatchTypeOf<ServiceHealth>();
  });

  it('rejects null, primitives, and arrays', () => {
    expect(isServiceHealth(null)).toBe(false);
    expect(isServiceHealth(undefined)).toBe(false);
    expect(isServiceHealth('supervista-api')).toBe(false);
    expect(isServiceHealth(42)).toBe(false);
    expect(isServiceHealth([])).toBe(false);
  });

  it('rejects payloads with missing, blank, or invalid fields', () => {
    expect(isServiceHealth({})).toBe(false);
    expect(isServiceHealth({ service: '', status: SERVICE_HEALTH_STATUS })).toBe(false);
    expect(isServiceHealth({ service: '   ', status: SERVICE_HEALTH_STATUS })).toBe(false);
    expect(isServiceHealth({ service: 123, status: SERVICE_HEALTH_STATUS })).toBe(false);
    expect(isServiceHealth({ service: 'supervista-api', status: 'unknown' })).toBe(false);
    expect(isServiceHealth({ service: 'supervista-api' })).toBe(false);
  });
});
