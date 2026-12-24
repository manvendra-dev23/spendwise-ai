import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useInsightsRepository } from '../../db/DatabaseProvider';

// Under ['expenses', …] so every expense write (which invalidates ['expenses'])
// refreshes the charts too.
export const insightKeys = {
  daily: (monthKey: string) => ['expenses', 'insights', 'daily', monthKey] as const,
  monthly: (endMonthKey: string, count: number) =>
    ['expenses', 'insights', 'monthly', endMonthKey, count] as const,
};

export function useDailySpending(monthKey: string) {
  const repository = useInsightsRepository();
  return useQuery({
    queryKey: insightKeys.daily(monthKey),
    placeholderData: keepPreviousData,
    queryFn: () => repository.dailySpending(monthKey),
  });
}

export function useMonthlyTotals(endMonthKey: string, count = 6) {
  const repository = useInsightsRepository();
  return useQuery({
    queryKey: insightKeys.monthly(endMonthKey, count),
    placeholderData: keepPreviousData,
    queryFn: () => repository.monthlyTotals(endMonthKey, count),
  });
}
