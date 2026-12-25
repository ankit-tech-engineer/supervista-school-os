import type { ReadinessCheckResult } from '@supervista/contracts';
import type { Logger } from 'pino';
import type { WorkerEnv } from '../config/env.js';
import type { WorkerHealthCheck, WorkerHealthSnapshot, WorkerState } from './lifecycle.js';

export type WorkerRunnerOptions = {
  env: WorkerEnv;
  logger: Logger;
  healthChecks?: WorkerHealthCheck[];
  onStart?: () => Promise<void>;
  onStop?: () => Promise<void>;
};

export type WorkerRunner = {
  start: () => Promise<void>;
  stop: (signal?: string) => Promise<boolean>;
  getState: () => WorkerState;
  getHealth: () => Promise<WorkerHealthSnapshot>;
};

export function createWorkerRunner(options: WorkerRunnerOptions): WorkerRunner {
  let state: WorkerState = 'idle';
  let heartbeatTimer: NodeJS.Timeout | undefined;
  let stopPromise: Promise<boolean> | undefined;

  const clearHeartbeat = (): void => {
    if (heartbeatTimer !== undefined) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = undefined;
    }
  };

  return {
    async start(): Promise<void> {
      if (state === 'starting' || state === 'running') {
        return;
      }

      if (state === 'stopping') {
        throw new Error('Cannot start worker while shutdown is in progress.');
      }

      state = 'starting';
      options.logger.info(
        {
          version: options.env.serviceVersion,
          concurrency: options.env.concurrency,
        },
        'worker_starting',
      );

      if (options.onStart !== undefined) {
        await options.onStart();
      }

      state = 'running';
      heartbeatTimer = setInterval(() => {
        if (state === 'running') {
          options.logger.debug({ state, concurrency: options.env.concurrency }, 'worker_heartbeat');
        }
      }, options.env.heartbeatIntervalMs);

      options.logger.info({ state }, 'worker_started');
    },

    stop(signal = 'manual'): Promise<boolean> {
      if (stopPromise !== undefined) {
        return stopPromise;
      }

      if (state === 'idle' || state === 'stopped') {
        state = 'stopped';
        return Promise.resolve(true);
      }

      stopPromise = (async () => {
        state = 'stopping';
        clearHeartbeat();
        options.logger.info({ signal }, 'worker_stopping');

        let timer: NodeJS.Timeout | undefined;
        let timedOut = false;

        const timeoutPromise = new Promise<void>((resolve) => {
          timer = setTimeout(() => {
            timedOut = true;
            resolve();
          }, options.env.shutdownTimeoutMs);
          timer.unref();
        });

        const cleanupPromise = (async () => {
          if (options.onStop !== undefined) {
            await options.onStop();
          }
        })();

        try {
          await Promise.race([cleanupPromise, timeoutPromise]);
        } catch (err) {
          options.logger.error({ signal, err }, 'worker_shutdown_error');
          state = 'stopped';
          return false;
        } finally {
          if (timer !== undefined) {
            clearTimeout(timer);
          }
        }

        state = 'stopped';
        if (timedOut) {
          options.logger.error(
            { signal, timeoutMs: options.env.shutdownTimeoutMs },
            'worker_shutdown_timeout_exceeded',
          );
          return false;
        }

        options.logger.info({ signal }, 'worker_stopped');
        return true;
      })();

      return stopPromise;
    },

    getState(): WorkerState {
      return state;
    },

    async getHealth(): Promise<WorkerHealthSnapshot> {
      const checks: ReadinessCheckResult[] = [
        {
          name: 'worker_process',
          status: state === 'running' ? 'ok' : 'fail',
        },
      ];

      if (options.healthChecks !== undefined && options.healthChecks.length > 0) {
        const extra = await Promise.all(
          options.healthChecks.map(async (hc): Promise<ReadinessCheckResult> => {
            const start = performance.now();
            try {
              const ok = await hc.check();
              return {
                name: hc.name,
                status: ok ? 'ok' : 'fail',
                latencyMs: Math.round((performance.now() - start) * 100) / 100,
              };
            } catch {
              return {
                name: hc.name,
                status: 'fail',
                latencyMs: Math.round((performance.now() - start) * 100) / 100,
              };
            }
          }),
        );
        checks.push(...extra);
      }

      const healthy = checks.every((c) => c.status === 'ok');
      return { state, healthy, checks };
    },
  };
}
