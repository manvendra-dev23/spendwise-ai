import { groupByDay } from '../grouping';
import type { Expense } from '../types';

const expense = (
  id: string,
  localDate: string,
  amountMinor: number,
  type: Expense['type'] = 'expense',
) => ({ id, localDate, amountMinor, type } as Expense);

describe('groupByDay', () => {
  it('inserts a header per day with that day’s totals', () => {
    const items = groupByDay([
      expense('a', '2026-12-24', 45000),
      expense('b', '2026-12-24', 8000),
      expense('c', '2026-12-24', 100000, 'income'),
      expense('d', '2026-12-20', 1500),
    ]);

    expect(items.map(item => (item.kind === 'header' ? `H:${item.dateKey}` : item.key))).toEqual([
      'H:2026-12-24',
      'a',
      'b',
      'c',
      'H:2026-12-20',
      'd',
    ]);
    expect(items[0]).toMatchObject({ spentMinor: 53000, incomeMinor: 100000 });
    expect(items[4]).toMatchObject({ spentMinor: 1500, incomeMinor: 0 });
  });

  it('returns nothing for no expenses', () => {
    expect(groupByDay([])).toEqual([]);
  });
});
