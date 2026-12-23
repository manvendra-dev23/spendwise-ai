import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import { ApiError } from './errors';
import type { AppEnv, Env, RateLimiter } from './env';

/**
 * Rejects with 429 when the limiter says no. With no binding (unit tests,
 * misconfigured deploy) it lets requests through but logs, so a missing limiter
 * is visible rather than silently fatal.
 */
export function rateLimit(
  pick: (env: Env) => RateLimiter | undefined,
  keyOf: (c: Context<AppEnv>) => string,
) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const limiter = pick(c.env);
    if (!limiter) {
      if (c.env.ENVIRONMENT === 'production') console.warn('rate limiter binding missing');
    } else {
      const { success } = await limiter.limit({ key: keyOf(c) });
      if (!success) {
        throw new ApiError(429, 'RATE_LIMITED', 'Too many requests. Please wait a moment.', true);
      }
    }
    await next();
  });
}

export const clientIp = (c: Context<AppEnv>): string =>
  c.req.header('cf-connecting-ip') ?? 'unknown';
