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

const RawAuthEnvSchema = z.object({
  AUTH_JWT_SECRET: z
    .string()
    .refine((val) => Buffer.byteLength(val, 'utf8') >= 32, 'Must be at least 32 bytes long'),
  AUTH_JWT_ISSUER: z.string().trim().min(1).default('supervista-school-os'),
  AUTH_JWT_AUDIENCE: z.string().trim().min(1).default('supervista-api'),
  AUTH_ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
  AUTH_REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  AUTH_OTP_PEPPER: z
    .string()
    .refine((val) => Buffer.byteLength(val, 'utf8') >= 32, 'Must be at least 32 bytes long'),
  AUTH_OTP_TTL_SECONDS: z.coerce.number().int().min(60).max(1800).default(300),
  AUTH_OTP_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
  AUTH_MAX_FAILED_LOGINS: z.coerce.number().int().min(1).max(20).default(5),
  AUTH_LOCKOUT_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
  AUTH_COOKIE_SECURE: z.enum(['true', 'false']).optional(),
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

export type AuthEnv = {
  jwtSecret: string;
  jwtIssuer: string;
  jwtAudience: string;
  accessTokenTtlSeconds: number;
  refreshTokenTtlDays: number;
  otpPepper: string;
  otpTtlSeconds: number;
  otpMaxAttempts: number;
  maxFailedLogins: number;
  lockoutMinutes: number;
  cookieSecure: boolean;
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

export function parseAuthEnv(
  source: NodeJS.ProcessEnv = process.env,
  nodeEnv: ApiEnv['nodeEnv'] = 'development',
): AuthEnv {
  const result = RawAuthEnvSchema.safeParse(source);
  if (!result.success) {
    const invalidFields = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid auth environment configuration: ${invalidFields}`);
  }

  const parsed = result.data;
  return {
    jwtSecret: parsed.AUTH_JWT_SECRET,
    jwtIssuer: parsed.AUTH_JWT_ISSUER,
    jwtAudience: parsed.AUTH_JWT_AUDIENCE,
    accessTokenTtlSeconds: parsed.AUTH_ACCESS_TOKEN_TTL_SECONDS,
    refreshTokenTtlDays: parsed.AUTH_REFRESH_TOKEN_TTL_DAYS,
    otpPepper: parsed.AUTH_OTP_PEPPER,
    otpTtlSeconds: parsed.AUTH_OTP_TTL_SECONDS,
    otpMaxAttempts: parsed.AUTH_OTP_MAX_ATTEMPTS,
    maxFailedLogins: parsed.AUTH_MAX_FAILED_LOGINS,
    lockoutMinutes: parsed.AUTH_LOCKOUT_MINUTES,
    cookieSecure:
      parsed.AUTH_COOKIE_SECURE !== undefined
        ? parsed.AUTH_COOKIE_SECURE === 'true'
        : nodeEnv === 'production',
  };
}
