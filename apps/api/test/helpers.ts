import { createApp } from '../src/app';
import type { Env, RateLimiter } from '../src/env';
import type { CompletionRequest, LLMProvider } from '../src/llm/provider';

export const NOW = new Date('2026-12-23T07:30:00Z'); // 13:00 in Asia/Kolkata

export function testEnv(overrides: Partial<Env> = {}): Env {
  return {
    ENVIRONMENT: 'test',
    GEMINI_MODEL: 'test-model',
    GEMINI_API_KEY: 'test-key',
    JWT_SECRET: 'x'.repeat(48),
    ...overrides,
  };
}

/** A provider that replays scripted answers (string = model text, Error = thrown) and records calls. */
export function scriptedProvider(script: (string | Error)[]) {
  const calls: CompletionRequest[] = [];
  const provider: LLMProvider = {
    name: 'scripted',
    model: 'scripted-model',
    async complete(request) {
      calls.push(structuredClone(request));
      const next = script.shift();
      if (next === undefined) throw new Error('scriptedProvider: no more answers');
      if (next instanceof Error) throw next;
      return next;
    },
  };
  return { provider, calls };
}

export const denyAll: RateLimiter = { limit: async () => ({ success: false }) };

export function makeApp(provider: LLMProvider) {
  return createApp({ createProvider: () => provider, now: () => NOW });
}

type App = ReturnType<typeof makeApp>;

export async function registerToken(app: App, env: Env): Promise<string> {
  const res = await app.request(
    '/v1/devices/register',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        installId: '01941c3a-7b2e-7c4d-9a1b-2c3d4e5f6a7b',
        platform: 'android',
      }),
    },
    env,
  );
  if (res.status !== 200) throw new Error(`register failed: ${res.status}`);
  return ((await res.json()) as { token: string }).token;
}

export function parseRequest(app: App, env: Env, body: unknown, token?: string) {
  return app.request(
    '/v1/parse-expense',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    },
    env,
  );
}

export const validBody = {
  transcript: 'Spent 450 rupees on lunch at Swiggy',
  now: '2026-12-23T13:00:00+05:30',
  tz: 'Asia/Kolkata',
};

export function modelAnswer(overrides: Record<string, unknown> = {}, isExpense = true): string {
  return JSON.stringify({
    isExpense,
    expenses: isExpense
      ? [
          {
            type: 'expense',
            amount: 450,
            currency: 'INR',
            category: 'food',
            merchant: 'Swiggy',
            note: 'lunch',
            date: '2026-12-23',
            paymentMethod: null,
            confidence: 0.93,
            ...overrides,
          },
        ]
      : [],
  });
}
