import { describe, expect, it } from 'vitest';
import {
  assertDevSeedAllowed,
  DEV_SEED_DEFAULTS,
  resolveDevSeedPassword,
} from '../src/scripts/seed-dev.js';

describe('seed-dev safety guards', () => {
  it('refuses to run when NODE_ENV=production', () => {
    expect(() => assertDevSeedAllowed({ NODE_ENV: 'production' })).toThrow(/production/i);
    expect(() => assertDevSeedAllowed({ NODE_ENV: 'PRODUCTION' })).toThrow(/production/i);
  });

  it('allows development and test environments', () => {
    expect(() => assertDevSeedAllowed({ NODE_ENV: 'development' })).not.toThrow();
    expect(() => assertDevSeedAllowed({ NODE_ENV: 'test' })).not.toThrow();
    expect(() => assertDevSeedAllowed({})).not.toThrow();
  });

  it('uses documented default password or validates custom DEV_SEED_PASSWORD', () => {
    expect(resolveDevSeedPassword({})).toBe(DEV_SEED_DEFAULTS.defaultPassword);
    expect(resolveDevSeedPassword({ DEV_SEED_PASSWORD: 'CustomLocalPassword!1' })).toBe(
      'CustomLocalPassword!1',
    );
    expect(() => resolveDevSeedPassword({ DEV_SEED_PASSWORD: 'short' })).toThrow(
      /at least 8 characters/i,
    );
  });
});
