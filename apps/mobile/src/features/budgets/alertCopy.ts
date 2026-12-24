import { formatMoney } from '../../lib/money';
import type { BudgetAlert } from './status';

/** Notification text for a budget alert. `label` is the category name, or null for overall. */
export function budgetAlertText(
  { status, threshold }: BudgetAlert,
  label: string | null,
): { title: string; body: string } {
  const currency = status.budget.currency;
  const spent = formatMoney(status.spentMinor, { currency });
  const limit = formatMoney(status.budget.limitMinor, { currency });
  const name = label ? `${label} budget` : 'Monthly budget';
  if (threshold === 100) {
    const over = formatMoney(-status.remainingMinor, { currency });
    return {
      title: `${name} used up`,
      body:
        status.remainingMinor < 0
          ? `${spent} of ${limit} — ${over} over this month.`
          : `${spent} of ${limit} spent this month.`,
    };
  }
  return {
    title: `${name}: ${Math.floor(status.ratio * 100)}% used`,
    body: `${spent} of ${limit}. ${formatMoney(status.remainingMinor, {
      currency,
    })} left this month.`,
  };
}
