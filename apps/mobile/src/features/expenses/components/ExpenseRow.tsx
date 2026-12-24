import React, { memo } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { CategoryRow } from '../../../db/schema';
import { formatMoney } from '../../../lib/money';
import { tabularNums } from '../../../ui/typography';
import type { Expense } from '../types';
import { CategoryIcon } from './CategoryIcon';

const PAYMENT_LABELS: Record<string, string> = {
  upi: 'UPI',
  cash: 'Cash',
  card: 'Card',
  other: 'Other',
};

interface ExpenseRowProps {
  expense: Expense;
  category: CategoryRow | undefined;
  onPress?: (expense: Expense) => void;
  /** Inside a card (white surface) vs. directly on the screen background. */
  onCard?: boolean;
}

function StatusTag({ status }: { status: Expense['parseStatus'] }) {
  if (status === 'local') {
    return (
      <View className="rounded-md bg-surface-muted px-1.5 py-0.5">
        <Text className="text-[11px] font-medium text-muted">AI pending</Text>
      </View>
    );
  }
  if (status === 'needs_review') {
    return (
      <View className="rounded-md bg-warning/15 px-1.5 py-0.5">
        <Text className="text-[11px] font-medium text-warning">Review</Text>
      </View>
    );
  }
  return null;
}

function ExpenseRowView({ expense, category, onPress, onCard = false }: ExpenseRowProps) {
  const isIncome = expense.type === 'income';
  const title = expense.merchant ?? category?.name ?? 'Expense';
  const subtitle = [
    expense.merchant ? category?.name : null,
    expense.note,
    expense.paymentMethod ? PAYMENT_LABELS[expense.paymentMethod] : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const amount = formatMoney(expense.amountMinor, { currency: expense.currency });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        title,
        expense.merchant ? category?.name : null,
        `${isIncome ? 'received' : 'spent'} ${amount}`,
        expense.note,
        expense.parseStatus === 'needs_review' ? 'needs review' : null,
        expense.parseStatus === 'local' ? 'waiting for AI' : null,
      ]
        .filter(Boolean)
        .join(', ')}
      accessibilityHint="Opens details"
      onPress={() => onPress?.(expense)}
      className={`flex-row items-center gap-3 py-2.5 active:opacity-60 ${
        onCard ? 'bg-surface' : 'bg-background'
      }`}
    >
      <CategoryIcon category={category} />
      <View className="flex-1">
        <View className="flex-row items-center gap-2">
          <Text numberOfLines={1} className="shrink text-[15px] font-medium text-foreground">
            {title}
          </Text>
          <StatusTag status={expense.parseStatus} />
        </View>
        {subtitle ? (
          <Text numberOfLines={1} className="mt-0.5 text-[13px] text-muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Text
        className={`text-[15px] font-semibold ${isIncome ? 'text-success' : 'text-foreground'}`}
        style={tabularNums}
      >
        {isIncome ? `+${amount}` : amount}
      </Text>
    </Pressable>
  );
}

/** Memoised: rows re-render only when their own expense/category changes. */
export const ExpenseRow = memo(ExpenseRowView);
