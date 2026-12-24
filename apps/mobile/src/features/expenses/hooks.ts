import { useMemo } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useExpenseRepository } from '../../db/DatabaseProvider';
import type { CategoryRow } from '../../db/schema';
import type { ReparsePayload } from '../outbox/types';
import type { ExpenseInput } from './types';

export const expenseKeys = {
  all: ['expenses'] as const,
  month: (monthKey: string) => ['expenses', 'month', monthKey] as const,
  summary: (monthKey: string) => ['expenses', 'summary', monthKey] as const,
  recent: (limit: number) => ['expenses', 'recent', limit] as const,
  detail: (id: string) => ['expenses', 'detail', id] as const,
};

export const categoryKeys = { all: ['categories'] as const };

export function useMonthExpenses(monthKey: string) {
  const repository = useExpenseRepository();
  return useQuery({
    queryKey: expenseKeys.month(monthKey),
    // Switching month keeps the old month on screen until the new one is read,
    // instead of flashing "Nothing this month".
    placeholderData: keepPreviousData,
    queryFn: () => repository.listByMonth(monthKey),
  });
}

export function useMonthSummary(monthKey: string) {
  const repository = useExpenseRepository();
  return useQuery({
    queryKey: expenseKeys.summary(monthKey),
    placeholderData: keepPreviousData,
    queryFn: () => repository.monthSummary(monthKey),
  });
}

export function useRecentExpenses(limit = 5) {
  const repository = useExpenseRepository();
  return useQuery({
    queryKey: expenseKeys.recent(limit),
    queryFn: () => repository.listRecent(limit),
  });
}

export function useExpense(id: string) {
  const repository = useExpenseRepository();
  return useQuery({
    queryKey: expenseKeys.detail(id),
    // TanStack Query doesn't allow `undefined` as data, so "not found" is null.
    queryFn: async () => (await repository.getById(id)) ?? null,
  });
}

export function useCategories() {
  const repository = useExpenseRepository();
  const query = useQuery({
    queryKey: categoryKeys.all,
    queryFn: () => repository.listCategories(),
  });
  const byId = useMemo(
    () => new Map<string, CategoryRow>((query.data ?? []).map(category => [category.id, category])),
    [query.data],
  );
  return { categories: query.data ?? [], byId, isLoading: query.isLoading };
}

/** Every write invalidates all expense queries: lists, summaries and details refresh. */
function useInvalidateExpenses() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: expenseKeys.all });
}

export function useCreateExpense() {
  const repository = useExpenseRepository();
  const invalidate = useInvalidateExpenses();
  return useMutation({
    mutationFn: (input: ExpenseInput) => repository.create(input),
    onSuccess: invalidate,
  });
}

export function useUpdateExpense() {
  const repository = useExpenseRepository();
  const invalidate = useInvalidateExpenses();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<ExpenseInput> }) =>
      repository.update(id, patch),
    onSuccess: invalidate,
  });
}

export function useDeleteExpense() {
  const repository = useExpenseRepository();
  const invalidate = useInvalidateExpenses();
  return useMutation({
    mutationFn: (id: string) => repository.softDelete(id),
    onSuccess: invalidate,
  });
}

export function useRestoreExpense() {
  const repository = useExpenseRepository();
  const invalidate = useInvalidateExpenses();
  return useMutation({
    mutationFn: (id: string) => repository.restore(id),
    onSuccess: invalidate,
  });
}

/** Saves several expenses (one voice utterance can contain many), then refreshes once. */
export function useCreateExpenses() {
  const repository = useExpenseRepository();
  const invalidate = useInvalidateExpenses();
  return useMutation({
    mutationFn: ({
      inputs,
      reparse,
    }: {
      inputs: ExpenseInput[];
      /** Queue an AI re-read (expenses parsed on-device, saved untouched). */
      reparse?: Omit<ReparsePayload, 'expenseIds'>;
    }) => repository.createMany(inputs, { reparse }),
    // Also on error: some rows may have been written before the failure.
    onSettled: invalidate,
  });
}

/** Soft-deletes several expenses (the "Undo" of a multi-save). */
export function useDeleteExpenses() {
  const repository = useExpenseRepository();
  const invalidate = useInvalidateExpenses();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      for (const id of ids) {
        await repository.softDelete(id);
      }
    },
    onSettled: invalidate,
  });
}

/** "Looks right": clears the AI-pending / needs-review state. */
export function useMarkReviewed() {
  const repository = useExpenseRepository();
  const invalidate = useInvalidateExpenses();
  return useMutation({
    mutationFn: (id: string) => repository.markReviewed(id),
    onSuccess: invalidate,
  });
}
