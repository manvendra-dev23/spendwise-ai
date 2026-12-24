import React, { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useBudgetStatuses } from '../features/budgets/hooks';
import { levelColor } from '../features/budgets/levelColor';
import { ExpenseRow } from '../features/expenses/components/ExpenseRow';
import { useCategories, useMonthSummary, useRecentExpenses } from '../features/expenses/hooks';
import { pendingCapture, type PendingCapture } from '../features/voice/pendingCapture';
import { greetingFor } from '../lib/greeting';
import { toMonthKey } from '../lib/dates';
import { formatMoney } from '../lib/money';
import { Button, Card, OfflineBanner, ProgressRing, Screen, SectionLabel, useTheme } from '../ui';

const TOP_CATEGORY_COUNT = 4;

export function HomeScreen() {
  const navigation = useNavigation();
  const monthKey = toMonthKey(new Date());
  const { data: summary } = useMonthSummary(monthKey);
  const { data: recent = [] } = useRecentExpenses(5);
  const { byId } = useCategories();
  const { palette } = useTheme();
  const overallBudget = useBudgetStatuses(monthKey)?.find(s => s.budget.categoryId === null);

  const spent = summary?.spentMinor ?? 0;
  const transactionCount = (summary?.expenseCount ?? 0) + (summary?.incomeCount ?? 0);
  const topCategories = (summary?.byCategory ?? []).slice(0, TOP_CATEGORY_COUNT);
  const openExpense = (id: string) => navigation.navigate('ExpenseDetail', { id });

  // A voice entry interrupted by the app closing (read whenever Home is shown).
  const [pending, setPending] = useState<PendingCapture | null>(null);
  useFocusEffect(useCallback(() => setPending(pendingCapture.get()), []));

  return (
    <Screen title={greetingFor(new Date())} subtitle="Here's your month so far">
      <OfflineBanner />

      {pending ? (
        <Card className="gap-3 border-primary/40">
          <Text className="text-base font-semibold text-foreground">Unsaved voice entry</Text>
          <Text className="text-base italic text-muted">“{pending.transcript}”</Text>
          <View className="flex-row gap-3">
            <Button
              label="Finish it"
              className="flex-1"
              onPress={() =>
                navigation.navigate('AddVoice', { resumeTranscript: pending.transcript })
              }
            />
            <Button
              label="Discard"
              variant="secondary"
              className="flex-1"
              onPress={() => {
                pendingCapture.clear();
                setPending(null);
              }}
            />
          </View>
        </Card>
      ) : null}

      <Card className="flex-row items-center">
        <View className="flex-1">
          <SectionLabel>Spent this month</SectionLabel>
          <Text
            className="text-4xl font-bold text-foreground"
            style={{ fontVariant: ['tabular-nums'] }}
            adjustsFontSizeToFit
            numberOfLines={1}
          >
            {formatMoney(spent)}
          </Text>
          <Text className="mt-1 text-base text-muted">
            {transactionCount} {transactionCount === 1 ? 'transaction' : 'transactions'}
            {summary && summary.incomeMinor > 0
              ? ` · ${formatMoney(summary.incomeMinor)} received`
              : ''}
          </Text>
          {overallBudget ? (
            <Text className="mt-1 text-sm text-muted">
              {overallBudget.remainingMinor >= 0
                ? `${formatMoney(overallBudget.remainingMinor)} left of ${formatMoney(
                    overallBudget.budget.limitMinor,
                  )}`
                : `${formatMoney(-overallBudget.remainingMinor)} over budget`}
            </Text>
          ) : (
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => navigation.navigate('Budgets')}
            >
              <Text className="mt-2 text-sm font-semibold text-primary">Set a monthly budget</Text>
            </Pressable>
          )}
        </View>
        {overallBudget ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Budget ${Math.round(overallBudget.ratio * 100)}% used`}
            onPress={() => navigation.navigate('Budgets')}
          >
            <ProgressRing
              progress={overallBudget.ratio}
              color={levelColor(overallBudget.level, palette)}
              trackColor={palette['surface-muted']}
              size={88}
            >
              <Text className="text-base font-bold text-foreground">
                {Math.round(overallBudget.ratio * 100)}%
              </Text>
            </ProgressRing>
          </Pressable>
        ) : null}
      </Card>

      {topCategories.length > 0 ? (
        <Card className="gap-4">
          <SectionLabel>Top categories</SectionLabel>
          {topCategories.map(total => {
            const category = byId.get(total.categoryId);
            const share = spent > 0 ? total.totalMinor / spent : 0;
            return (
              <View key={total.categoryId} className="gap-2">
                <View className="flex-row items-center justify-between">
                  <Text className="text-base text-foreground">
                    {category?.emoji} {category?.name ?? total.categoryId}
                  </Text>
                  <Text
                    className="text-base font-semibold text-foreground"
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    {formatMoney(total.totalMinor)}
                  </Text>
                </View>
                <View className="h-2 overflow-hidden rounded-full bg-surface-muted">
                  <View
                    className="h-2 rounded-full"
                    style={{
                      width: `${Math.max(share * 100, 2)}%`,
                      backgroundColor: category?.color,
                    }}
                  />
                </View>
              </View>
            );
          })}
        </Card>
      ) : null}

      {recent.length > 0 ? (
        <Card className="py-3">
          <View className="flex-row items-center justify-between">
            <SectionLabel>Recent</SectionLabel>
            <Pressable
              accessibilityRole="button"
              hitSlop={12}
              onPress={() => navigation.navigate('Tabs', { screen: 'Transactions' })}
            >
              <Text className="mb-2 text-sm font-semibold text-primary">See all</Text>
            </Pressable>
          </View>
          {recent.map(expense => (
            <ExpenseRow
              key={expense.id}
              expense={expense}
              category={byId.get(expense.categoryId)}
              onPress={() => openExpense(expense.id)}
            />
          ))}
        </Card>
      ) : (
        <Card className="gap-3">
          <Text className="text-lg font-semibold text-foreground">Just say it 🎙️</Text>
          <Text className="text-base leading-6 text-muted">
            Tap the mic and say something like{' '}
            <Text className="italic text-foreground">“Spent 450 on lunch at Swiggy”</Text>.
          </Text>
          <Button
            label="Add manually instead"
            variant="secondary"
            onPress={() => navigation.navigate('AddManual')}
          />
        </Card>
      )}
    </Screen>
  );
}
