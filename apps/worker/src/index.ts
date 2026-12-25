import { SERVICE_HEALTH_STATUS, type ServiceHealth } from '@supervista/contracts';
import { WORKER_SERVICE_NAME } from './config/constants.js';
import { parseWorkerEnv } from './config/env.js';
import { createWorkerLogger } from './logging/logger.js';
import { createWorkerRunner } from './runtime/worker-runner.js';

export { parseWorkerEnv, type WorkerEnv } from './config/env.js';
export { createWorkerLogger, WORKER_REDACT_PATHS } from './logging/logger.js';
export {
  createWorkerRunner,
  type WorkerRunner,
  type WorkerRunnerOptions,
} from './runtime/worker-runner.js';
export type { WorkerHealthCheck, WorkerHealthSnapshot, WorkerState } from './runtime/lifecycle.js';

export function getWorkerStatus(): ServiceHealth {
  return { service: WORKER_SERVICE_NAME, status: SERVICE_HEALTH_STATUS };
}

export function startWorkerProcess(): void {
  const env = parseWorkerEnv();
  const logger = createWorkerLogger({
    level: env.logLevel,
    env: env.nodeEnv,
    service: WORKER_SERVICE_NAME,
  });

  const runner = createWorkerRunner({ env, logger });

  const handleSignal = (signal: NodeJS.Signals): void => {
    void runner.stop(signal).then((clean) => {
      process.exit(clean ? 0 : 1);
    });
  };

  process.once('SIGINT', handleSignal);
  process.once('SIGTERM', handleSignal);

  process.once('unhandledRejection', (reason) => {
    logger.fatal({ err: reason }, 'worker_unhandled_rejection');
    void runner.stop('unhandledRejection').finally(() => {
      process.exit(1);
    });
  });

  process.once('uncaughtException', (err) => {
    logger.fatal({ err }, 'worker_uncaught_exception');
    void runner.stop('uncaughtException').finally(() => {
      process.exit(1);
    });
  });

  void runner.start().catch((err: unknown) => {
    logger.fatal({ err }, 'worker_start_failed');
    process.exit(1);
  });
}

if (process.env['NODE_ENV'] !== 'test' && process.argv[1]?.endsWith('index.js') === true) {
  startWorkerProcess();
} else if (process.env['NODE_ENV'] !== 'test' && process.argv[1]?.endsWith('index.ts') === true) {
  startWorkerProcess();
}
