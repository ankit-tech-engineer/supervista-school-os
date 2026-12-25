import pino, { type DestinationStream, type Logger } from 'pino';
import { WORKER_SERVICE_NAME } from '../config/constants.js';

export const WORKER_REDACT_PATHS = [
  'authorization',
  'cookie',
  'password',
  'token',
  'accessToken',
  'refreshToken',
  'secret',
  'otp',
  'apiKey',
  '*.authorization',
  '*.cookie',
  '*.password',
  '*.token',
  '*.accessToken',
  '*.refreshToken',
  '*.secret',
  '*.otp',
  '*.apiKey',
] as const;

export type CreateWorkerLoggerOptions = {
  level: string;
  env: string;
  service?: string;
  destination?: DestinationStream;
};

export function createWorkerLogger(options: CreateWorkerLoggerOptions): Logger {
  const pinoOptions: pino.LoggerOptions = {
    level: options.level,
    base: {
      service: options.service ?? WORKER_SERVICE_NAME,
      env: options.env,
    },
    timestamp: pino.stdTimeFunctions.isoTime,
    formatters: {
      level(label) {
        return { level: label };
      },
    },
    redact: {
      paths: [...WORKER_REDACT_PATHS],
      censor: '[REDACTED]',
    },
  };

  if (options.destination !== undefined) {
    return pino(pinoOptions, options.destination);
  }

  return pino(pinoOptions);
}
