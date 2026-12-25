import type { ApiErrorDetail, ApiErrorEnvelope } from '@supervista/contracts';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { Logger } from 'pino';
import { ZodError } from 'zod';
import { AppError } from './app-error.js';

function getRequestId(res: Response): string {
  const id = res.locals['requestId'];
  return typeof id === 'string' && id.length > 0 ? id : 'unknown';
}

function buildErrorEnvelope(
  code: ApiErrorEnvelope['error']['code'],
  message: string,
  requestId: string,
  details: ApiErrorDetail[] = [],
): ApiErrorEnvelope {
  return {
    error: {
      code,
      message,
      requestId,
      details,
    },
  };
}

function hasStatusAndType(
  err: unknown,
): err is { status?: number; statusCode?: number; type?: string } {
  return typeof err === 'object' && err !== null;
}

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(
    new AppError({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} was not found.`,
    }),
  );
};

export function createErrorHandler(logger: Logger) {
  return (err: unknown, req: Request, res: Response, next: NextFunction): void => {
    if (res.headersSent) {
      next(err);
      return;
    }

    const requestId = getRequestId(res);

    if (err instanceof AppError) {
      const routePath = req.originalUrl.split('?')[0] ?? req.path;
      const logLevel = err.statusCode >= 500 ? 'error' : 'warn';
      const logPayload: Record<string, unknown> = {
        requestId,
        method: req.method,
        route: routePath,
        status: err.statusCode,
        code: err.code,
      };
      if (err.statusCode >= 500 || !err.isOperational) {
        logPayload['err'] = err;
      }

      logger[logLevel](logPayload, err.message);

      res
        .status(err.statusCode)
        .json(buildErrorEnvelope(err.code, err.message, requestId, err.details));
      return;
    }

    if (err instanceof ZodError) {
      const details: ApiErrorDetail[] = err.issues.map((issue) => {
        const detail: ApiErrorDetail = {
          message: issue.message,
          code: issue.code,
        };
        const field = issue.path.join('.');
        if (field.length > 0) {
          detail.field = field;
        }
        return detail;
      });

      logger.warn(
        {
          requestId,
          method: req.method,
          route: req.path,
          status: 400,
          code: 'VALIDATION_ERROR',
        },
        'Request validation failed.',
      );

      res
        .status(400)
        .json(
          buildErrorEnvelope('VALIDATION_ERROR', 'Invalid request payload.', requestId, details),
        );
      return;
    }

    if (hasStatusAndType(err)) {
      if (err.type === 'entity.too.large' || err.status === 413 || err.statusCode === 413) {
        logger.warn(
          {
            requestId,
            method: req.method,
            route: req.path,
            status: 413,
            code: 'PAYLOAD_TOO_LARGE',
          },
          'Request payload exceeded size limit.',
        );

        res
          .status(413)
          .json(
            buildErrorEnvelope(
              'PAYLOAD_TOO_LARGE',
              'Request body exceeds the maximum allowed size.',
              requestId,
            ),
          );
        return;
      }

      if (err.type === 'entity.parse.failed' || err.status === 400 || err.statusCode === 400) {
        logger.warn(
          {
            requestId,
            method: req.method,
            route: req.path,
            status: 400,
            code: 'BAD_REQUEST',
          },
          'Malformed JSON request body.',
        );

        res
          .status(400)
          .json(buildErrorEnvelope('BAD_REQUEST', 'Malformed JSON request body.', requestId));
        return;
      }
    }

    logger.error(
      {
        requestId,
        method: req.method,
        route: req.path,
        status: 500,
        code: 'INTERNAL_ERROR',
        err,
      },
      'Unhandled application error.',
    );

    res
      .status(500)
      .json(buildErrorEnvelope('INTERNAL_ERROR', 'An unexpected error occurred.', requestId));
  };
}
