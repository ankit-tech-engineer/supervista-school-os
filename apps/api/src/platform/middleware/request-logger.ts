import type { RequestHandler } from 'express';
import type { Logger } from 'pino';

export function createRequestLoggerMiddleware(logger: Logger): RequestHandler {
  return (req, res, next) => {
    res.on('finish', () => {
      const requestId =
        typeof res.locals['requestId'] === 'string' ? res.locals['requestId'] : 'unknown';
      const startNs = res.locals['requestStartNs'];
      const durationMs =
        typeof startNs === 'bigint'
          ? Math.round((Number(process.hrtime.bigint() - startNs) / 1_000_000) * 100) / 100
          : undefined;

      const routePath = req.originalUrl.split('?')[0] ?? req.path;

      const payload: Record<string, unknown> = {
        requestId,
        method: req.method,
        route: routePath,
        status: res.statusCode,
      };
      if (durationMs !== undefined) {
        payload['durationMs'] = durationMs;
      }

      if (res.statusCode >= 500) {
        logger.error(payload, 'http_request_completed');
      } else if (res.statusCode >= 400) {
        logger.warn(payload, 'http_request_completed');
      } else {
        logger.info(payload, 'http_request_completed');
      }
    });

    next();
  };
}
