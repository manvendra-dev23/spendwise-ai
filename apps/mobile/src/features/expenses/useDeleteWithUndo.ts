import { useCallback } from 'react';
import { useSnackbar } from '../../ui';
import { useDeleteExpense, useRestoreExpense } from './hooks';

/**
 * Soft-deletes and offers "Undo" in a snackbar (no confirmation dialog needed).
 * Fire-and-forget for callers: failures are reported in the snackbar.
 */
export function useDeleteWithUndo() {
  const { mutateAsync: softDelete } = useDeleteExpense();
  const { mutateAsync: restore } = useRestoreExpense();
  const show = useSnackbar(state => state.show);

  return useCallback(
    (id: string) => {
      softDelete(id)
        .then(() =>
          show({
            message: 'Expense deleted',
            actionLabel: 'Undo',
            onAction: () => {
              restore(id).catch(() => show({ message: 'Couldn’t restore that expense' }));
            },
          }),
        )
        .catch(() => show({ message: 'Couldn’t delete that expense' }));
    },
    [softDelete, restore, show],
  );
}
