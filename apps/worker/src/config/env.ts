import { z } from 'zod';
import {
  DEFAULT_HEARTBEAT_INTERVAL_MS,
  DEFAULT_SHUTDOWN_TIMEOUT_MS,
  DEFAULT_WORKER_VERSION,
} from './constants.js';

const NODE_ENVS = ['development', 'test', 'production'] as const;
const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

const RawWorkerEnvSchema = z.object({
  NODE_ENV: z.enum(NODE_ENVS).default('development'),
  LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
  SERVICE_VERSION: z.string().trim().min(1).default(DEFAULT_WORKER_VERSION),
  WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(100).default(1),
  WORKER_HEARTBEAT_INTERVAL_MS: z.coerce
    .number()
    .int()
    .min(100)
    .max(300_000)
    .default(DEFAULT_HEARTBEAT_INTERVAL_MS),
  WORKER_SHUTDOWN_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(100)
    .max(120_000)
    .default(DEFAULT_SHUTDOWN_TIMEOUT_MS),
});

export type WorkerEnv = {
  nodeEnv: (typeof NODE_ENVS)[number];
  logLevel: (typeof LOG_LEVELS)[number];
  serviceVersion: string;
  concurrency: number;
  heartbeatIntervalMs: number;
  shutdownTimeoutMs: number;
};

export function parseWorkerEnv(source: NodeJS.ProcessEnv = process.env): WorkerEnv {
  const result = RawWorkerEnvSchema.safeParse(source);
  if (!result.success) {
    // Only emit field names and validation reasons, never raw env values (secrets safety).
    const invalidFields = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid worker environment configuration: ${invalidFields}`);
  }

  const parsed = result.data;
  return {
    nodeEnv: parsed.NODE_ENV,
    logLevel: parsed.LOG_LEVEL,
    serviceVersion: parsed.SERVICE_VERSION,
    concurrency: parsed.WORKER_CONCURRENCY,
    heartbeatIntervalMs: parsed.WORKER_HEARTBEAT_INTERVAL_MS,
    shutdownTimeoutMs: parsed.WORKER_SHUTDOWN_TIMEOUT_MS,
  };
}
