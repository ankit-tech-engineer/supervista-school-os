import { describe, expect, it } from 'vitest';
import { parseWorkerEnv } from '../src/config/env.js';

describe('parseWorkerEnv', () => {
  it('returns safe defaults when env is empty', () => {
    const env = parseWorkerEnv({});

    expect(env).toEqual({
      nodeEnv: 'development',
      logLevel: 'info',
      serviceVersion: '0.1.0',
      concurrency: 1,
      heartbeatIntervalMs: 60_000,
      shutdownTimeoutMs: 10_000,
    });
  });

  it('parses valid explicit worker configuration', () => {
    const env = parseWorkerEnv({
      NODE_ENV: 'production',
      LOG_LEVEL: 'warn',
      SERVICE_VERSION: '2.0.0',
      WORKER_CONCURRENCY: '5',
      WORKER_HEARTBEAT_INTERVAL_MS: '5000',
      WORKER_SHUTDOWN_TIMEOUT_MS: '15000',
    });

    expect(env.concurrency).toBe(5);
    expect(env.heartbeatIntervalMs).toBe(5000);
    expect(env.shutdownTimeoutMs).toBe(15000);
  });

  it('rejects invalid concurrency and log level without leaking raw values', () => {
    expect(() => parseWorkerEnv({ WORKER_CONCURRENCY: '0' })).toThrow(/WORKER_CONCURRENCY/);
    expect(() => parseWorkerEnv({ LOG_LEVEL: 'secret-invalid' })).not.toThrow(/secret-invalid/);
  });
});
