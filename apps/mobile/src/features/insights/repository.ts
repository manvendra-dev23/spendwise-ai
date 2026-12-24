import { and, eq, gte, isNull, lt, sql } from 'drizzle-orm';
import type { AppDatabase } from '../../db/createDatabase';
import { expenses } from '../../db/schema';
import { addMonths, daysInMonth, monthDateRange } from '../../lib/dates';

export interface DayTotal {
  /** "YYYY-MM-DD" */
  dateKey: string;
  /** 1–31, for chart axes. */
  day: number;
  totalMinor: number;
}

export interface MonthTotal {
  /** "YYYY-MM" */
  monthKey: string;
  spentMinor: number;
  incomeMinor: number;
}

/**
 * Read-only aggregations for the Insights charts. SQL does the summing
 * (GROUP BY on the indexed `local_date`); JS only fills in the empty days/months
 * so charts get a continuous series.
 */
export function createInsightsRepository(db: AppDatabase) {
  const notDeleted = isNull(expenses.deletedAt);

  return {
    /** Spending per day of the month, one entry per day (0 when nothing was spent). */
    async dailySpending(monthKey: string): Promise<DayTotal[]> {
      const { start, end } = monthDateRange(monthKey);
      const rows = await db
        .select({
          dateKey: expenses.localDate,
          totalMinor: sql<number>`sum(${expenses.amountMinor})`.mapWith(Number),
        })
        .from(expenses)
        .where(
          and(
            notDeleted,
            eq(expenses.type, 'expense'),
            gte(expenses.localDate, start),
            lt(expenses.localDate, end),
          ),
        )
        .groupBy(expenses.localDate);

      const byDay = new Map(rows.map(row => [row.dateKey, row.totalMinor]));
      return Array.from({ length: daysInMonth(monthKey) }, (_, index) => {
        const day = index + 1;
        const dateKey = `${monthKey}-${String(day).padStart(2, '0')}`;
        return { dateKey, day, totalMinor: byDay.get(dateKey) ?? 0 };
      });
    },

    /** Spent and received per month for the `count` months ending at `endMonthKey`, oldest first. */
    async monthlyTotals(endMonthKey: string, count = 6): Promise<MonthTotal[]> {
      const firstMonth = addMonths(endMonthKey, -(count - 1));
      const month = sql<string>`substr(${expenses.localDate}, 1, 7)`;
      const rows = await db
        .select({
          monthKey: month,
          type: expenses.type,
          totalMinor: sql<number>`sum(${expenses.amountMinor})`.mapWith(Number),
        })
        .from(expenses)
        .where(
          and(
            notDeleted,
            gte(expenses.localDate, monthDateRange(firstMonth).start),
            lt(expenses.localDate, monthDateRange(endMonthKey).end),
          ),
        )
        .groupBy(month, expenses.type);

      const totals = Array.from({ length: count }, (_, index) => ({
        monthKey: addMonths(firstMonth, index),
        spentMinor: 0,
        incomeMinor: 0,
      }));
      const byMonth = new Map(totals.map(total => [total.monthKey, total]));
      for (const row of rows) {
        const total = byMonth.get(row.monthKey);
        if (!total) continue;
        if (row.type === 'income') total.incomeMinor += row.totalMinor;
        else total.spentMinor += row.totalMinor;
      }
      return totals;
    },
  };
}

export type InsightsRepository = ReturnType<typeof createInsightsRepository>;
