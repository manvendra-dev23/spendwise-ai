import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ChartPie, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { BudgetsHeaderButton } from '../features/budgets/components/BudgetsHeaderButton';
import { useCategories, useMonthSummary } from '../features/expenses/hooks';
import { useCategoryColor } from '../features/expenses/useCategoryColor';
import { CategoryDonut } from '../features/insights/components/CategoryDonut';
import { DailyBarChart } from '../features/insights/components/DailyBarChart';
import { MonthTrendChart } from '../features/insights/components/MonthTrendChart';
import { useDailySpending, useMonthlyTotals } from '../features/insights/hooks';
import { useSettingsStore } from '../features/settings/store';
import { addMonths, formatMonthLabel, toMonthKey } from '../lib/dates';
import { formatMoney, minorDigits } from '../lib/money';
import { Card, EmptyState, Screen, SectionLabel, Skeleton, useTheme } from '../ui';

export function InsightsScreen() {
  const { palette } = useTheme();
  const currency = useSettingsStore(state => state.currency);
  const currentMonth = toMonthKey(new Date());
  const [monthKey, setMonthKey] = useState(currentMonth);

  const { data: summary, isPlaceholderData: switchingMonth } = useMonthSummary(monthKey);
  const { data: days = [] } = useDailySpending(monthKey);
  const { data: months = [] } = useMonthlyTotals(monthKey, 6);
  const { byId } = useCategories();
  const categoryColor = useCategoryColor();

  const spent = summary?.spentMinor ?? 0;
  const slices = (summary?.byCategory ?? []).map(group => {
    const category = byId.get(group.categoryId);
    return {
      label: category?.name ?? group.categoryId,
      value: group.totalMinor,
      color: categoryColor(group.categoryId),
    };
  });
  const daysSoFar = monthKey === currentMonth ? new Date().getDate() : days.length;
  // Whole currency units: paise on an average is noise.
  const unit = 10 ** minorDigits(currency);
  const average = daysSoFar > 0 ? Math.round(spent / daysSoFar / unit) * unit : 0;
  const biggestDay = days.reduce((max, d) => (d.totalMinor > max.totalMinor ? d : max), {
    day: 0,
    totalMinor: 0,
  });
  const previous = months.at(-2)?.spentMinor ?? 0;
  const change = previous > 0 ? Math.round(((spent - previous) / previous) * 100) : null;

  return (
    <Screen title="Insights" headerRight={<BudgetsHeaderButton />}>
      <View className="flex-row items-center justify-between">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          hitSlop={12}
          onPress={() => setMonthKey(addMonths(monthKey, -1))}
          className="h-9 w-9 items-center justify-center rounded-full border border-border bg-surface active:opacity-70"
        >
          <ChevronLeft size={20} color={palette.foreground} />
        </Pressable>
        <Text className="text-[17px] font-semibold text-foreground">
          {formatMonthLabel(monthKey)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          hitSlop={12}
          disabled={monthKey >= currentMonth}
          onPress={() => setMonthKey(addMonths(monthKey, 1))}
          className={`h-9 w-9 items-center justify-center rounded-full border border-border bg-surface active:opacity-70 ${
            monthKey >= currentMonth ? 'opacity-30' : ''
          }`}
        >
          <ChevronRight size={20} color={palette.foreground} />
        </Pressable>
      </View>

      {!summary ? (
        <Card className="items-center gap-4 py-6">
          <Skeleton className="h-3.5 w-28 self-start" />
          <Skeleton className="h-44 w-44 rounded-full" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-full" />
        </Card>
      ) : spent === 0 && !switchingMonth ? (
        <EmptyState
          icon={ChartPie}
          title="Nothing spent this month yet"
          body="Charts of where your money goes by category, day and month appear as you add expenses."
        />
      ) : (
        // The previous month stays (dimmed) until the new one is read.
        <View className={`gap-3 ${switchingMonth ? 'opacity-50' : ''}`}>
          <Card>
            <SectionLabel>Where it went</SectionLabel>
            <CategoryDonut
              slices={slices}
              centerLabel="Spent"
              centerValue={formatMoney(spent, { currency })}
            />
            <View className="mt-3 gap-2">
              {slices.map(slice => (
                <View key={slice.label} className="flex-row items-center gap-3">
                  <View
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: slice.color }}
                  />
                  <Text className="flex-1 text-[15px] text-foreground">{slice.label}</Text>
                  <Text className="text-sm text-muted">
                    {Math.round((slice.value / spent) * 100)}%
                  </Text>
                  <Text className="w-24 text-right text-[15px] font-semibold text-foreground">
                    {formatMoney(slice.value, { currency })}
                  </Text>
                </View>
              ))}
            </View>
          </Card>

          <Card>
            <SectionLabel>Day by day</SectionLabel>
            <DailyBarChart days={days} currency={currency} />
            <View className="mt-3 flex-row justify-between">
              <Text className="text-sm text-muted">
                Avg/day{' '}
                <Text className="font-semibold text-foreground">
                  {formatMoney(average, { currency })}
                </Text>
              </Text>
              {biggestDay.totalMinor > 0 ? (
                <Text className="text-sm text-muted">
                  Biggest: {biggestDay.day}{' '}
                  <Text className="font-semibold text-foreground">
                    {formatMoney(biggestDay.totalMinor, { currency })}
                  </Text>
                </Text>
              ) : null}
            </View>
          </Card>
        </View>
      )}

      {months.some(m => m.spentMinor > 0) ? (
        <Card>
          <SectionLabel>Last 6 months</SectionLabel>
          <MonthTrendChart months={months} currency={currency} />
          {change !== null ? (
            <Text className="mt-3 text-sm text-muted">
              {change === 0
                ? 'Same as the month before.'
                : `${Math.abs(change)}% ${change > 0 ? 'more' : 'less'} than the month before.`}
            </Text>
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}
