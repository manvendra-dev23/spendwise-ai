import { z } from 'zod';
import { createApiClient, type TokenProvider } from '../client';
import { ApiClientError } from '../errors';

const Ok = z.object({ ok: z.literal(true) });

type Step = { status: number; body?: unknown } | 'network-error' | 'hang';

function scriptedFetch(steps: Step[]) {
  const calls: { url: string; init: RequestInit }[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const step = steps.shift();
    if (!step) throw new Error('no more steps');
    if (step === 'network-error') throw new TypeError('Network request failed');
    if (step === 'hang') {
      return new Promise((_resolve, reject) =>
        init.signal?.addEventListener('abort', () => reject(new Error('Aborted'))),
      );
    }
    return {
      ok: step.status >= 200 && step.status < 300,
      status: step.status,
      json: async () => step.body,
    } as Response;
  }) as unknown as typeof fetch;
  return { impl, calls };
}

const envelope = (code: string, retryable: boolean) => ({
  code,
  message: `msg ${code}`,
  retryable,
});

function makeClient(steps: Step[]) {
  const fetcher = scriptedFetch(steps);
  const sleeps: number[] = [];
  const client = createApiClient({
    baseUrl: 'https://api.test',
    fetchImpl: fetcher.impl,
    sleep: async ms => {
      sleeps.push(ms);
    },
    random: () => 0,
  });
  return { client, calls: fetcher.calls, sleeps };
}

async function failure(promise: Promise<unknown>): Promise<ApiClientError> {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiClientError);
  return error as ApiClientError;
}

describe('api client', () => {
  it('returns schema-validated data', async () => {
    const { client, calls } = makeClient([{ status: 200, body: { ok: true } }]);
    await expect(client.request('/v1/health', { schema: Ok })).resolves.toEqual({ ok: true });
    expect(calls[0]!.url).toBe('https://api.test/v1/health');
  });

  it('rejects a 2xx body that does not match the schema, without retrying', async () => {
    const { client, calls } = makeClient([{ status: 200, body: { ok: 'yes' } }]);
    const error = await failure(client.request('/x', { schema: Ok }));
    expect(error.kind).toBe('invalid_response');
    expect(calls).toHaveLength(1);
  });

  it('retries network errors and retryable server errors with growing backoff', async () => {
    const { client, calls, sleeps } = makeClient([
      'network-error',
      { status: 503, body: envelope('AI_BUSY', true) },
      { status: 200, body: { ok: true } },
    ]);
    await expect(client.request('/x', { schema: Ok })).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(3);
    expect(sleeps).toEqual([400, 1200]);
  });

  it('gives up after maxRetries and surfaces the last error', async () => {
    const { client, calls } = makeClient(['network-error', 'network-error', 'network-error']);
    const error = await failure(client.request('/x', { schema: Ok }));
    expect(error.kind).toBe('network');
    expect(error.isOffline).toBe(true);
    expect(calls).toHaveLength(3);
  });

  it('does not retry errors the server marks non-retryable', async () => {
    const { client, calls } = makeClient([
      { status: 400, body: envelope('VALIDATION_ERROR', false) },
    ]);
    const error = await failure(client.request('/x', { method: 'POST', body: {}, schema: Ok }));
    expect(error).toMatchObject({
      kind: 'http',
      status: 400,
      code: 'VALIDATION_ERROR',
      retryable: false,
    });
    expect(calls).toHaveLength(1);
  });

  it('treats a non-envelope 502 (proxy page) as retryable', async () => {
    const { client, calls } = makeClient([
      { status: 502, body: '<html>' },
      { status: 200, body: { ok: true } },
    ]);
    await expect(client.request('/x', { schema: Ok })).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  it('times out a hanging request', async () => {
    const client = createApiClient({
      baseUrl: 'https://api.test',
      fetchImpl: scriptedFetch(['hang']).impl,
      timeoutMs: 10,
      maxRetries: 0,
    });
    const error = await failure(client.request('/x', { schema: Ok }));
    expect(error.kind).toBe('timeout');
  });

  it('sends the bearer token and re-registers once on 401', async () => {
    const tokens = ['old', 'new'];
    const auth: TokenProvider = {
      getToken: jest.fn(async () => tokens[0]!),
      invalidate: jest.fn(async () => {
        tokens.shift();
      }),
    };
    const { client, calls } = makeClient([
      { status: 401, body: envelope('UNAUTHORIZED', false) },
      { status: 200, body: { ok: true } },
    ]);
    await expect(client.request('/x', { schema: Ok, auth })).resolves.toEqual({ ok: true });
    const headers = calls.map(c => (c.init.headers as Record<string, string>).Authorization);
    expect(headers).toEqual(['Bearer old', 'Bearer new']);
    expect(auth.invalidate).toHaveBeenCalledTimes(1);
  });

  it('does not loop when the fresh token is rejected too', async () => {
    const auth: TokenProvider = { getToken: async () => 't', invalidate: async () => {} };
    const { client, calls } = makeClient([
      { status: 401, body: envelope('UNAUTHORIZED', false) },
      { status: 401, body: envelope('UNAUTHORIZED', false) },
    ]);
    const error = await failure(client.request('/x', { schema: Ok, auth }));
    expect(error.status).toBe(401);
    expect(calls).toHaveLength(2);
  });
});
