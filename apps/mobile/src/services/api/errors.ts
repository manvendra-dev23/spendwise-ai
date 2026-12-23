export type ApiErrorKind =
  /** No connection / DNS / TLS failure: the request never got an answer. */
  | 'network'
  | 'timeout'
  /** The server answered with an error envelope (see `code`). */
  | 'http'
  /** The server answered 2xx with a body that fails our schema: a contract bug. */
  | 'invalid_response';

export class ApiClientError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    message: string,
    readonly retryable: boolean,
    readonly status?: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }

  /** True when the device is (probably) offline: callers fall back to local parsing. */
  get isOffline(): boolean {
    return this.kind === 'network' || this.kind === 'timeout';
  }
}
