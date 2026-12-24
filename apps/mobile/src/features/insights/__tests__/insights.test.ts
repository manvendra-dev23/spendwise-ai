import { createTestDatabase } from '../../../db/testing/sqlJsExecutor';
import { createExpenseRepository } from '../../expenses/repository';
import type { ExpenseInput } from '../../expenses/types';
import { createInsightsRepository } from '../repository';

let seq = 0;

async function setup() {
  const { db } = await createTestDatabase();
  const expenses = createExpenseRepository(db, {
    now: () => new Date('2026-12-24T08:00:00.000Z'),
    newId: () => `id-${String(++seq).padStart(4, '0')}`,
    timeZone: () => 'Asia/Kolkata',
  });
  return { expenses, insights: createInsightsRepository(db) };
}

/** Local noon on a day, so local_date is exactly that day. */
const on = (dateKey: string, amountMinor: number, categoryId = 'food'): ExpenseInput => {
  const [y, m, d] = dateKey.split('-').map(Number) as [number, number, number];
  return { amountMinor, categoryId, occurredAt: new Date(y, m - 1, d, 12) };
};

describe('dailySpending', () => {
  it('returns every day of the month, summing each day and filling gaps with 0', async () => {
    const { expenses, insights } = await setup();
    await expenses.createMany([
      on('2026-12-01', 10000),
      on('2026-12-01', 5000, 'transport'),
      on('2026-12-24', 45000),
      on('2026-12-31', 100),
    ]);
    const days = await insights.dailySpending('2026-12');
    expect(days).toHaveLength(31);
    expect(days[0]).toEqual({ dateKey: '2026-12-01', day: 1, totalMinor: 15000 });
    expect(days[1]?.totalMinor).toBe(0);
    expect(days[23]?.totalMinor).toBe(45000);
    expect(days[30]).toEqual({ dateKey: '2026-12-31', day: 31, totalMinor: 100 });
  });

  it('ignores income, deleted expenses and other months', async () => {
    const { expenses, insights } = await setup();
    const [, deleted] = await expenses.createMany([
      on('2026-12-10', 1000),
      on('2026-12-10', 2000),
      on('2026-12-10', 999999, 'income'),
      on('2026-11-30', 7000),
      on('2027-01-01', 8000),
    ]);
    await expenses.softDelete(deleted!.id);
    const days = await insights.dailySpending('2026-12');
    expect(days.reduce((sum, d) => sum + d.totalMinor, 0)).toBe(1000);
  });

  it('knows February has 28 days', async () => {
    const { insights } = await setup();
    expect(await insights.dailySpending('2027-02')).toHaveLength(28);
  });
});

describe('monthlyTotals', () => {
  it('returns the last N months oldest first, across a year boundary, with gaps as 0', async () => {
    const { expenses, insights } = await setup();
    await expenses.createMany([
      on('2026-10-05', 30000),
      on('2026-12-02', 10000),
      on('2026-12-20', 5000, 'transport'),
      on('2026-12-01', 5000000, 'income'),
      on('2027-01-03', 2000),
      on('2026-07-31', 123), // outside the 6-month window
    ]);
    const months = await insights.monthlyTotals('2027-01', 6);
    expect(months.map(m => m.monthKey)).toEqual([
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
      '2027-01',
    ]);
    expect(months.map(m => m.spentMinor)).toEqual([0, 0, 30000, 0, 15000, 2000]);
    expect(months[4]?.incomeMinor).toBe(5000000);
  });
});
