import { describeDailyChart, describeMonthChart } from '../chartDescriptions';

describe('chart descriptions', () => {
  it('summarises the daily chart: spending days and the highest day', () => {
    const days = [
      { dateKey: '2026-12-01', day: 1, totalMinor: 0 },
      { dateKey: '2026-12-02', day: 2, totalMinor: 45000 },
      { dateKey: '2026-12-03', day: 3, totalMinor: 343500 },
      { dateKey: '2026-12-04', day: 4, totalMinor: 0 },
    ];
    expect(describeDailyChart(days, 'INR')).toBe(
      'Daily spending chart: spending on 2 days. Highest on day 3, ₹3,435.',
    );
  });

  it('says so when nothing was spent', () => {
    expect(describeDailyChart([{ dateKey: '2026-12-01', day: 1, totalMinor: 0 }], 'INR')).toBe(
      'Daily spending chart: nothing spent this month.',
    );
  });

  it('lists every month in the trend chart', () => {
    const months = [
      { monthKey: '2026-11', spentMinor: 0, incomeMinor: 0 },
      { monthKey: '2026-12', spentMinor: 530700, incomeMinor: 0 },
    ];
    expect(describeMonthChart(months, 'INR')).toBe(
      'Spending by month: November 2026 ₹0, December 2026 ₹5,307.',
    );
  });
});
