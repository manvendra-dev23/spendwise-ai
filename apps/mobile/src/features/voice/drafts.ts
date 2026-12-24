import type { ParseResponse } from '@spendwise/shared';
import { withDay } from '../../lib/dates';
import { toMinor } from '../../lib/money';
import type { ExpenseInput, ParseStatus, PaymentMethod, TransactionType } from '../expenses/types';

/** How the draft was produced: by the AI endpoint, or by the offline fallback. */
export type DraftOrigin = 'llm' | 'local';

/** One parsed transaction the user is reviewing before it's saved. */
export interface VoiceDraft {
  key: string;
  type: TransactionType;
  amountMinor: number;
  currency: string;
  categoryId: string;
  merchant: string | null;
  note: string | null;
  dateKey: string;
  paymentMethod: PaymentMethod | null;
  confidence: number;
}

/** Below this the card asks the user to double-check. */
export const LOW_CONFIDENCE = 0.6;

export function draftsFromParse(response: ParseResponse, makeKey: () => string): VoiceDraft[] {
  return response.expenses.map(expense => ({
    key: makeKey(),
    type: expense.type,
    // The API speaks major units (what people say); storage is integer minor units.
    amountMinor: toMinor(expense.amount, expense.currency),
    currency: expense.currency,
    categoryId: expense.category,
    merchant: expense.merchant,
    note: expense.note,
    dateKey: expense.date,
    paymentMethod: expense.paymentMethod,
    confidence: expense.confidence,
  }));
}

export function draftToInput(
  draft: VoiceDraft,
  { transcript, parseStatus, now }: { transcript: string; parseStatus: ParseStatus; now: Date },
): ExpenseInput {
  return {
    amountMinor: draft.amountMinor,
    categoryId: draft.categoryId,
    currency: draft.currency,
    // The LLM gives a day, not a time: keep the current time-of-day on that day.
    occurredAt: withDay(draft.dateKey, now),
    merchant: draft.merchant,
    note: draft.note,
    paymentMethod: draft.paymentMethod,
    source: 'voice',
    rawTranscript: transcript,
    parseStatus,
  };
}

/**
 * - AI-parsed: 'llm'.
 * - Parsed on the phone and saved untouched: 'local' (+ an outbox job: the AI will
 *   refine it later).
 * - Parsed on the phone but edited by the user: 'manual' (a human checked it).
 * - AI turned off by the user: 'manual' (no re-parse will ever be queued).
 */
export function parseStatusFor(
  origin: DraftOrigin,
  touched: boolean,
  aiEnabled = true,
): ParseStatus {
  if (origin === 'llm') return 'llm';
  // With AI off there is nothing to wait for: the user reviewed and saved it.
  if (!aiEnabled) return 'manual';
  return touched ? 'manual' : 'local';
}
