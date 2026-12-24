import { formatMonthLabel } from '../../lib/dates';
import { formatMoney } from '../../lib/money';
import type { DayTotal, MonthTotal } from './repository';

/**
 * What a screen reader says for each chart. Skia draws pixels, which VoiceOver
 * and TalkBack can't read, so each chart gets a short text version of what it
 * shows.
 */
export function describeDailyChart(days: readonly DayTotal[], currency: string): string {
  const spendingDays = days.filter(d => d.totalMinor > 0);
  if (spendingDays.length === 0) return 'Daily spending chart: nothing spent this month.';
  const biggest = spendingDays.reduce((max, d) => (d.totalMinor > max.totalMinor ? d : max));
  const dayWord = spendingDays.length === 1 ? 'day' : 'days';
  return `Daily spending chart: spending on ${spendingDays.length} ${dayWord}. Highest on day ${
    biggest.day
  }, ${formatMoney(biggest.totalMinor, { currency })}.`;
}

export function describeMonthChart(months: readonly MonthTotal[], currency: string): string {
  const parts = months.map(
    m => `${formatMonthLabel(m.monthKey)} ${formatMoney(m.spentMinor, { currency })}`,
  );
  return `Spending by month: ${parts.join(', ')}.`;
}
