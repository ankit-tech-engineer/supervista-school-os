import {
  closeDbPool,
  createDatabaseReadinessCheck,
  createDbPool,
  createRuntimeDb,
  parseRuntimeDbEnv,
} from '@supervista/database';
import { createApp } from './app.js';
import { API_SERVICE_NAME } from './config/constants.js';
import { parseApiEnv, parseAuthEnv } from './config/env.js';
import { createIdentityController } from './modules/identity/identity.controller.js';
import { createNoopDevOtpProvider } from './modules/identity/identity.otp-provider.js';
import { createDrizzleIdentityRepository } from './modules/identity/identity.repository.js';
import { createIdentityRouter } from './modules/identity/identity.routes.js';
import { createIdentityService } from './modules/identity/identity.service.js';
import { createTenancyController } from './modules/tenancy/tenancy.controller.js';
import { createDrizzleTenancyRepository } from './modules/tenancy/tenancy.repository.js';
import { createTenancyRoutes } from './modules/tenancy/tenancy.routes.js';
import { createTenancyService } from './modules/tenancy/tenancy.service.js';
import { ReadinessRegistry } from './platform/http/readiness.js';
import { createShutdownController } from './platform/http/shutdown.js';
import { createLogger } from './platform/logging/logger.js';
import { InMemoryRateLimiter } from './platform/middleware/rate-limit.js';
import { createRequireAuthMiddleware } from './platform/middleware/require-auth.js';

function startServer(): void {
  const env = parseApiEnv();
  const logger = createLogger({
    level: env.logLevel,
    env: env.nodeEnv,
    service: API_SERVICE_NAME,
  });

  const readinessRegistry = new ReadinessRegistry();
  let onShutdown: (() => Promise<void>) | undefined;
  let configureRoutes: Parameters<typeof createApp>[0]['configureRoutes'];

  // Opt-in database and identity module wiring when DATABASE_URL is configured.
  if (process.env['DATABASE_URL'] !== undefined && process.env['DATABASE_URL'].trim().length > 0) {
    const dbConfig = parseRuntimeDbEnv(process.env);
    const authEnv = parseAuthEnv(process.env, env.nodeEnv);
    const pool = createDbPool(dbConfig);
    const db = createRuntimeDb(pool);

    readinessRegistry.register(createDatabaseReadinessCheck(pool));
    onShutdown = () => closeDbPool(pool);

    const repository = createDrizzleIdentityRepository(db);
    const otpProvider = createNoopDevOtpProvider({ nodeEnv: env.nodeEnv, logger });
    const service = createIdentityService({ repository, otpProvider, authEnv, logger });
    const controller = createIdentityController({
      service,
      cookieSecure: authEnv.cookieSecure,
      corsOrigins: env.corsOrigins,
    });
    const requireAuth = createRequireAuthMiddleware({
      secret: authEnv.jwtSecret,
      issuer: authEnv.jwtIssuer,
      audience: authEnv.jwtAudience,
    });
    const rateLimiter = new InMemoryRateLimiter();
    const tenancyRepository = createDrizzleTenancyRepository(db);
    const tenancyService = createTenancyService({
      tenancyRepository,
      identityRepository: repository,
      authEnv,
    });
    const tenancyController = createTenancyController(tenancyService);
    const tenancyRoutes = createTenancyRoutes({ controller: tenancyController, requireAuth });

    configureRoutes = (apiRouter) => {
      apiRouter.use('/auth', createIdentityRouter({ controller, requireAuth, rateLimiter }));
      apiRouter.use('/me', tenancyRoutes.meRouter);
      apiRouter.use('/context', tenancyRoutes.contextRouter);
      apiRouter.use('/organizations', tenancyRoutes.organizationsRouter);
    };

    logger.info('api_database_and_identity_enabled');
  }

  const { app } = createApp({
    env,
    logger,
    readinessRegistry,
    ...(configureRoutes !== undefined ? { configureRoutes } : {}),
  });

  const server = app.listen(env.port, env.host, () => {
    logger.info(
      {
        host: env.host,
        port: env.port,
        version: env.serviceVersion,
      },
      'api_server_started',
    );
  });

  server.on('error', (err) => {
    logger.fatal({ err }, 'api_server_listen_failed');
    process.exit(1);
  });

  const controller = createShutdownController({
    server,
    readinessRegistry,
    logger,
    timeoutMs: env.shutdownTimeoutMs,
    ...(onShutdown !== undefined ? { onShutdown } : {}),
  });

  const handleSignal = (signal: NodeJS.Signals): void => {
    void controller.shutdown(signal).then((clean) => {
      process.exit(clean ? 0 : 1);
    });
  };

  process.once('SIGINT', handleSignal);
  process.once('SIGTERM', handleSignal);

  process.once('unhandledRejection', (reason) => {
    logger.fatal({ err: reason }, 'api_unhandled_rejection');
    void controller.shutdown('unhandledRejection').finally(() => {
      process.exit(1);
    });
  });

  process.once('uncaughtException', (err) => {
    logger.fatal({ err }, 'api_uncaught_exception');
    void controller.shutdown('uncaughtException').finally(() => {
      process.exit(1);
    });
  });
}

startServer();
