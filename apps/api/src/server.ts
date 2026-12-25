import { createApp } from './app.js';
import { API_SERVICE_NAME } from './config/constants.js';
import { parseApiEnv } from './config/env.js';
import { createShutdownController } from './platform/http/shutdown.js';
import { createLogger } from './platform/logging/logger.js';

function startServer(): void {
  const env = parseApiEnv();
  const logger = createLogger({
    level: env.logLevel,
    env: env.nodeEnv,
    service: API_SERVICE_NAME,
  });

  const { app, readinessRegistry } = createApp({ env, logger });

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
