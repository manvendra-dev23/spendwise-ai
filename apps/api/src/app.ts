import {
  ParseRequest,
  RegisterDeviceRequest,
  type HealthResponse,
  type RegisterDeviceResponse,
} from '@spendwise/shared';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { requestId } from 'hono/request-id';
import type { z } from 'zod';
import { issueDeviceToken, requireDevice, requireJwtSecret } from './auth';
import type { AppEnv, Env } from './env';
import { ApiError, describeZodError } from './errors';
import { createGeminiProvider } from './llm/gemini';
import { ProviderError, type LLMProvider } from './llm/provider';
import { parseExpense } from './parse/parseExpense';
import { PROMPT_VERSION } from './parse/prompt';
import { clientIp, rateLimit } from './rateLimit';

export interface AppDeps {
  /** Injected in tests; defaults to Gemini configured from env. */
  createProvider?: (env: Env) => LLMProvider;
  now?: () => Date;
}

function defaultProvider(env: Env): LLMProvider {
  if (!env.GEMINI_API_KEY) {
    console.error('GEMINI_API_KEY is not set');
    throw new ApiError(500, 'SERVER_MISCONFIGURED', 'The server is not configured correctly.');
  }
  return createGeminiProvider({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL });
}

/** Maps vendor failures to what the app should do about them. */
function fromProviderError(error: ProviderError): ApiError {
  switch (error.kind) {
    case 'rate_limited':
      return new ApiError(503, 'AI_BUSY', 'The AI service is busy. Try again in a moment.', true);
    case 'timeout':
      return new ApiError(504, 'AI_TIMEOUT', 'The AI service took too long. Try again.', true);
    case 'unavailable':
    case 'empty':
      return new ApiError(503, 'AI_UNAVAILABLE', 'The AI service is unavailable. Try again.', true);
    case 'blocked':
      return new ApiError(422, 'AI_BLOCKED', "That couldn't be processed. Try rephrasing.");
    case 'bad_request':
      return new ApiError(500, 'SERVER_MISCONFIGURED', 'The server is not configured correctly.');
  }
}

async function readBody<S extends z.ZodType>(c: Context<AppEnv>, schema: S): Promise<z.output<S>> {
  let json: unknown;
  try {
    json = await c.req.json();
  } catch {
    throw new ApiError(400, 'INVALID_JSON', 'Request body must be JSON.');
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', describeZodError(result.error));
  }
  return result.data;
}

const smallBody = bodyLimit({
  maxSize: 8 * 1024,
  onError: (c) =>
    c.json(new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large.').toBody(), 413),
});

export function createApp(deps: AppDeps = {}) {
  const createProvider = deps.createProvider ?? defaultProvider;
  const now = deps.now ?? (() => new Date());
  const app = new Hono<AppEnv>();

  app.use(requestId());

  // One structured line per request. Deliberately no bodies: transcripts are
  // personal financial data and never go into logs.
  app.use(async (c, next) => {
    const started = Date.now();
    await next();
    console.log(
      JSON.stringify({
        requestId: c.get('requestId'),
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        ms: Date.now() - started,
      }),
    );
  });

  app.onError((error, c) => {
    const apiError =
      error instanceof ApiError
        ? error
        : error instanceof ProviderError
        ? fromProviderError(error)
        : null;
    if (error instanceof ProviderError) {
      console.error(`provider error (${error.kind}): ${error.message}`);
    }
    if (!apiError) {
      console.error('unhandled error', error);
      return c.json(
        new ApiError(500, 'INTERNAL', 'Something went wrong. Try again.', true).toBody(),
        500,
      );
    }
    return c.json(apiError.toBody(), apiError.status);
  });

  app.notFound((c) => c.json(new ApiError(404, 'NOT_FOUND', 'No such endpoint.').toBody(), 404));

  app.get('/v1/health', (c) =>
    c.json({ ok: true, promptVersion: PROMPT_VERSION } satisfies HealthResponse),
  );

  app.post(
    '/v1/devices/register',
    smallBody,
    rateLimit((env) => env.REGISTER_LIMITER, clientIp),
    async (c) => {
      const secret = requireJwtSecret(c.env);
      const body = await readBody(c, RegisterDeviceRequest);
      const issued = await issueDeviceToken(body.installId, secret, now());
      return c.json(issued satisfies RegisterDeviceResponse);
    },
  );

  app.post(
    '/v1/parse-expense',
    smallBody,
    requireDevice,
    rateLimit(
      (env) => env.PARSE_LIMITER,
      (c) => c.get('deviceId'),
    ),
    async (c) => {
      const body = await readBody(c, ParseRequest);
      const provider = createProvider(c.env);
      const started = Date.now();
      const outcome = await parseExpense(provider, body);
      console.log(
        JSON.stringify({
          requestId: c.get('requestId'),
          event: 'parse',
          model: provider.model,
          promptVersion: PROMPT_VERSION,
          attempts: outcome.attempts,
          count: outcome.response.expenses.length,
          adjustments: outcome.adjustments.length,
          llmMs: Date.now() - started,
        }),
      );
      return c.json(outcome.response);
    },
  );

  return app;
}
