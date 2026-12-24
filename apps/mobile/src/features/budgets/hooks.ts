import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useBudgetRepository, useExpenseRepository } from '../../db/DatabaseProvider';
import { toMonthKey } from '../../lib/dates';
import { useMonthSummary } from '../expenses/hooks';
import type { BudgetInput } from './repository';
import { sentAlerts } from './sentAlerts';
import { alertsToSend, budgetStatuses } from './status';

export const budgetKeys = { all: ['budgets'] as const };

export function useBudgets() {
  const repository = useBudgetRepository();
  return useQuery({ queryKey: budgetKeys.all, queryFn: () => repository.list() });
}

/** Every budget against the month's spending (overall first). */
export function useBudgetStatuses(monthKey: string) {
  const { data: budgets } = useBudgets();
  const { data: summary } = useMonthSummary(monthKey);
  return useMemo(
    () => (budgets && summary ? budgetStatuses(budgets, summary) : undefined),
    [budgets, summary],
  );
}

export function useSetBudget() {
  const repository = useBudgetRepository();
  const expenses = useExpenseRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: BudgetInput) => {
      const saved = await repository.set(input);
      // Setting a limit you're already past isn't news: remember those thresholds
      // as sent so the alert watcher doesn't notify about what you just did.
      const monthKey = toMonthKey(new Date());
      const statuses = budgetStatuses([saved], await expenses.monthSummary(monthKey));
      sentAlerts.add(monthKey, alertsToSend(statuses, monthKey, sentAlerts.get()).markSent);
      return saved;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: budgetKeys.all }),
  });
}

export function useRemoveBudget() {
  const repository = useBudgetRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (categoryId: string | null) => repository.remove(categoryId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: budgetKeys.all }),
  });
}
