import { ApiErrorBody, ParseResponse, RegisterDeviceResponse } from '@spendwise/shared';
import { sign } from 'hono/jwt';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProviderError } from '../src/llm/provider';
import {
  denyAll,
  makeApp,
  modelAnswer,
  parseRequest,
  registerToken,
  scriptedProvider,
  testEnv,
  validBody,
} from './helpers';

beforeEach(() => {
  // Keep test output readable; individual tests assert on logs when it matters.
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

async function errorOf(res: Response) {
  return ApiErrorBody.parse(await res.json());
}

describe('GET /v1/health', () => {
  it('is public and reports the prompt version', async () => {
    const app = makeApp(scriptedProvider([]).provider);
    const res = await app.request('/v1/health', {}, testEnv());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, promptVersion: 'parse-v1' });
  });

  it('answers unknown routes with the error envelope', async () => {
    const app = makeApp(scriptedProvider([]).provider);
    const res = await app.request('/v2/nope', {}, testEnv());
    expect(res.status).toBe(404);
    expect(await errorOf(res)).toMatchObject({ code: 'NOT_FOUND', retryable: false });
  });
});

describe('POST /v1/devices/register', () => {
  it('issues a token that expires in 30 days', async () => {
    const app = makeApp(scriptedProvider([]).provider);
    const res = await app.request(
      '/v1/devices/register',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          installId: '01941c3a-7b2e-7c4d-9a1b-2c3d4e5f6a7b',
          platform: 'ios',
        }),
      },
      testEnv(),
    );
    expect(res.status).toBe(200);
    const body = RegisterDeviceResponse.parse(await res.json());
    expect(body.expiresAt).toBe('2027-01-22T07:30:00.000Z');
  });

  it('rejects an invalid body', async () => {
    const app = makeApp(scriptedProvider([]).provider);
    const res = await app.request(
      '/v1/devices/register',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{"installId":"x"}',
      },
      testEnv(),
    );
    expect(res.status).toBe(400);
    expect((await errorOf(res)).code).toBe('VALIDATION_ERROR');
  });

  it('fails closed when JWT_SECRET is missing or weak', async () => {
    const app = makeApp(scriptedProvider([]).provider);
    await expect(registerToken(app, testEnv({ JWT_SECRET: 'short' }))).rejects.toThrow('500');
  });

  it('is rate limited per IP', async () => {
    const app = makeApp(scriptedProvider([]).provider);
    await expect(registerToken(app, testEnv({ REGISTER_LIMITER: denyAll }))).rejects.toThrow('429');
  });
});

