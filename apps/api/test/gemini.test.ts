import { describe, expect, it } from 'vitest';
import { createGeminiProvider } from '../src/llm/gemini';
import { ProviderError } from '../src/llm/provider';

const request = {
  system: 'sys',
  messages: [{ role: 'user' as const, text: 'hi' }],
  jsonSchema: { type: 'object' },
};

function fakeFetch(status: number, body: unknown) {
  const calls: { url: string; init: RequestInit }[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  return { impl, calls };
}

async function kindOf(promise: Promise<unknown>) {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ProviderError);
  return (error as ProviderError).kind;
}

describe('Gemini provider', () => {
  it('sends a structured-output request with the key in a header', async () => {
    const { impl, calls } = fakeFetch(200, {
      candidates: [{ content: { parts: [{ text: '{"a":1}' }] }, finishReason: 'STOP' }],
    });
    const provider = createGeminiProvider({ apiKey: 'k', model: 'gemini-x', fetchImpl: impl });
    expect(await provider.complete(request)).toBe('{"a":1}');

    const { url, init } = calls[0]!;
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-x:generateContent',
    );
    expect(url).not.toContain('key=');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('k');
    const sent = JSON.parse(init.body as string);
    expect(sent.systemInstruction).toEqual({ parts: [{ text: 'sys' }] });
    expect(sent.generationConfig).toMatchObject({
      responseMimeType: 'application/json',
      responseJsonSchema: { type: 'object' },
    });
  });

  it('ignores thought parts', async () => {
    const { impl } = fakeFetch(200, {
      candidates: [{ content: { parts: [{ text: 'thinking…', thought: true }, { text: '{}' }] } }],
    });
    const provider = createGeminiProvider({ apiKey: 'k', model: 'm', fetchImpl: impl });
    expect(await provider.complete(request)).toBe('{}');
  });

  it('classifies failures', async () => {
    const cases: [number, unknown, string][] = [
      [429, 'quota', 'rate_limited'],
      [503, 'overloaded', 'unavailable'],
      [400, 'API key not valid', 'bad_request'],
      [200, { promptFeedback: { blockReason: 'SAFETY' } }, 'blocked'],
      [200, { candidates: [{ finishReason: 'SAFETY' }] }, 'blocked'],
      [200, { candidates: [{ content: { parts: [] }, finishReason: 'MAX_TOKENS' }] }, 'empty'],
    ];
    for (const [status, body, kind] of cases) {
      const provider = createGeminiProvider({
        apiKey: 'k',
        model: 'm',
        fetchImpl: fakeFetch(status, body).impl,
      });
      expect(await kindOf(provider.complete(request))).toBe(kind);
    }
  });

  it('reports network failures and timeouts', async () => {
    const offline = (async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch;
    const slow = ((_: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(init.signal?.reason));
      })) as unknown as typeof fetch;

    expect(
      await kindOf(
        createGeminiProvider({ apiKey: 'k', model: 'm', fetchImpl: offline }).complete(request),
      ),
    ).toBe('unavailable');
    expect(
      await kindOf(
        createGeminiProvider({ apiKey: 'k', model: 'm', fetchImpl: slow, timeoutMs: 20 }).complete(
          request,
        ),
      ),
    ).toBe('timeout');
  });
});
