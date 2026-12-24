import { SearchX } from 'lucide-react-native';
import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ExpenseForm } from '../features/expenses/components/ExpenseForm';
import { useCreateExpense, useExpense, useUpdateExpense } from '../features/expenses/hooks';
import { useDeleteWithUndo } from '../features/expenses/useDeleteWithUndo';
import type { ExpenseInput } from '../features/expenses/types';
import { useSettingsStore } from '../features/settings/store';
import { formatMoney } from '../lib/money';
import type { RootStackParamList } from '../navigation/types';
import { EmptyState, useSnackbar } from '../ui';

type Props = NativeStackScreenProps<RootStackParamList, 'AddManual'>;

export function AddManualScreen({ navigation, route }: Props) {
  const expenseId = route.params?.expenseId;
  const existing = useExpense(expenseId ?? '');
  const create = useCreateExpense();
  const update = useUpdateExpense();
  const deleteWithUndo = useDeleteWithUndo();
  const setLastPaymentMethod = useSettingsStore(state => state.setLastPaymentMethod);
  const showSnackbar = useSnackbar(state => state.show);

  const save = async (input: ExpenseInput) => {
    setLastPaymentMethod(input.paymentMethod ?? null);
    if (expenseId) {
      await update.mutateAsync({ id: expenseId, patch: input });
      navigation.goBack();
      showSnackbar({ message: 'Changes saved' });
      return;
    }
    const created = await create.mutateAsync(input);
    navigation.goBack();
    showSnackbar({
      message: `Saved ${formatMoney(created.amountMinor, { currency: created.currency })}`,
      actionLabel: 'Undo',
      onAction: () => deleteWithUndo(created.id),
    });
  };

  const onSubmit = (input: ExpenseInput) => {
    save(input).catch((error: unknown) => {
      showSnackbar({
        message: error instanceof Error ? error.message : 'Couldn’t save the expense',
      });
    });
  };

  if (expenseId && existing.isLoading) {
    return null;
  }
  if (expenseId && !existing.data) {
    return (
      <ScrollView className="flex-1 bg-background" contentContainerStyle={styles.content}>
        <EmptyState icon={SearchX} title="Expense not found" body="It may have been deleted." />
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        className="flex-1"
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <ExpenseForm
          initial={existing.data ?? undefined}
          submitLabel={expenseId ? 'Save changes' : 'Save expense'}
          submitting={create.isPending || update.isPending}
          onSubmit={onSubmit}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 48 },
});
