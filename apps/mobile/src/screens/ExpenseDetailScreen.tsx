import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCategories, useExpense, useMarkReviewed } from '../features/expenses/hooks';
import { useDeleteWithUndo } from '../features/expenses/useDeleteWithUndo';
import { formatDayLabel } from '../lib/dates';
import { formatMoney } from '../lib/money';
import type { RootStackParamList } from '../navigation/types';
import { Button, Card, EmptyState } from '../ui';

type Props = NativeStackScreenProps<RootStackParamList, 'ExpenseDetail'>;

const PAYMENT_LABELS: Record<string, string> = {
  upi: 'UPI',
  cash: 'Cash',
  card: 'Card',
  other: 'Other',
};

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between gap-4 py-3">
      <Text className="text-base text-muted">{label}</Text>
      <Text className="flex-1 text-right text-base text-foreground">{value}</Text>
    </View>
  );
}

export function ExpenseDetailScreen({ navigation, route }: Props) {
  const { data: expense, isLoading } = useExpense(route.params.id);
  const { byId } = useCategories();
  const deleteWithUndo = useDeleteWithUndo();
  const markReviewed = useMarkReviewed();

  if (isLoading) {
    return null;
  }
  if (!expense) {
    return (
      <ScrollView className="flex-1 bg-background" contentContainerStyle={styles.content}>
        <EmptyState emoji="🤷" title="Expense not found" body="It may have been deleted." />
      </ScrollView>
    );
  }

  const category = byId.get(expense.categoryId);
  const isIncome = expense.type === 'income';
  const occurredAt = new Date(expense.occurredAt);
  const time = occurredAt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

  return (
    <ScrollView className="flex-1 bg-background" contentContainerStyle={styles.content}>
      <View className="items-center py-6">
        <Text className="text-5xl">{category?.emoji ?? '📦'}</Text>
        <Text
          className={`mt-3 text-5xl font-bold ${isIncome ? 'text-success' : 'text-foreground'}`}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {isIncome ? '+' : ''}
          {formatMoney(expense.amountMinor, { currency: expense.currency, decimals: 'always' })}
        </Text>
        <Text className="mt-2 text-base text-muted">{expense.merchant ?? category?.name}</Text>
      </View>

      {expense.parseStatus === 'local' ? (
        <Card className="mb-4 border-primary/40 bg-primary/10 p-4">
          <Text className="text-sm text-foreground">
            ✨ Read on your phone while the AI was unavailable. It will refine the category and
            details automatically when it’s reachable. The amount you saved won’t change.
          </Text>
        </Card>
      ) : null}
      {expense.parseStatus === 'needs_review' ? (
        <Card className="mb-4 gap-3 border-warning/40 bg-warning/10 p-4">
          <Text className="text-sm text-foreground">
            The AI read this differently (or wasn’t sure), so nothing was changed. Check the details
            below.
          </Text>
          <Button
            label="Looks right"
            variant="secondary"
            disabled={markReviewed.isPending}
            onPress={() => markReviewed.mutate(expense.id)}
          />
        </Card>
      ) : null}

      <Card className="py-2">
        <DetailRow label="Category" value={category?.name ?? expense.categoryId} />
        <DetailRow
          label="Date"
          value={`${formatDayLabel(expense.localDate, new Date())}, ${time}`}
        />
        {expense.paymentMethod ? (
          <DetailRow
            label="Paid with"
            value={PAYMENT_LABELS[expense.paymentMethod] ?? expense.paymentMethod}
          />
        ) : null}
        {expense.merchant ? <DetailRow label="Merchant" value={expense.merchant} /> : null}
        {expense.note ? <DetailRow label="Note" value={expense.note} /> : null}
        <DetailRow label="Added" value={expense.source === 'voice' ? 'By voice 🎙️' : 'Manually'} />
        {expense.rawTranscript ? (
          <DetailRow label="You said" value={`“${expense.rawTranscript}”`} />
        ) : null}
      </Card>

      <View className="mt-6 gap-3">
        <Button
          label="Edit"
          variant="secondary"
          onPress={() => navigation.navigate('AddManual', { expenseId: expense.id })}
        />
        <Button
          label="Delete"
          variant="danger"
          onPress={() => {
            navigation.goBack();
            deleteWithUndo(expense.id);
          }}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 48 },
});
