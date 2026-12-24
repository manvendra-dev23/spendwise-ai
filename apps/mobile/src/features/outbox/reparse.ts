import type { ParseResponse } from '@spendwise/shared';
import { toLocalDateKey, withDay } from '../../lib/dates';
import { toMinor } from '../../lib/money';
import type { Expense } from '../expenses/types';
import type { LabelUpdate } from './repository';

export interface ReparsePlan {
  updates: LabelUpdate[];
  /** Expenses the AI disagrees with on something we won't change silently. */
  review: string[];
}

/**
 * Decides what an AI re-read may change on expenses that were parsed on-device.
 *
 * Rule: **the AI may refine labels, never silently change money.** Each local
 * expense is matched to an AI expense with the same amount and currency; matched
 * ones get the AI's category, merchant, note, payment method and date (keeping
 * the original time of day). Anything unmatched (different amount, different
 * count, "not an expense") is flagged for the user to review instead.
 */
export function planReparse(locals: Expense[], ai: ParseResponse): ReparsePlan {
  const candidates = locals.filter(expense => expense.parseStatus === 'local');
  if (!ai.isExpense) {
    return { updates: [], review: candidates.map(expense => expense.id) };
  }

  const unused = [...ai.expenses];
  const updates: LabelUpdate[] = [];
  const review: string[] = [];

  for (const local of candidates) {
    const index = unused.findIndex(
      parsed =>
        parsed.currency === local.currency &&
        toMinor(parsed.amount, parsed.currency) === local.amountMinor,
    );
    const match = index >= 0 ? unused.splice(index, 1)[0] : undefined;
    if (!match) {
      review.push(local.id);
      continue;
    }
    const occurredAt = withDay(match.date, new Date(local.occurredAt));
    updates.push({
      id: local.id,
      categoryId: match.category,
      type: match.category === 'income' ? 'income' : 'expense',
      // Keep what the device found if the AI found nothing.
      merchant: match.merchant ?? local.merchant,
      note: match.note ?? local.note,
      paymentMethod: match.paymentMethod ?? local.paymentMethod,
      occurredAt: occurredAt.toISOString(),
      localDate: toLocalDateKey(occurredAt),
    });
  }
  return { updates, review };
}
