import type { Request, RequestHandler, Response } from 'express';
import { AppError } from '../../platform/errors/app-error.js';
import { getAuthPrincipal } from '../../platform/middleware/require-auth.js';
import {
  parseCookieHeader,
  REFRESH_COOKIE_NAME,
  serializeClearRefreshCookie,
  serializeRefreshCookie,
} from './identity.cookies.js';
import {
  LoginRequestSchema,
  LogoutRequestSchema,
  OtpRequestSchema,
  OtpVerifyRequestSchema,
  RefreshRequestSchema,
} from './identity.schema.js';
import type { IdentityService, IssuedAuthSession } from './identity.service.js';
import type { RequestMeta } from './identity.types.js';

function getRequestMeta(req: Request, deviceName?: string): RequestMeta {
  const userAgent = req.headers['user-agent'];
  return {
    deviceName: deviceName !== undefined ? deviceName.trim() : null,
    userAgent: typeof userAgent === 'string' ? userAgent.slice(0, 512) : null,
    ipAddress: req.ip ?? null,
  };
}

function assertAllowedOriginIfCookieUsed(
  req: Request,
  usedCookie: boolean,
  corsOrigins: string[],
): void {
  if (!usedCookie) {
    return;
  }
  const origin = req.headers.origin;
  if (typeof origin !== 'string' || origin.length === 0) {
    // Non-browser clients / same-origin probes without Origin header may still pass.
    return;
  }
  if (!corsOrigins.includes(origin)) {
    throw new AppError({
      statusCode: 401,
      code: 'UNAUTHORIZED',
      message: 'Origin is not permitted for cookie-based authentication.',
    });
  }
}

export function createIdentityController(options: {
  service: IdentityService;
  cookieSecure: boolean;
  corsOrigins: string[];
}): {
  login: RequestHandler;
  refresh: RequestHandler;
  logout: RequestHandler;
  logoutAll: RequestHandler;
  listSessions: RequestHandler;
  requestOtp: RequestHandler;
  verifyOtp: RequestHandler;
} {
  const { service, cookieSecure, corsOrigins } = options;

  function attachRefreshSession(res: Response, issued: IssuedAuthSession) {
    res.setHeader(
      'Set-Cookie',
      serializeRefreshCookie(issued.rawRefreshToken, {
        maxAgeSeconds: issued.refreshMaxAgeSeconds,
        secure: cookieSecure,
      }),
    );
    return {
      ...issued.response,
      refreshToken: issued.rawRefreshToken,
    };
  }

  return {
    async login(req, res) {
      const body = LoginRequestSchema.parse(req.body);
      const issued = await service.login({
        identifier: body.identifier,
        password: body.password,
        meta: getRequestMeta(req, body.deviceName),
      });

      res.status(200).json(attachRefreshSession(res, issued));
    },

    async refresh(req, res) {
      const body = RefreshRequestSchema.parse(req.body ?? {});
      const cookieToken = parseCookieHeader(req.headers.cookie, REFRESH_COOKIE_NAME);
      const usedCookie = body.refreshToken === undefined && cookieToken !== undefined;
      assertAllowedOriginIfCookieUsed(req, usedCookie, corsOrigins);

      const rawRefreshToken = body.refreshToken ?? cookieToken ?? '';
      const issued = await service.refresh({
        rawRefreshToken,
        meta: getRequestMeta(req),
      });

      res.status(200).json(attachRefreshSession(res, issued));
    },

    async logout(req, res) {
      const body = LogoutRequestSchema.parse(req.body ?? {});
      const cookieToken = parseCookieHeader(req.headers.cookie, REFRESH_COOKIE_NAME);
      const usedCookie = body.refreshToken === undefined && cookieToken !== undefined;
      assertAllowedOriginIfCookieUsed(req, usedCookie, corsOrigins);

      const rawRefreshToken = body.refreshToken ?? cookieToken;
      const result = await service.logout(rawRefreshToken);

      res.setHeader('Set-Cookie', serializeClearRefreshCookie({ secure: cookieSecure }));
      res.status(200).json(result);
    },

    async logoutAll(_req, res) {
      const principal = getAuthPrincipal(res);
      const result = await service.logoutAll(principal.userId);
      res.setHeader('Set-Cookie', serializeClearRefreshCookie({ secure: cookieSecure }));
      res.status(200).json(result);
    },

    async listSessions(_req, res) {
      const principal = getAuthPrincipal(res);
      const result = await service.listSessions(principal.userId, principal.sessionId);
      res.status(200).json(result);
    },

    async requestOtp(req, res) {
      const body = OtpRequestSchema.parse(req.body);
      const result = await service.requestOtp(body, req.ip ?? null);
      res.status(202).json(result);
    },

    async verifyOtp(req, res) {
      const body = OtpVerifyRequestSchema.parse(req.body);
      const result = await service.verifyOtp(body, getRequestMeta(req, body.deviceName));

      if (result.issued !== undefined) {
        const authPayload = attachRefreshSession(res, result.issued);
        res.status(200).json({
          ...result.response,
          auth: authPayload,
        });
        return;
      }

      res.status(200).json(result.response);
    },
  };
}