describe('POST /v1/parse-expense', () => {
  it('requires a device token', async () => {
    const app = makeApp(scriptedProvider([]).provider);
    const res = await parseRequest(app, testEnv(), validBody);
    expect(res.status).toBe(401);
    expect((await errorOf(res)).code).toBe('UNAUTHORIZED');
  });

  it('rejects tokens signed with another secret, or expired ones', async () => {
    const app = makeApp(scriptedProvider([]).provider);
    const env = testEnv();
    const forged = await sign(
      { sub: 'd1', iss: 'spendwise-api', aud: 'spendwise-app', exp: 4102444800 },
      'y'.repeat(48),
      'HS256',
    );
    const expired = await sign(
      { sub: 'd1', iss: 'spendwise-api', aud: 'spendwise-app', exp: 1000 },
      env.JWT_SECRET!,
      'HS256',
    );
    for (const token of [forged, expired, 'not-a-jwt']) {
      expect((await parseRequest(app, env, validBody, token)).status).toBe(401);
    }
  });

  it('returns validated expenses and sends the transcript as tagged data', async () => {
    const { provider, calls } = scriptedProvider([modelAnswer()]);
    const app = makeApp(provider);
    const env = testEnv();
    const res = await parseRequest(app, env, validBody, await registerToken(app, env));

    expect(res.status).toBe(200);
    const body = ParseResponse.parse(await res.json());
    expect(body.expenses[0]).toMatchObject({ amount: 450, category: 'food', merchant: 'Swiggy' });

    expect(calls).toHaveLength(1);
    const userText = calls[0]!.messages[0]!.text;
    expect(userText).toContain('Today is 2026-12-23 (Wednesday)');
    expect(userText).toContain('<transcript>\nSpent 450 rupees on lunch at Swiggy\n</transcript>');
    expect(calls[0]!.jsonSchema).toHaveProperty('properties.expenses');
  });

  it('never logs the transcript', async () => {
    const log = vi.spyOn(console, 'log');
    const { provider } = scriptedProvider([modelAnswer()]);
    const app = makeApp(provider);
    const env = testEnv();
    await parseRequest(app, env, validBody, await registerToken(app, env));
    const logged = log.mock.calls.flat().join('\n');
    expect(logged).toContain('"event":"parse"');
    expect(logged).not.toMatch(/swiggy|lunch|450/i);
  });

  it('retries once with feedback when the model output is invalid', async () => {
    const { provider, calls } = scriptedProvider([
      modelAnswer({ category: 'snacks' }),
      modelAnswer(),
    ]);
    const app = makeApp(provider);
    const env = testEnv();
    const res = await parseRequest(app, env, validBody, await registerToken(app, env));

    expect(res.status).toBe(200);
    expect(calls).toHaveLength(2);
    const retryMessages = calls[1]!.messages;
    expect(retryMessages.map((m) => m.role)).toEqual(['user', 'model', 'user']);
    expect(retryMessages[2]!.text).toContain('expenses.0.category');
  });

  it('gives up after two invalid answers with a retryable 502', async () => {
    const { provider, calls } = scriptedProvider(['not json', '{"isExpense": "yes"}']);
    const app = makeApp(provider);
    const env = testEnv();
    const res = await parseRequest(app, env, validBody, await registerToken(app, env));

    expect(res.status).toBe(502);
    expect(await errorOf(res)).toMatchObject({ code: 'AI_INVALID_OUTPUT', retryable: true });
    expect(calls).toHaveLength(2);
  });

  it('maps a provider quota error to a retryable 503', async () => {
    const { provider } = scriptedProvider([new ProviderError('rate_limited', 'quota', 429)]);
    const app = makeApp(provider);
    const env = testEnv();
    const res = await parseRequest(app, env, validBody, await registerToken(app, env));
    expect(res.status).toBe(503);
    expect(await errorOf(res)).toMatchObject({ code: 'AI_BUSY', retryable: true });
  });

  it('hides provider configuration errors behind a generic 500', async () => {
    const { provider } = scriptedProvider([
      new ProviderError('bad_request', 'API key not valid', 400),
    ]);
    const app = makeApp(provider);
    const env = testEnv();
    const res = await parseRequest(app, env, validBody, await registerToken(app, env));
    expect(res.status).toBe(500);
    const body = await errorOf(res);
    expect(body).toMatchObject({ code: 'SERVER_MISCONFIGURED', retryable: false });
    expect(body.message).not.toContain('API key');
  });

  it('validates the request before calling the model', async () => {
    const { provider, calls } = scriptedProvider([]);
    const app = makeApp(provider);
    const env = testEnv();
    const token = await registerToken(app, env);

    for (const body of [
      { ...validBody, transcript: '   ' },
      { ...validBody, tz: 'Mars/Olympus' },
      { ...validBody, now: 'yesterday' },
      '{oops',
    ]) {
      expect((await parseRequest(app, env, body, token)).status).toBe(400);
    }
    expect(calls).toHaveLength(0);
  });

  it('rejects oversized bodies', async () => {
    const app = makeApp(scriptedProvider([]).provider);
    const env = testEnv();
    const token = await registerToken(app, env);
    const res = await parseRequest(app, env, { ...validBody, junk: 'x'.repeat(10_000) }, token);
    expect(res.status).toBe(413);
  });

  it('is rate limited per device', async () => {
    const { provider, calls } = scriptedProvider([modelAnswer()]);
    const app = makeApp(provider);
    const token = await registerToken(app, testEnv());
    const res = await parseRequest(app, testEnv({ PARSE_LIMITER: denyAll }), validBody, token);
    expect(res.status).toBe(429);
    expect(await errorOf(res)).toMatchObject({ code: 'RATE_LIMITED', retryable: true });
    expect(calls).toHaveLength(0);
  });
});
