import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Mic } from '../ui/icons';
import { useBudgetStatuses } from '../features/budgets/hooks';
import { levelColor } from '../features/budgets/levelColor';
import { CategoryIcon } from '../features/expenses/components/CategoryIcon';
import { ExpenseRow } from '../features/expenses/components/ExpenseRow';
import { useCategoryColor } from '../features/expenses/useCategoryColor';
import { useCategories, useMonthSummary, useRecentExpenses } from '../features/expenses/hooks';
import { pendingCapture, type PendingCapture } from '../features/voice/pendingCapture';
import { greetingFor } from '../lib/greeting';
import { markStartup } from '../lib/startupTiming';
import { formatMonthLabel, toMonthKey } from '../lib/dates';
import { formatMoney } from '../lib/money';
import {
  Amount,
  Button,
  Card,
  fontScaleCap,
  LARGE_TEXT_SCALE,
  OfflineBanner,
  ProgressRing,
  Screen,
  SectionLabel,
  Skeleton,
  SkeletonRow,
  tabularNums,
  useTheme,
} from '../ui';

const TOP_CATEGORY_COUNT = 4;

export function HomeScreen() {
  const navigation = useNavigation();
  const monthKey = toMonthKey(new Date());
  const { data: summary } = useMonthSummary(monthKey);
  const { data: recent } = useRecentExpenses(5);
  const { byId } = useCategories();
  const { palette } = useTheme();
  const categoryColor = useCategoryColor();
  // With large system text the ring no longer fits beside the amount: stack them.
  const stacked = useWindowDimensions().fontScale >= LARGE_TEXT_SCALE;
  // undefined while loading: don't offer "Set a monthly budget" before we know.
  const budgetStatuses = useBudgetStatuses(monthKey);
  const overallBudget = budgetStatuses?.find(s => s.budget.categoryId === null);

  // First launch milestone: the numbers people opened the app for are on screen.
  const homeLoaded = summary !== undefined && recent !== undefined;
  useEffect(() => {
    if (homeLoaded) markStartup('homeData');
  }, [homeLoaded]);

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
        <Card className="gap-3">
          <Text className="text-[15px] font-semibold text-foreground">Unsaved voice entry</Text>
          <Text className="text-[15px] text-muted">“{pending.transcript}”</Text>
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

      <Card className={stacked ? 'gap-4 p-5' : 'flex-row items-center p-5'}>
        <View className={stacked ? '' : 'flex-1 pr-3'}>
          <Text className="text-[13px] font-medium text-muted">
            Spent in {formatMonthLabel(monthKey).split(' ')[0]}
          </Text>
          {summary ? (
            <>
              <View className="mt-1">
                <Amount
                  amountMinor={spent}
                  className="text-[34px] font-bold tracking-tight text-foreground"
                  symbolClassName="text-[22px] font-semibold text-muted"
                />
              </View>
              <Text className="mt-1 text-[13px] text-muted">
                {transactionCount} {transactionCount === 1 ? 'transaction' : 'transactions'}
                {summary.incomeMinor > 0 ? ` · ${formatMoney(summary.incomeMinor)} received` : ''}
              </Text>
            </>
          ) : (
            <View className="gap-2.5 py-1.5">
              <Skeleton className="h-9 w-36 rounded-lg" />
              <Skeleton className="h-3 w-24" />
            </View>
          )}
          {overallBudget ? (
            <Text
              className={`mt-3 text-[13px] font-medium ${
                overallBudget.level === 'over' ? 'text-danger' : 'text-foreground'
              }`}
            >
              {overallBudget.remainingMinor >= 0
                ? `${formatMoney(overallBudget.remainingMinor)} left of ${formatMoney(
                    overallBudget.budget.limitMinor,
                  )}`
                : `${formatMoney(-overallBudget.remainingMinor)} over budget`}
            </Text>
          ) : budgetStatuses ? (
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => navigation.navigate('Budgets')}
              className="mt-3 self-start"
            >
              <Text className="text-[13px] font-medium text-primary">Set a monthly budget</Text>
            </Pressable>
          ) : null}
        </View>
        {overallBudget ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Budget ${Math.round(overallBudget.ratio * 100)}% used`}
            accessibilityHint="Opens budgets"
            onPress={() => navigation.navigate('Budgets')}
            className={stacked ? 'self-center' : ''}
          >
            <ProgressRing
              progress={overallBudget.ratio}
              color={levelColor(overallBudget.level, palette)}
              trackColor={palette['surface-muted']}
              size={stacked ? 112 : 84}
              strokeWidth={8}
            >
              <Text
                maxFontSizeMultiplier={fontScaleCap.inShape}
                className="text-[15px] font-semibold text-foreground"
              >
                {Math.round(overallBudget.ratio * 100)}%
              </Text>
              <Text maxFontSizeMultiplier={fontScaleCap.inShape} className="text-[11px] text-muted">
                of budget
              </Text>
            </ProgressRing>
          </Pressable>
        ) : null}
      </Card>

      {topCategories.length > 0 ? (
        <Card>
          <SectionLabel
            action={{
              label: 'Insights',
              onPress: () => navigation.navigate('Tabs', { screen: 'Insights' }),
            }}
          >
            Top categories
          </SectionLabel>
          <View className="gap-3.5">
            {topCategories.map(total => {
              const category = byId.get(total.categoryId);
              const share = spent > 0 ? total.totalMinor / spent : 0;
              return (
                <View key={total.categoryId} className="flex-row items-center gap-3">
                  <CategoryIcon category={category} size={32} />
                  <View className="flex-1 gap-1.5">
                    <View className="flex-row items-center justify-between">
                      <Text className="text-[15px] text-foreground">
                        {category?.name ?? total.categoryId}
                      </Text>
                      <Text
                        className="text-[15px] font-semibold text-foreground"
                        style={tabularNums}
                      >
                        {formatMoney(total.totalMinor)}
                      </Text>
                    </View>
                    <View className="h-1 overflow-hidden rounded-full bg-surface-muted">
                      <View
                        className="h-1 rounded-full"
                        style={{
                          width: `${Math.max(share * 100, 2)}%`,
                          backgroundColor: categoryColor(total.categoryId),
                        }}
                      />
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        </Card>
      ) : null}

      {!recent ? (
        <Card className="pb-2">
          <SectionLabel>Recent</SectionLabel>
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </Card>
      ) : recent.length > 0 ? (
        <Card className="pb-2">
          <SectionLabel
            action={{
              label: 'See all',
              onPress: () => navigation.navigate('Tabs', { screen: 'Transactions' }),
            }}
          >
            Recent
          </SectionLabel>
          {recent.map((expense, index) => (
            <View key={expense.id} className={index > 0 ? 'border-t border-border' : ''}>
              <ExpenseRow
                expense={expense}
                category={byId.get(expense.categoryId)}
                onPress={() => openExpense(expense.id)}
                onCard
              />
            </View>
          ))}
        </Card>
      ) : (
        <Card className="items-center gap-3 px-6 py-8">
          <View className="h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <Mic size={22} color={palette.primary} />
          </View>
          <Text className="text-lg font-semibold text-foreground">Log your first expense</Text>
          <Text className="text-center text-[15px] leading-6 text-muted">
            Tap the mic and say something like{' '}
            <Text className="text-foreground">“Spent 450 on lunch at Swiggy”</Text>.
          </Text>
          <Button
            label="Type it instead"
            variant="secondary"
            className="mt-1 self-stretch"
            onPress={() => navigation.navigate('AddManual')}
          />
        </Card>
      )}
    </Screen>
  );
}
