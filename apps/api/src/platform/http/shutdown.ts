import type { Server } from 'node:http';
import type { Logger } from 'pino';
import type { ReadinessRegistry } from './readiness.js';

export type ShutdownController = {
  shutdown: (signal: string) => Promise<boolean>;
  isShuttingDown: () => boolean;
};

export function createShutdownController(options: {
  server: Server;
  readinessRegistry: ReadinessRegistry;
  logger: Logger;
  timeoutMs: number;
  onShutdown?: () => Promise<void>;
}): ShutdownController {
  let activePromise: Promise<boolean> | undefined;

  const shutdown = (signal: string): Promise<boolean> => {
    if (activePromise !== undefined) {
      return activePromise;
    }

    activePromise = (async () => {
      options.readinessRegistry.markDraining();
      options.logger.info({ signal }, 'api_shutdown_started');

      let timer: NodeJS.Timeout | undefined;
      let timedOut = false;

      const timeoutPromise = new Promise<void>((resolve) => {
        timer = setTimeout(() => {
          timedOut = true;
          resolve();
        }, options.timeoutMs);
        timer.unref();
      });

      const closePromise = (async () => {
        await new Promise<void>((resolve, reject) => {
          options.server.close((err) => {
            if (err !== undefined && err !== null) {
              reject(err);
              return;
            }
            resolve();
          });
        });

        if (options.onShutdown !== undefined) {
          await options.onShutdown();
        }
      })();

      try {
        await Promise.race([closePromise, timeoutPromise]);
      } catch (err) {
        options.logger.error({ signal, err }, 'api_shutdown_error');
        return false;
      } finally {
        if (timer !== undefined) {
          clearTimeout(timer);
        }
      }

      if (timedOut) {
        options.logger.error(
          { signal, timeoutMs: options.timeoutMs },
          'api_shutdown_timeout_exceeded',
        );
        return false;
      }

      options.logger.info({ signal }, 'api_shutdown_completed');
      return true;
    })();

    return activePromise;
  };

  return {
    shutdown,
    isShuttingDown: () => activePromise !== undefined,
  };
}
