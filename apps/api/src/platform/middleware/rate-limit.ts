import type { Request, RequestHandler } from 'express';
import { AppError } from '../errors/app-error.js';

export type RateLimitResult = {
  allowed: boolean;
  retryAfterSeconds: number;
};

export interface RateLimiter {
  consume(key: string, maxRequests: number, windowMs: number): Promise<RateLimitResult>;
}

type Bucket = {
  count: number;
  resetAtMs: number;
};

/**
 * In-memory fixed-window rate limiter suitable for Sprint 3 single-instance testing.
 * Replace with a Redis-backed RateLimiter implementation for horizontal ECS scaling.
 */
export class InMemoryRateLimiter implements RateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  async consume(key: string, maxRequests: number, windowMs: number): Promise<RateLimitResult> {
    const now = Date.now();
    const existing = this.buckets.get(key);

    if (existing === undefined || existing.resetAtMs <= now) {
      this.buckets.set(key, { count: 1, resetAtMs: now + windowMs });
      return { allowed: true, retryAfterSeconds: 0 };
    }

    if (existing.count >= maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAtMs - now) / 1000));
      return { allowed: false, retryAfterSeconds };
    }

    existing.count += 1;
    return { allowed: true, retryAfterSeconds: 0 };
  }

  clear(): void {
    this.buckets.clear();
  }
}

export function createRateLimitMiddleware(options: {
  limiter: RateLimiter;
  scope: string;
  maxRequests: number;
  windowMs: number;
  keyBuilder?: (req: Request) => string[];
}): RequestHandler {
  return async (req, res, next) => {
    const ipKey = req.ip ?? 'unknown-ip';
    const extraKeys = options.keyBuilder !== undefined ? options.keyBuilder(req) : [];
    const keys = [`${options.scope}:ip:${ipKey}`, ...extraKeys.map((k) => `${options.scope}:${k}`)];

    for (const key of keys) {
      const result = await options.limiter.consume(key, options.maxRequests, options.windowMs);
      if (!result.allowed) {
        res.setHeader('Retry-After', String(result.retryAfterSeconds));
        next(
          new AppError({
            statusCode: 429,
            code: 'RATE_LIMITED',
            message: 'Too many requests. Please try again later.',
          }),
        );
        return;
      }
    }

    next();
  };
}
