import { ProviderError, type CompletionRequest, type LLMProvider } from './provider';

const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

export interface GeminiOptions {
  apiKey: string;
  model: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

interface GeminiPart {
  text?: string;
  thought?: boolean;
}

interface GeminiResponse {
  candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
}

const BLOCKED_FINISH_REASONS = new Set(['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII']);

/**
 * Gemini via the REST `generateContent` endpoint (plain fetch: no SDK, so the
 * Worker bundle stays tiny and nothing Node-specific is needed).
 *
 * - Structured output: `responseMimeType` + `responseJsonSchema` makes the model
 *   emit JSON that follows our schema (we still validate it with Zod).
 * - `thinkingLevel: MINIMAL`: extraction doesn't need reasoning; it cuts latency
 *   and cost. Gemini 3+ only; older models reject the field.
 * - Temperature is left at the default: Google advises against lowering it for
 *   Gemini 3 models (it can cause looping); the schema + enum constrain output.
 * - The key goes in a header, not `?key=`, so it never lands in URL logs.
 */
export function createGeminiProvider(options: GeminiOptions): LLMProvider {
  const { apiKey, model, timeoutMs = 10_000, fetchImpl = fetch } = options;

  return {
    name: 'gemini',
    model,
    async complete(request: CompletionRequest): Promise<string> {
      const body = {
        systemInstruction: { parts: [{ text: request.system }] },
        contents: request.messages.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
        generationConfig: {
          responseMimeType: 'application/json',
          responseJsonSchema: request.jsonSchema,
          maxOutputTokens: 1024,
          thinkingConfig: { thinkingLevel: 'MINIMAL' },
        },
      };

      let response: Response;
      try {
        response = await fetchImpl(
          `${BASE_URL}/models/${encodeURIComponent(model)}:generateContent`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(timeoutMs),
          },
        );
      } catch (error) {
        if (
          error instanceof Error &&
          (error.name === 'TimeoutError' || error.name === 'AbortError')
        ) {
          throw new ProviderError('timeout', `Gemini did not answer within ${timeoutMs} ms`);
        }
        throw new ProviderError('unavailable', 'Network error calling Gemini');
      }

      if (!response.ok) {
        // The error body is Google's message about OUR request (never user data); safe to log.
        const detail = (await response.text().catch(() => '')).slice(0, 300);
        const kind =
          response.status === 429
            ? 'rate_limited'
            : response.status >= 500
            ? 'unavailable'
            : 'bad_request';
        throw new ProviderError(kind, `Gemini HTTP ${response.status}: ${detail}`, response.status);
      }

      const data = (await response.json()) as GeminiResponse;
      if (data.promptFeedback?.blockReason) {
        throw new ProviderError('blocked', `Prompt blocked: ${data.promptFeedback.blockReason}`);
      }
      const candidate = data.candidates?.[0];
      if (candidate?.finishReason && BLOCKED_FINISH_REASONS.has(candidate.finishReason)) {
        throw new ProviderError('blocked', `Output blocked: ${candidate.finishReason}`);
      }
      const text = (candidate?.content?.parts ?? [])
        .filter((part) => !part.thought && typeof part.text === 'string')
        .map((part) => part.text)
        .join('');
      if (!text.trim()) {
        throw new ProviderError(
          'empty',
          `Gemini returned no text (finishReason ${candidate?.finishReason ?? 'none'})`,
        );
      }
      return text;
    },
  };
}
