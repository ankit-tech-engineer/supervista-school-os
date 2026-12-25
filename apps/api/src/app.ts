import express, { type Express } from 'express';
import type { Logger } from 'pino';
import { API_PREFIX, API_SERVICE_NAME } from './config/constants.js';
import type { ApiEnv } from './config/env.js';
import { createHealthRouter } from './modules/health/health.routes.js';
import { createHealthService } from './modules/health/health.service.js';
import { createErrorHandler, notFoundHandler } from './platform/errors/error-handler.js';
import { ReadinessRegistry } from './platform/http/readiness.js';
import { createLogger } from './platform/logging/logger.js';
import { requestContextMiddleware } from './platform/middleware/request-context.js';
import { createRequestLoggerMiddleware } from './platform/middleware/request-logger.js';
import { createSecurityMiddleware } from './platform/security/headers.js';

export type CreateAppOptions = {
  env: ApiEnv;
  logger?: Logger;
  readinessRegistry?: ReadinessRegistry;
  configureRoutes?: (apiRouter: express.Router) => void;
};

export type ApiApplication = {
  app: Express;
  logger: Logger;
  readinessRegistry: ReadinessRegistry;
};

export function createApp(options: CreateAppOptions): ApiApplication {
  const logger =
    options.logger ??
    createLogger({
      level: options.env.logLevel,
      env: options.env.nodeEnv,
      service: API_SERVICE_NAME,
    });

  const readinessRegistry = options.readinessRegistry ?? new ReadinessRegistry();
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', options.env.trustProxy > 0 ? options.env.trustProxy : false);

  app.use(requestContextMiddleware);
  app.use(createRequestLoggerMiddleware(logger));
  app.use(...createSecurityMiddleware(options.env.corsOrigins));
  app.use(express.json({ limit: options.env.requestBodyLimit }));

  const healthService = createHealthService({
    serviceVersion: options.env.serviceVersion,
    readinessRegistry,
  });

  const apiRouter = express.Router();
  apiRouter.use('/health', createHealthRouter(healthService));

  if (options.configureRoutes !== undefined) {
    options.configureRoutes(apiRouter);
  }

  app.use(API_PREFIX, apiRouter);
  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));

  return { app, logger, readinessRegistry };
}
