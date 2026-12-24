import type { BudgetRow } from '../../db/schema';
import type { MonthSummary } from '../expenses/types';

export type BudgetLevel = 'ok' | 'warning' | 'over';
export type AlertThreshold = 80 | 100;

/** From this share of the limit on, a budget is "warning" (and an alert goes out). */
export const WARNING_RATIO = 0.8;

export interface BudgetStatus {
  budget: BudgetRow;
  spentMinor: number;
  /** Negative when over budget. */
  remainingMinor: number;
  /** spent / limit (1 = exactly used up; can exceed 1). */
  ratio: number;
  level: BudgetLevel;
}

export function levelFor(ratio: number): BudgetLevel {
  if (ratio >= 1) return 'over';
  if (ratio >= WARNING_RATIO) return 'warning';
  return 'ok';
}

/** Each budget against this month's spending. Overall first, then the most-used category first. */
export function budgetStatuses(budgets: BudgetRow[], summary: MonthSummary): BudgetStatus[] {
  const spentByCategory = new Map(summary.byCategory.map(c => [c.categoryId, c.totalMinor]));
  const statuses = budgets.map(budget => {
    const spentMinor =
      budget.categoryId === null ? summary.spentMinor : spentByCategory.get(budget.categoryId) ?? 0;
    const ratio = spentMinor / budget.limitMinor;
    return {
      budget,
      spentMinor,
      remainingMinor: budget.limitMinor - spentMinor,
      ratio,
      level: levelFor(ratio),
    };
  });
  return statuses.sort((a, b) => {
    if ((a.budget.categoryId === null) !== (b.budget.categoryId === null)) {
      return a.budget.categoryId === null ? -1 : 1;
    }
    return b.ratio - a.ratio;
  });
}

export interface BudgetAlert {
  status: BudgetStatus;
  threshold: AlertThreshold;
}

/**
 * Remembered alerts are keyed by month, budget AND limit: a new month, or a
 * changed limit, starts fresh. Raising the limit after an alert re-arms it.
 */
export const alertKey = (monthKey: string, budget: BudgetRow, threshold: AlertThreshold) =>
  `${monthKey}:${budget.id}:${budget.limitMinor}:${threshold}`;

/**
 * Which alerts to send now, and which keys to remember. Only the highest
 * threshold crossed is sent: jumping from 50% to 120% sends "over budget",
 * not two notifications, and 80% is remembered as done too.
 */
export function alertsToSend(
  statuses: BudgetStatus[],
  monthKey: string,
  alreadySent: ReadonlySet<string>,
): { alerts: BudgetAlert[]; markSent: string[] } {
  const alerts: BudgetAlert[] = [];
  const markSent: string[] = [];
  for (const status of statuses) {
    if (status.level === 'ok') continue;
    const reached: AlertThreshold[] = status.level === 'over' ? [80, 100] : [80];
    const fresh = reached.filter(t => !alreadySent.has(alertKey(monthKey, status.budget, t)));
    if (fresh.length === 0) continue;
    alerts.push({ status, threshold: Math.max(...fresh) as AlertThreshold });
    markSent.push(...fresh.map(t => alertKey(monthKey, status.budget, t)));
  }
  return { alerts, markSent };
}
