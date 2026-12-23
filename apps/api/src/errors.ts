import type { ApiErrorBody } from '@spendwise/shared';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { ZodError } from 'zod';

/**
 * An error that is safe to show the client. Everything else becomes a generic 500
 * so stack traces and provider messages never leak. `retryable` tells the app
 * whether retrying (with backoff) can help, so retry policy isn't guessed from
 * status codes on the client.
 */
export class ApiError extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    readonly code: string,
    message: string,
    readonly retryable = false,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  toBody(): ApiErrorBody {
    return { code: this.code, message: this.message, retryable: this.retryable };
  }
}

/** One short line per issue, e.g. `transcript: Too small` — no input values echoed back. */
export function describeZodError(error: ZodError, max = 5): string {
  return error.issues
    .slice(0, max)
    .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('; ');
}
