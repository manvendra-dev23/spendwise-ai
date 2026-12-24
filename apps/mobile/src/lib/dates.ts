/**
 * Date helpers. Expenses store an exact UTC instant (`occurred_at`) AND the user's
 * local calendar day (`local_date`, "YYYY-MM-DD"). Grouping and month filters use
 * the local day, so "today" means the user's today, not UTC's.
 */

const pad = (value: number) => String(value).padStart(2, '0');

/** "YYYY-MM-DD" in the device's local timezone. */
export function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "YYYY-MM" in the device's local timezone. */
export function toMonthKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

function parseMonthKey(monthKey: string): { year: number; month: number } {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match?.[1] || !match[2]) {
    throw new Error(`Invalid month key: ${monthKey}`);
  }
  return { year: Number(match[1]), month: Number(match[2]) };
}

/** Local noon on that day: safe from DST and midnight edge cases. */
export function dateFromKey(dateKey: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match?.[1] || !match[2] || !match[3]) {
    throw new Error(`Invalid date key: ${dateKey}`);
  }
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
}

export function addMonths(monthKey: string, delta: number): string {
  const { year, month } = parseMonthKey(monthKey);
  return toMonthKey(new Date(year, month - 1 + delta, 1, 12));
}

/** Half-open range of local_date keys: start <= local_date < end. */
export function monthDateRange(monthKey: string): { start: string; end: string } {
  return { start: `${monthKey}-01`, end: `${addMonths(monthKey, 1)}-01` };
}

/** Number of days in a month: daysInMonth('2026-02') === 28. */
export function daysInMonth(monthKey: string): number {
  const { year, month } = parseMonthKey(monthKey);
  return new Date(year, month, 0, 12).getDate();
}

/** Today's date with the time-of-day of `now`, moved to `dateKey`'s calendar day. */
export function withDay(dateKey: string, now: Date): Date {
  const day = dateFromKey(dateKey);
  day.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());
  return day;
}

export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function formatMonthLabel(monthKey: string, locale = 'en-IN'): string {
  const { year, month } = parseMonthKey(monthKey);
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(
    new Date(year, month - 1, 1, 12),
  );
}

/** "Today", "Yesterday", or e.g. "Mon, 21 Dec" (adds the year if it isn't this year). */
export function formatDayLabel(dateKey: string, now: Date, locale = 'en-IN'): string {
  const todayKey = toLocalDateKey(now);
  if (dateKey === todayKey) {
    return 'Today';
  }
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12);
  if (dateKey === toLocalDateKey(yesterday)) {
    return 'Yesterday';
  }
  const date = dateFromKey(dateKey);
  const sameYear = date.getFullYear() === now.getFullYear();
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(date);
}

/** `dateKey` moved by `days` calendar days ("2026-12-31" + 1 -> "2027-01-01"). */
export function addDaysToKey(dateKey: string, days: number): string {
  const date = dateFromKey(dateKey);
  date.setDate(date.getDate() + days);
  return toLocalDateKey(date);
}

/**
 * ISO 8601 with the device's UTC offset, e.g. "2026-12-23T13:00:00+05:30".
 * The API wants the user's wall-clock time *and* offset to resolve "yesterday".
 */
export function toIsoWithOffset(date: Date): string {
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  return (
    `${toLocalDateKey(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
      date.getSeconds(),
    )}` + `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  );
}

/** The next time the clock shows hour:minute (today if still ahead, else tomorrow). */
export function nextOccurrence(hour: number, minute: number, now: Date): Date {
  const next = new Date(now);
  next.setHours(hour, minute, 0, 0);
  if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1);
  return next;
}
