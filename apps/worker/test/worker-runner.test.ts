import { describe, expect, it } from 'vitest';
import { parseWorkerEnv } from '../src/config/env.js';
import { createWorkerLogger } from '../src/logging/logger.js';
import { createWorkerRunner } from '../src/runtime/worker-runner.js';

describe('createWorkerRunner', () => {
  it('transitions idle -> running -> stopped cleanly and reports health', async () => {
    let started = false;
    let stopped = false;

    const env = parseWorkerEnv({
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      WORKER_HEARTBEAT_INTERVAL_MS: '100',
      WORKER_SHUTDOWN_TIMEOUT_MS: '1000',
    });
    const logger = createWorkerLogger({ level: 'silent', env: 'test' });

    const runner = createWorkerRunner({
      env,
      logger,
      healthChecks: [{ name: 'stub_broker', check: async () => true }],
      onStart: async () => {
        started = true;
      },
      onStop: async () => {
        stopped = true;
      },
    });

    expect(runner.getState()).toBe('idle');
    const idleHealth = await runner.getHealth();
    expect(idleHealth.healthy).toBe(false);

    await runner.start();
    await runner.start(); // idempotent
    expect(started).toBe(true);
    expect(runner.getState()).toBe('running');

    const runningHealth = await runner.getHealth();
    expect(runningHealth.healthy).toBe(true);
    expect(runningHealth.checks.every((check) => check.status === 'ok')).toBe(true);

    const stopOk = await runner.stop('SIGTERM');
    expect(stopOk).toBe(true);
    expect(stopped).toBe(true);
    expect(runner.getState()).toBe('stopped');
  });

  it('returns false when shutdown hook exceeds timeout', async () => {
    const env = parseWorkerEnv({
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      WORKER_SHUTDOWN_TIMEOUT_MS: '100',
    });
    const logger = createWorkerLogger({ level: 'silent', env: 'test' });

    const runner = createWorkerRunner({
      env,
      logger,
      onStop: async () => {
        await new Promise((resolve) => setTimeout(resolve, 300));
      },
    });

    await runner.start();
    const stopOk = await runner.stop('SIGTERM');
    expect(stopOk).toBe(false);
    expect(runner.getState()).toBe('stopped');
  });

  it('marks health unhealthy when a health check throws without leaking error details', async () => {
    const env = parseWorkerEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent' });
    const logger = createWorkerLogger({ level: 'silent', env: 'test' });

    const runner = createWorkerRunner({
      env,
      logger,
      healthChecks: [
        {
          name: 'broker',
          check: async () => {
            throw new Error('amqp://secret-password@host');
          },
        },
      ],
    });

    await runner.start();
    const health = await runner.getHealth();
    expect(health.healthy).toBe(false);
    expect(JSON.stringify(health)).not.toContain('secret-password');
    await runner.stop('manual');
  });
});
