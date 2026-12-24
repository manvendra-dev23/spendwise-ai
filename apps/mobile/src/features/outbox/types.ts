import { z } from 'zod';

/**
 * Payload of a 'reparse' job: expenses that were parsed ON THE DEVICE (offline or
 * AI unavailable) and saved untouched. When the AI is reachable again, it re-reads
 * the original words and may refine their labels.
 */
export const ReparsePayload = z.object({
  transcript: z.string().min(1),
  expenseIds: z.array(z.string()).min(1),
  /** The original moment (with offset), so "yesterday" resolves as it did then. */
  now: z.string(),
  tz: z.string(),
  currency: z.string().length(3),
});
export type ReparsePayload = z.infer<typeof ReparsePayload>;
