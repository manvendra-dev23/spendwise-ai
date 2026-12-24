import { sql } from 'drizzle-orm';
import { createTestDatabase } from '../../../db/testing/sqlJsExecutor';
import type { BudgetRow } from '../../../db/schema';
import type { MonthSummary } from '../../expenses/types';
import { createBudgetRepository } from '../repository';
import { alertKey, alertsToSend, budgetStatuses, levelFor } from '../status';

let seq = 0;
let clock = new Date('2026-12-24T08:00:00.000Z');

async function setup() {
  const { db } = await createTestDatabase();
  const budgets = createBudgetRepository(db, {
    now: () => clock,
    newId: () => `b-${++seq}`,
  });
  return { db, budgets };
}

beforeEach(() => {
  seq = 0;
  clock = new Date('2026-12-24T08:00:00.000Z');
});

describe('budget repository', () => {
  it('creates, then replaces, one budget per category and one overall', async () => {
    const { budgets } = await setup();
    await budgets.set({ categoryId: 'food', limitMinor: 400000, currency: 'INR' });
    await budgets.set({ categoryId: null, limitMinor: 3000000, currency: 'INR' });
    clock = new Date('2026-12-25T08:00:00.000Z');
    const updated = await budgets.set({ categoryId: 'food', limitMinor: 500000, currency: 'INR' });

    expect(updated).toMatchObject({ id: 'b-1', limitMinor: 500000 });
    expect(updated.updatedAt).toBe('2026-12-25T08:00:00.000Z');
    const list = await budgets.list();
    expect(list.map(b => [b.categoryId, b.limitMinor])).toEqual([
      [null, 3000000],
      ['food', 500000],
    ]);
  });

  it('the database itself refuses a second overall budget or a duplicate category', async () => {
    const { db, budgets } = await setup();
    await budgets.set({ categoryId: null, limitMinor: 100, currency: 'INR' });
    await budgets.set({ categoryId: 'food', limitMinor: 100, currency: 'INR' });
    const insert = (id: string, category: string | null) =>
      db.run(
        sql`INSERT INTO budgets (id, category_id, limit_minor, currency, created_at, updated_at)
            VALUES (${id}, ${category}, 100, 'INR', 'x', 'x')`,
      );
    await expect(insert('dup-overall', null)).rejects.toThrow();
    await expect(insert('dup-food', 'food')).rejects.toThrow();
    await expect(insert('transport', 'transport')).resolves.toBeDefined();
  });

  it('rejects zero, negative and fractional limits', async () => {
    const { budgets } = await setup();
    for (const limitMinor of [0, -100, 10.5]) {
      await expect(
        budgets.set({ categoryId: null, limitMinor, currency: 'INR' }),
      ).rejects.toThrow();
    }
  });

  it('removes a budget', async () => {
    const { budgets } = await setup();
    await budgets.set({ categoryId: null, limitMinor: 100, currency: 'INR' });
    await budgets.set({ categoryId: 'food', limitMinor: 100, currency: 'INR' });
    await budgets.remove(null);
    expect((await budgets.list()).map(b => b.categoryId)).toEqual(['food']);
  });
});

const budget = (
  categoryId: string | null,
  limitMinor: number,
  id = categoryId ?? 'all',
): BudgetRow => ({
  id,
  categoryId,
  period: 'month',
  limitMinor,
  currency: 'INR',
  createdAt: 'x',
  updatedAt: 'x',
});

const summary = (spentMinor: number, byCategory: Record<string, number> = {}): MonthSummary => ({
  monthKey: '2026-12',
  spentMinor,
  incomeMinor: 0,
  expenseCount: 0,
  incomeCount: 0,
  byCategory: Object.entries(byCategory).map(([categoryId, totalMinor]) => ({
    categoryId,
    totalMinor,
    count: 1,
  })),
});

describe('budget status', () => {
  it.each([
    [0, 'ok'],
    [0.79, 'ok'],
    [0.8, 'warning'],
    [0.99, 'warning'],
    [1, 'over'],
    [2.5, 'over'],
  ] as const)('%s of the limit → %s', (ratio, level) => {
    expect(levelFor(ratio)).toBe(level);
  });

  it('measures overall against all spending and categories against their own; overall first', () => {
    const statuses = budgetStatuses(
      [budget('food', 10000), budget('transport', 10000), budget(null, 100000)],
      summary(60000, { food: 9000, shopping: 40000 }),
    );
    expect(
      statuses.map(s => [s.budget.categoryId, s.spentMinor, s.remainingMinor, s.level]),
    ).toEqual([
      [null, 60000, 40000, 'ok'],
      ['food', 9000, 1000, 'warning'],
      ['transport', 0, 10000, 'ok'],
    ]);
  });
});

describe('budget alerts', () => {
  const month = '2026-12';

  it('sends the 80% alert once', () => {
    const statuses = budgetStatuses([budget('food', 10000)], summary(8500, { food: 8500 }));
    const first = alertsToSend(statuses, month, new Set());
    expect(first.alerts.map(a => a.threshold)).toEqual([80]);
    expect(alertsToSend(statuses, month, new Set(first.markSent)).alerts).toEqual([]);
  });

  it('sends only "over budget" when spending jumps straight past 100%, and remembers both', () => {
    const statuses = budgetStatuses([budget('food', 10000)], summary(12000, { food: 12000 }));
    const { alerts, markSent } = alertsToSend(statuses, month, new Set());
    expect(alerts.map(a => a.threshold)).toEqual([100]);
    expect(markSent).toHaveLength(2);
  });

  it('after the 80% alert, crossing 100% sends the second alert', () => {
    const b = budget('food', 10000);
    const sent = new Set([alertKey(month, b, 80)]);
    const statuses = budgetStatuses([b], summary(10000, { food: 10000 }));
    expect(alertsToSend(statuses, month, sent).alerts.map(a => a.threshold)).toEqual([100]);
  });

  it('starts fresh in a new month, or when the limit changes', () => {
    const b = budget('food', 10000);
    const sent = new Set([alertKey(month, b, 80)]);
    const statuses = budgetStatuses([b], summary(9000, { food: 9000 }));
    expect(alertsToSend(statuses, '2027-01', sent).alerts).toHaveLength(1);
    const raised = budgetStatuses([budget('food', 11000)], summary(9000, { food: 9000 }));
    expect(alertsToSend(raised, month, sent).alerts).toHaveLength(1);
  });

  it('stays quiet under 80%', () => {
    const statuses = budgetStatuses([budget(null, 10000)], summary(7999));
    expect(alertsToSend(statuses, month, new Set())).toEqual({ alerts: [], markSent: [] });
  });
});
