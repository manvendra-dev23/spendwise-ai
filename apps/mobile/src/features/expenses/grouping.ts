import type { Expense } from './types';

export type TransactionListItem =
  | { kind: 'header'; key: string; dateKey: string; spentMinor: number; incomeMinor: number }
  | { kind: 'expense'; key: string; expense: Expense };

/**
 * Turns newest-first expenses into a flat list of day headers + rows, the shape
 * FlashList renders efficiently (one list, `getItemType` tells cells apart).
 */
export function groupByDay(expensesNewestFirst: readonly Expense[]): TransactionListItem[] {
  const items: TransactionListItem[] = [];
  let header: Extract<TransactionListItem, { kind: 'header' }> | undefined;

  for (const expense of expensesNewestFirst) {
    if (!header || header.dateKey !== expense.localDate) {
      header = {
        kind: 'header',
        key: `day-${expense.localDate}`,
        dateKey: expense.localDate,
        spentMinor: 0,
        incomeMinor: 0,
      };
      items.push(header);
    }
    if (expense.type === 'income') {
      header.incomeMinor += expense.amountMinor;
    } else {
      header.spentMinor += expense.amountMinor;
    }
    items.push({ kind: 'expense', key: expense.id, expense });
  }
  return items;
}
