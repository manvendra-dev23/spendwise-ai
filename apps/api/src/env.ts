/** The subset of Cloudflare's RateLimit binding we use (kept minimal so tests can fake it). */
export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

/** Worker bindings: `vars` from wrangler.jsonc, secrets from `wrangler secret put`. */
export interface Env {
  ENVIRONMENT: string;
  GEMINI_MODEL: string;
  GEMINI_API_KEY?: string;
  JWT_SECRET?: string;
  PARSE_LIMITER?: RateLimiter;
  REGISTER_LIMITER?: RateLimiter;
}

export interface AppEnv {
  Bindings: Env;
  Variables: { deviceId: string; requestId: string };
}
