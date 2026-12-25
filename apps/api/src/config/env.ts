import { z } from 'zod';
import { DEFAULT_API_VERSION } from './constants.js';

const NODE_ENVS = ['development', 'test', 'production'] as const;
const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

function parseOriginList(raw: string): string[] {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return [];
  }

  return trimmed
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

function isValidHttpOrigin(value: string): boolean {
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      parsed.pathname === '/' &&
      parsed.search === '' &&
      parsed.hash === ''
    );
  } catch {
    return false;
  }
}

const RawApiEnvSchema = z.object({
  NODE_ENV: z.enum(NODE_ENVS).default('development'),
  LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
  SERVICE_VERSION: z.string().trim().min(1).default(DEFAULT_API_VERSION),
  API_HOST: z.string().trim().min(1).default('0.0.0.0'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  CORS_ORIGINS: z.string().default(''),
  REQUEST_BODY_LIMIT: z
    .string()
    .trim()
    .regex(/^\d+(b|kb|mb)$/i, 'Must be a byte size such as 512kb or 1mb')
    .default('1mb'),
  SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().min(100).max(120_000).default(10_000),
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),
});

export type ApiEnv = {
  nodeEnv: (typeof NODE_ENVS)[number];
  logLevel: (typeof LOG_LEVELS)[number];
  serviceVersion: string;
  host: string;
  port: number;
  corsOrigins: string[];
  requestBodyLimit: string;
  shutdownTimeoutMs: number;
  trustProxy: number;
};

export function parseApiEnv(source: NodeJS.ProcessEnv = process.env): ApiEnv {
  const result = RawApiEnvSchema.safeParse(source);
  if (!result.success) {
    // Only emit field names and validation reasons, never raw env values (secrets safety).
    const invalidFields = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid API environment configuration: ${invalidFields}`);
  }

  const parsed = result.data;
  const corsOrigins = parseOriginList(parsed.CORS_ORIGINS);
  const invalidOrigin = corsOrigins.find((origin) => !isValidHttpOrigin(origin));
  if (invalidOrigin !== undefined) {
    throw new Error(
      'Invalid API environment configuration: CORS_ORIGINS must contain valid http/https origins without paths',
    );
  }

  return {
    nodeEnv: parsed.NODE_ENV,
    logLevel: parsed.LOG_LEVEL,
    serviceVersion: parsed.SERVICE_VERSION,
    host: parsed.API_HOST,
    port: parsed.API_PORT,
    corsOrigins,
    requestBodyLimit: parsed.REQUEST_BODY_LIMIT,
    shutdownTimeoutMs: parsed.SHUTDOWN_TIMEOUT_MS,
    trustProxy: parsed.TRUST_PROXY,
  };
}
