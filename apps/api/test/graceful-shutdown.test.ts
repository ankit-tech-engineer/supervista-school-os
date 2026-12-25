import { createServer } from 'node:http';
import { describe, expect, it } from 'vitest';
import { ReadinessRegistry } from '../src/platform/http/readiness.js';
import { createShutdownController } from '../src/platform/http/shutdown.js';
import { createLogger } from '../src/platform/logging/logger.js';

describe('createShutdownController', () => {
  it('marks registry draining, runs cleanup hook, and closes the server cleanly', async () => {
    const server = createServer((_req, res) => {
      res.writeHead(200);
      res.end('ok');
    });

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });

    const registry = new ReadinessRegistry();
    const logger = createLogger({ level: 'silent', env: 'test' });
    let cleanedUp = false;

    const controller = createShutdownController({
      server,
      readinessRegistry: registry,
      logger,
      timeoutMs: 2000,
      onShutdown: async () => {
        cleanedUp = true;
      },
    });

    const first = controller.shutdown('SIGTERM');
    const second = controller.shutdown('SIGINT');

    expect(controller.isShuttingDown()).toBe(true);
    expect(registry.isDraining()).toBe(true);

    const [firstResult, secondResult] = await Promise.all([first, second]);
    expect(firstResult).toBe(true);
    expect(secondResult).toBe(true);
    expect(cleanedUp).toBe(true);
    expect(server.listening).toBe(false);
  });

  it('returns false when shutdown hook exceeds timeout', async () => {
    const server = createServer();
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });

    const registry = new ReadinessRegistry();
    const logger = createLogger({ level: 'silent', env: 'test' });

    const controller = createShutdownController({
      server,
      readinessRegistry: registry,
      logger,
      timeoutMs: 50,
      onShutdown: async () => {
        await new Promise((resolve) => setTimeout(resolve, 250));
      },
    });

    const result = await controller.shutdown('SIGTERM');
    expect(result).toBe(false);
  });
});
