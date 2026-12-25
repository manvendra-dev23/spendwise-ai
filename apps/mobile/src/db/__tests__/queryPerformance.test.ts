import { createDatabase } from '../createDatabase';
import type { SqlExecutor } from '../executor';
import { runMigrations } from '../migrate';
import { seedDefaultCategories } from '../seed';
import { createSqlJsExecutor } from '../testing/sqlJsExecutor';
import { createExpenseRepository } from '../../features/expenses/repository';
import { createInsightsRepository } from '../../features/insights/repository';

// Jest runs in Node, but the app's tsconfig has no Node types.
declare const process: {
  env: Record<string, string | undefined>;
  hrtime: { bigint(): bigint };
};

const ROWS = 10_000;
const CATEGORIES = ['food', 'groceries', 'transport', 'shopping', 'bills', 'health', 'other'];

/** Executor that remembers the SQL it ran, so we can EXPLAIN exactly what the repositories send. */
function recording(inner: SqlExecutor) {
  const log: { sql: string; params: readonly unknown[] }[] = [];
  const executor: SqlExecutor = {
    query: (sql, params = []) => {
      log.push({ sql, params });
      return inner.query(sql, params);
    },
  };
  return { executor, log };
}

async function setup() {
  const inner = await createSqlJsExecutor();
  await runMigrations(inner);
  const { executor, log } = recording(inner);
  const db = createDatabase(executor);
  await seedDefaultCategories(db);
  let seq = 0;
  const expenses = createExpenseRepository(db, {
    newId: () => `e-${String(++seq).padStart(6, '0')}`,
    timeZone: () => 'Asia/Kolkata',
  });
  // ~3 years of heavy use, spread evenly, 5% soft-deleted.
  const start = new Date(2024, 0, 1).getTime();
  const span = new Date(2026, 11, 25).getTime() - start;
  for (let batch = 0; batch < ROWS / 500; batch++) {
    await expenses.createMany(
      Array.from({ length: 500 }, (_, i) => {
        const n = batch * 500 + i;
        return {
          amountMinor: 1000 + ((n * 7919) % 200000),
          categoryId: CATEGORIES[n % CATEGORIES.length]!,
          occurredAt: new Date(start + (span * n) / ROWS),
        };
      }),
    );
  }
  await inner.query(
    "UPDATE expenses SET deleted_at = '2026-12-01T00:00:00.000Z' WHERE rowid % 20 = 0",
  );
  return { inner, log, expenses, insights: createInsightsRepository(db) };
}

async function plan(inner: SqlExecutor, sql: string, params: readonly unknown[]) {
  const rows = await inner.query(`EXPLAIN QUERY PLAN ${sql}`, params);
  return rows.map(row => String(row[3])).join(' | ');
}

async function measure(fn: () => Promise<unknown>, runs = 15) {
  const times: number[] = [];
  for (let i = 0; i < runs; i++) {
    const t0 = process.hrtime.bigint();
    await fn();
    times.push(Number(process.hrtime.bigint() - t0) / 1e6);
  }
  times.sort((a, b) => a - b);
  return times[Math.floor(runs / 2)]!;
}

/**
 * Guards the index design (see `expenses_active_date_idx` in schema.ts): every
 * screen query must use it, and the lists must come out of the index already
 * sorted. Plans are asserted, timings only printed: `PERF=1 pnpm jest queryPerformance`.
 * No ANALYZE, because the app never runs it: this is the planner the phone gets.
 */
describe(`query plans at ${ROWS} expenses (no ANALYZE, like the phone)`, () => {
  let ctx: Awaited<ReturnType<typeof setup>>;
  beforeAll(async () => {
    ctx = await setup();
  }, 120_000);

  const cases: [string, (c: typeof ctx) => Promise<unknown>][] = [
    ['listByMonth', c => c.expenses.listByMonth('2026-12')],
    ['listRecent', c => c.expenses.listRecent(5)],
    ['monthSummary', c => c.expenses.monthSummary('2026-12')],
    ['dailySpending', c => c.insights.dailySpending('2026-12')],
    ['monthlyTotals', c => c.insights.monthlyTotals('2026-12', 6)],
  ];

  it.each(cases)('%s uses the active-rows index without sorting rows', async (name, run) => {
    ctx.log.length = 0;
    await run(ctx);
    const query = ctx.log.at(-1)!;
    const queryPlan = await plan(ctx.inner, query.sql, query.params);
    expect(queryPlan).toContain('USING INDEX expenses_active_date_idx');
    expect(queryPlan).not.toContain('TEMP B-TREE FOR ORDER BY');
    expect(queryPlan).not.toContain('TEMP B-TREE FOR LAST');
    if (process.env.PERF) {
      console.log(`${name}: ${(await measure(() => run(ctx))).toFixed(2)} ms | ${queryPlan}`);
    }
  });
});
