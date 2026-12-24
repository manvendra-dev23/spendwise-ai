import React, { memo } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { CategoryRow } from '../../../db/schema';
import { formatMoney } from '../../../lib/money';
import type { Expense } from '../types';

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
}

function ExpenseRowView({ expense, category, onPress }: ExpenseRowProps) {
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
      accessibilityLabel={`${title}, ${isIncome ? 'received' : 'spent'} ${amount}${
        expense.parseStatus === 'needs_review' ? ', needs checking' : ''
      }`}
      onPress={() => onPress?.(expense)}
      className="flex-row items-center gap-3 bg-background py-3 active:opacity-70"
    >
      <View
        className="h-11 w-11 items-center justify-center rounded-full"
        style={{ backgroundColor: `${category?.color ?? '#94A3B8'}26` }}
      >
        <Text className="text-xl">{category?.emoji ?? '📦'}</Text>
      </View>
      <View className="flex-1">
        <View className="flex-row items-center gap-2">
          <Text numberOfLines={1} className="shrink text-base font-semibold text-foreground">
            {title}
          </Text>
          {expense.parseStatus === 'local' ? (
            <Text className="text-xs font-semibold text-primary">✨ AI pending</Text>
          ) : expense.parseStatus === 'needs_review' ? (
            <Text className="text-xs font-semibold text-warning">Check</Text>
          ) : null}
        </View>
        {subtitle ? (
          <Text numberOfLines={1} className="mt-0.5 text-sm text-muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Text
        className={`text-base font-semibold ${isIncome ? 'text-success' : 'text-foreground'}`}
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {isIncome ? `+${amount}` : amount}
      </Text>
    </Pressable>
  );
}

/** Memoised: rows re-render only when their own expense/category changes. */
export const ExpenseRow = memo(ExpenseRowView);
