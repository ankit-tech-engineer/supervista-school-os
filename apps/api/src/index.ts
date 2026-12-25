import { SERVICE_HEALTH_STATUS, type ServiceHealth } from '@supervista/contracts';
import { API_SERVICE_NAME } from './config/constants.js';

export { createApp, type ApiApplication, type CreateAppOptions } from './app.js';
export { parseApiEnv, type ApiEnv } from './config/env.js';
export { AppError, type AppErrorOptions } from './platform/errors/app-error.js';
export { ReadinessRegistry, type ReadinessCheck } from './platform/http/readiness.js';
export { createLogger, REDACT_PATHS, type CreateLoggerOptions } from './platform/logging/logger.js';

export function getApiStatus(): ServiceHealth {
  return { service: API_SERVICE_NAME, status: SERVICE_HEALTH_STATUS };
}
