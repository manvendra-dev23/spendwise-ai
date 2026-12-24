import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { FlashList, type ListRenderItem } from '@shopify/flash-list';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ReceiptText, Trash2 } from 'lucide-react-native';
import { ExpenseRow } from '../features/expenses/components/ExpenseRow';
import { MonthSwitcher } from '../features/expenses/components/MonthSwitcher';
import { groupByDay, type TransactionListItem } from '../features/expenses/grouping';
import { useCategories, useMonthExpenses, useMonthSummary } from '../features/expenses/hooks';
import { useDeleteWithUndo } from '../features/expenses/useDeleteWithUndo';
import type { Expense } from '../features/expenses/types';
import type { CategoryRow } from '../db/schema';
import { formatDayLabel, toMonthKey } from '../lib/dates';
import { formatMoney } from '../lib/money';
import { Button, EmptyState, SkeletonRow, tabularNums, useTheme } from '../ui';

function DeleteAction() {
  const { palette } = useTheme();
  return (
    <View className="w-24 items-center justify-center bg-danger">
      <Trash2 color={palette['primary-foreground']} size={22} />
    </View>
  );
}

const renderDeleteAction = () => <DeleteAction />;

interface SwipeableExpenseRowProps {
  expense: Expense;
  category: CategoryRow | undefined;
  onOpen: (expense: Expense) => void;
  onDelete: (id: string) => void;
}

/** Swipe left to delete (soft delete + Undo snackbar). */
function SwipeableExpenseRow({ expense, category, onOpen, onDelete }: SwipeableExpenseRowProps) {
  return (
    <ReanimatedSwipeable
      friction={2}
      rightThreshold={80}
      overshootRight={false}
      renderRightActions={renderDeleteAction}
      onSwipeableOpen={() => onDelete(expense.id)}
    >
      {/* Opaque: the delete action is drawn behind the row and would show through. */}
      <View className="bg-background px-5">
        <ExpenseRow expense={expense} category={category} onPress={onOpen} />
      </View>
    </ReanimatedSwipeable>
  );
}

export function TransactionsScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [monthKey, setMonthKey] = useState(() => toMonthKey(new Date()));
  const {
    data: expenses = [],
    isLoading,
    isPlaceholderData: switchingMonth,
  } = useMonthExpenses(monthKey);
  const { data: summary } = useMonthSummary(monthKey);
  const { byId } = useCategories();
  const deleteWithUndo = useDeleteWithUndo();

  const items = useMemo(() => groupByDay(expenses), [expenses]);
  const now = useMemo(() => new Date(), []);

  const openExpense = useCallback(
    (expense: Expense) => navigation.navigate('ExpenseDetail', { id: expense.id }),
    [navigation],
  );

  const renderItem: ListRenderItem<TransactionListItem> = useCallback(
    ({ item }) => {
      if (item.kind === 'header') {
        return (
          <View className="flex-row items-center justify-between bg-background px-5 pb-1 pt-5">
            <Text className="text-[13px] font-semibold text-muted">
              {formatDayLabel(item.dateKey, now)}
            </Text>
            <Text className="text-[13px] text-muted" style={tabularNums}>
              {item.spentMinor > 0 ? formatMoney(item.spentMinor) : ''}
              {item.incomeMinor > 0 ? `  +${formatMoney(item.incomeMinor)}` : ''}
            </Text>
          </View>
        );
      }
      return (
        <SwipeableExpenseRow
          expense={item.expense}
          category={byId.get(item.expense.categoryId)}
          onOpen={openExpense}
          onDelete={deleteWithUndo}
        />
      );
    },
    [byId, now, openExpense, deleteWithUndo],
  );

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top + 16 }}>
      <View className="gap-4 px-5 pb-2">
        <Text className="text-[28px] font-bold tracking-tight text-foreground">Transactions</Text>
        <MonthSwitcher monthKey={monthKey} onChange={setMonthKey} />
        {summary && expenses.length > 0 ? (
          <Text className="text-center text-sm text-muted">
            Spent {formatMoney(summary.spentMinor)}
            {summary.incomeMinor > 0 ? ` · Received ${formatMoney(summary.incomeMinor)}` : ''}
          </Text>
        ) : null}
      </View>

      {isLoading ? (
        <View className="px-5 pt-4">
          {Array.from({ length: 6 }, (_, index) => (
            <SkeletonRow key={index} />
          ))}
        </View>
      ) : items.length === 0 && !switchingMonth ? (
        <View className="px-5 pt-6">
          <EmptyState
            icon={ReceiptText}
            title="Nothing this month"
            body="Expenses you log by voice or by hand show up here, grouped by day."
          >
            <Button label="Add an expense" onPress={() => navigation.navigate('AddManual')} />
          </EmptyState>
        </View>
      ) : (
        <FlashList
          style={switchingMonth ? styles.dimmed : undefined}
          data={items}
          renderItem={renderItem}
          keyExtractor={item => item.key}
          getItemType={item => item.kind}
          contentContainerStyle={styles.listContent}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  listContent: { paddingBottom: 32 },
  dimmed: { opacity: 0.5 },
});
