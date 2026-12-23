import { createMiddleware } from 'hono/factory';
import { sign, verify } from 'hono/jwt';
import { ApiError } from './errors';
import type { AppEnv, Env } from './env';

const ISSUER = 'spendwise-api';
const AUDIENCE = 'spendwise-app';
const ALG = 'HS256';
export const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30;

export function requireJwtSecret(env: Env): string {
  const secret = env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    console.error('JWT_SECRET is missing or shorter than 32 characters');
    throw new ApiError(500, 'SERVER_MISCONFIGURED', 'The server is not configured correctly.');
  }
  return secret;
}

export async function issueDeviceToken(
  deviceId: string,
  secret: string,
  now: Date,
): Promise<{ token: string; expiresAt: string }> {
  const iat = Math.floor(now.getTime() / 1000);
  const exp = iat + TOKEN_TTL_SECONDS;
  const token = await sign({ sub: deviceId, iat, exp, iss: ISSUER, aud: AUDIENCE }, secret, ALG);
  return { token, expiresAt: new Date(exp * 1000).toISOString() };
}

/**
 * Requires `Authorization: Bearer <device token>` and exposes the device id as
 * `c.get('deviceId')`. The algorithm is pinned (never read from the token
 * header), which blocks alg-confusion attacks.
 */
export const requireDevice = createMiddleware<AppEnv>(async (c, next) => {
  const secret = requireJwtSecret(c.env);
  const header = c.req.header('Authorization') ?? '';
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  if (!match?.[1]) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Missing device token.');
  }
  let subject: unknown;
  try {
    const payload = await verify(match[1], secret, { alg: ALG, iss: ISSUER, aud: AUDIENCE });
    subject = payload.sub;
  } catch {
    throw new ApiError(401, 'UNAUTHORIZED', 'Invalid or expired device token.');
  }
  if (typeof subject !== 'string' || subject.length === 0) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Invalid device token.');
  }
  c.set('deviceId', subject);
  await next();
});
