import { ApiErrorBody } from '@spendwise/shared';
import type { z } from 'zod';
import { ApiClientError } from './errors';

/** What the client needs from device auth (kept as an interface to avoid a cycle). */
export interface TokenProvider {
  getToken(): Promise<string>;
  /** Forget the current token (server said 401); the next getToken() re-registers. */
  invalidate(): Promise<void>;
}

export interface ApiClientOptions {
  baseUrl: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  /** Retries after the first attempt, for retryable failures only. */
  maxRetries?: number;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
}

export interface RequestOptions<S extends z.ZodType> {
  method?: 'GET' | 'POST';
  body?: unknown;
  /** Every response is validated: the app never trusts the network's shape. */
  schema: S;
  auth?: TokenProvider;
}

const defaultSleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/**
 * Small fetch wrapper (no axios: fetch + AbortController covers it in RN).
 * - Timeout per attempt.
 * - Retries network errors, timeouts and errors the server marks `retryable`
 *   (429/5xx), with exponential backoff + jitter so many phones don't retry in sync.
 * - On 401 it drops the device token, re-registers once and replays the request.
 * - Errors come out as `ApiClientError` with a kind the UI can switch on.
 */
export function createApiClient(options: ApiClientOptions) {
  const {
    baseUrl,
    fetchImpl = fetch,
    timeoutMs = 15_000,
    maxRetries = 2,
    sleep = defaultSleep,
    random = Math.random,
  } = options;

  const backoffMs = (attempt: number) => 400 * 3 ** attempt + Math.floor(random() * 250);

  async function attemptOnce(
    path: string,
    method: string,
    body: unknown,
    token: string | null,
  ): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetchImpl(`${baseUrl}${path}`, {
        method,
        headers: {
          Accept: 'application/json',
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
    } catch {
      if (controller.signal.aborted) {
        throw new ApiClientError('timeout', 'The server took too long to answer.', true);
      }
      throw new ApiClientError('network', "Can't reach the server. Check your connection.", true);
    } finally {
      clearTimeout(timer);
    }
  }

  async function toError(response: Response): Promise<ApiClientError> {
    const parsed = ApiErrorBody.safeParse(await response.json().catch(() => null));
    if (parsed.success) {
      const { code, message, retryable } = parsed.data;
      return new ApiClientError('http', message, retryable, response.status, code);
    }
    // Not our envelope (proxy, captive portal, platform error page).
    const retryable = response.status === 429 || response.status >= 500;
    return new ApiClientError(
      'http',
      `Server error (${response.status}).`,
      retryable,
      response.status,
    );
  }

  async function request<S extends z.ZodType>(
    path: string,
    { method = 'GET', body, schema, auth }: RequestOptions<S>,
  ): Promise<z.output<S>> {
    let refreshedToken = false;
    for (let attempt = 0; ; attempt++) {
      let error: ApiClientError;
      try {
        const token = auth ? await auth.getToken() : null;
        const response = await attemptOnce(path, method, body, token);
        if (response.ok) {
          const parsed = schema.safeParse(await response.json().catch(() => undefined));
          if (!parsed.success) {
            throw new ApiClientError(
              'invalid_response',
              'Unexpected response from the server.',
              false,
            );
          }
          return parsed.data;
        }
        error = await toError(response);
        if (response.status === 401 && auth && !refreshedToken) {
          refreshedToken = true;
          await auth.invalidate();
          attempt--; // a token refresh isn't a retry
          continue;
        }
      } catch (caught) {
        if (!(caught instanceof ApiClientError)) throw caught;
        error = caught;
      }
      if (!error.retryable || attempt >= maxRetries) throw error;
      await sleep(backoffMs(attempt));
    }
  }

  return { request };
}

export type ApiClient = ReturnType<typeof createApiClient>;
