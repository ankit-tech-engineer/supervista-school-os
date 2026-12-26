import {
  verifyAccessToken,
  type AccessTokenConfig,
  type AccessTokenPayload,
} from '@supervista/auth';
import type { RequestHandler, Response } from 'express';
import { AppError } from '../errors/app-error.js';

export type AuthPrincipal = AccessTokenPayload;

export function getAuthPrincipal(res: Response): AuthPrincipal {
  const principal = res.locals['auth'];
  if (
    typeof principal === 'object' &&
    principal !== null &&
    typeof (principal as AuthPrincipal).userId === 'string' &&
    typeof (principal as AuthPrincipal).sessionId === 'string'
  ) {
    return principal as AuthPrincipal;
  }

  throw new AppError({
    statusCode: 401,
    code: 'UNAUTHORIZED',
    message: 'Authentication is required.',
  });
}

export function createRequireAuthMiddleware(
  config: Pick<AccessTokenConfig, 'secret' | 'issuer' | 'audience'>,
): RequestHandler {
  return async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      next(
        new AppError({
          statusCode: 401,
          code: 'UNAUTHORIZED',
          message: 'A valid Bearer access token is required.',
        }),
      );
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (token.length === 0) {
      next(
        new AppError({
          statusCode: 401,
          code: 'UNAUTHORIZED',
          message: 'A valid Bearer access token is required.',
        }),
      );
      return;
    }

    try {
      const payload = await verifyAccessToken(token, config);
      res.locals['auth'] = payload;
      next();
    } catch {
      next(
        new AppError({
          statusCode: 401,
          code: 'UNAUTHORIZED',
          message: 'Access token is invalid or expired.',
        }),
      );
    }
  };
}
