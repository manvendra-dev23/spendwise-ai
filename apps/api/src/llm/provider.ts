/**
 * The seam between our business logic and a specific LLM vendor. The parse
 * service only needs "send these messages with this JSON schema, give me the
 * text back"; swapping Gemini for another provider means one new file.
 */
export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export interface CompletionRequest {
  system: string;
  messages: ChatMessage[];
  /** JSON Schema the provider must constrain its output to. */
  jsonSchema: Record<string, unknown>;
}

export interface LLMProvider {
  readonly name: string;
  readonly model: string;
  complete(request: CompletionRequest): Promise<string>;
}

export type ProviderErrorKind =
  | 'rate_limited' // vendor quota hit (HTTP 429)
  | 'unavailable' // vendor 5xx or network failure
  | 'timeout'
  | 'blocked' // safety filter refused the prompt or the output
  | 'bad_request' // our request is wrong (bad key, bad model id, bad schema): a bug, not retryable
  | 'empty'; // 200 OK but no text

export class ProviderError extends Error {
  constructor(readonly kind: ProviderErrorKind, message: string, readonly upstreamStatus?: number) {
    super(message);
    this.name = 'ProviderError';
  }
}
