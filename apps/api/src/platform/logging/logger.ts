import pino, { type DestinationStream, type Logger } from 'pino';
import { API_SERVICE_NAME } from '../../config/constants.js';

export const REDACT_PATHS = [
  'authorization',
  'cookie',
  'password',
  'passwordHash',
  'token',
  'tokenHash',
  'accessToken',
  'refreshToken',
  'secret',
  'pepper',
  'jwt',
  'otp',
  'otpCode',
  'code',
  'codeHash',
  'apiKey',
  '*.authorization',
  '*.cookie',
  '*.password',
  '*.passwordHash',
  '*.token',
  '*.tokenHash',
  '*.accessToken',
  '*.refreshToken',
  '*.secret',
  '*.pepper',
  '*.jwt',
  '*.otp',
  '*.otpCode',
  '*.code',
  '*.codeHash',
  '*.apiKey',
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
] as const;

export type CreateLoggerOptions = {
  level: string;
  env: string;
  service?: string;
  destination?: DestinationStream;
};

export function createLogger(options: CreateLoggerOptions): Logger {
  const pinoOptions: pino.LoggerOptions = {
    level: options.level,
    base: {
      service: options.service ?? API_SERVICE_NAME,
      env: options.env,
    },
    timestamp: pino.stdTimeFunctions.isoTime,
    formatters: {
      level(label) {
        return { level: label };
      },
    },
    redact: {
      paths: [...REDACT_PATHS],
      censor: '[REDACTED]',
    },
  };

  if (options.destination !== undefined) {
    return pino(pinoOptions, options.destination);
  }

  return pino(pinoOptions);
}
