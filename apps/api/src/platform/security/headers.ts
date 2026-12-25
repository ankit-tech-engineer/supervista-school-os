import cors from 'cors';
import type { RequestHandler } from 'express';
import helmet from 'helmet';
import { REQUEST_ID_HEADER } from '../../config/constants.js';

export function createSecurityMiddleware(corsOrigins: string[]): RequestHandler[] {
  const allowlist = new Set(corsOrigins);

  const corsMiddleware = cors({
    origin:
      allowlist.size === 0
        ? false
        : (origin, callback) => {
            if (origin === undefined || allowlist.has(origin)) {
              callback(null, true);
              return;
            }
            callback(null, false);
          },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', REQUEST_ID_HEADER],
    exposedHeaders: [REQUEST_ID_HEADER],
    maxAge: 600,
  });

  return [helmet(), corsMiddleware];
}
