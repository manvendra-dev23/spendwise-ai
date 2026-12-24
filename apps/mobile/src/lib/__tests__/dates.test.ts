import {
  addDaysToKey,
  addMonths,
  dateFromKey,
  daysInMonth,
  formatDayLabel,
  formatMonthLabel,
  monthDateRange,
  nextOccurrence,
  toIsoWithOffset,
  toLocalDateKey,
  toMonthKey,
  withDay,
} from '../dates';

// Dates are built with local-time constructors, so these tests pass in any timezone.
const now = new Date(2026, 11, 24, 21, 30); // 24 Dec 2026, 9:30 pm local

describe('date keys', () => {
  it('formats local date and month keys with zero padding', () => {
    expect(toLocalDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(toMonthKey(new Date(2026, 8, 1))).toBe('2026-09');
  });

  it('round-trips a date key', () => {
    expect(toLocalDateKey(dateFromKey('2026-02-28'))).toBe('2026-02-28');
  });

  it('adds months across year boundaries', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2026-03', -14)).toBe('2025-01');
  });

  it('builds a half-open month range', () => {
    expect(monthDateRange('2026-12')).toEqual({ start: '2026-12-01', end: '2027-01-01' });
  });

  it('moves a time of day onto another calendar day', () => {
    const moved = withDay('2026-12-20', now);
    expect(toLocalDateKey(moved)).toBe('2026-12-20');
    expect(moved.getHours()).toBe(21);
    expect(moved.getMinutes()).toBe(30);
  });

  it('rejects malformed keys', () => {
    expect(() => dateFromKey('24/12/2026')).toThrow();
    expect(() => addMonths('2026-1', 1)).toThrow();
  });
});

describe('labels', () => {
  it('says Today / Yesterday for recent days', () => {
    expect(formatDayLabel('2026-12-24', now)).toBe('Today');
    expect(formatDayLabel('2026-12-23', now)).toBe('Yesterday');
  });

  it('handles "yesterday" across a month boundary', () => {
    expect(formatDayLabel('2026-11-30', new Date(2026, 11, 1, 9))).toBe('Yesterday');
  });

  it('formats older days, adding the year only when it differs', () => {
    expect(formatDayLabel('2026-12-21', now)).toBe('Mon, 21 Dec');
    expect(formatDayLabel('2025-12-21', now)).toBe('Sun, 21 Dec, 2025');
  });

  it('formats a month label', () => {
    expect(formatMonthLabel('2026-12')).toBe('December 2026');
  });
});

describe('addDaysToKey', () => {
  it('crosses month and year boundaries', () => {
    expect(addDaysToKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToKey('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('toIsoWithOffset', () => {
  it('formats wall-clock time with the device offset and round-trips to the same instant', () => {
    const date = new Date(2026, 11, 23, 13, 5, 9);
    const iso = toIsoWithOffset(date);
    expect(iso).toMatch(/^2026-12-23T13:05:09[+-]\d{2}:\d{2}$/);
    expect(new Date(iso).getTime()).toBe(date.getTime());
  });
});

describe('daysInMonth', () => {
  it.each([
    ['2026-12', 31],
    ['2026-11', 30],
    ['2027-02', 28],
    ['2028-02', 29],
  ])('%s has %i days', (monthKey, days) => {
    expect(daysInMonth(monthKey)).toBe(days);
  });
});

describe('nextOccurrence (daily reminder)', () => {
  const at = (h: number, m: number, d = 24) => new Date(2026, 11, d, h, m);

  it('is later today when the time is still ahead', () => {
    expect(nextOccurrence(21, 0, at(9, 15))).toEqual(at(21, 0));
  });

  it('is tomorrow when the time has passed, or is right now', () => {
    expect(nextOccurrence(21, 0, at(22, 0))).toEqual(at(21, 0, 25));
    expect(nextOccurrence(21, 0, at(21, 0))).toEqual(at(21, 0, 25));
  });

  it('rolls over the month end', () => {
    expect(nextOccurrence(8, 30, new Date(2026, 11, 31, 9))).toEqual(new Date(2027, 0, 1, 8, 30));
  });
});
