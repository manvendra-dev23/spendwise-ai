import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useCategories, useMonthSummary } from '../features/expenses/hooks';
import { CategoryDonut } from '../features/insights/components/CategoryDonut';
import { DailyBarChart } from '../features/insights/components/DailyBarChart';
import { MonthTrendChart } from '../features/insights/components/MonthTrendChart';
import { useDailySpending, useMonthlyTotals } from '../features/insights/hooks';
import { useSettingsStore } from '../features/settings/store';
import { addMonths, formatMonthLabel, toMonthKey } from '../lib/dates';
import { formatMoney, minorDigits } from '../lib/money';
import { Card, EmptyState, Screen, SectionLabel, useTheme } from '../ui';

export function InsightsScreen() {
  const navigation = useNavigation();
  const { palette } = useTheme();
  const currency = useSettingsStore(state => state.currency);
  const currentMonth = toMonthKey(new Date());
  const [monthKey, setMonthKey] = useState(currentMonth);

  const { data: summary } = useMonthSummary(monthKey);
  const { data: days = [] } = useDailySpending(monthKey);
  const { data: months = [] } = useMonthlyTotals(monthKey, 6);
  const { byId } = useCategories();

  const spent = summary?.spentMinor ?? 0;
  const slices = (summary?.byCategory ?? []).map(group => {
    const category = byId.get(group.categoryId);
    return {
      label: category?.name ?? group.categoryId,
      value: group.totalMinor,
      color: category?.color ?? palette.muted,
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
    <Screen title="Insights">
      <View className="flex-row items-center justify-between">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          hitSlop={12}
          onPress={() => setMonthKey(addMonths(monthKey, -1))}
          className="rounded-full bg-surface p-2 active:opacity-70"
        >
          <ChevronLeft size={20} color={palette.foreground} />
        </Pressable>
        <Text className="text-lg font-semibold text-foreground">{formatMonthLabel(monthKey)}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          hitSlop={12}
          disabled={monthKey >= currentMonth}
          onPress={() => setMonthKey(addMonths(monthKey, 1))}
          className={`rounded-full bg-surface p-2 active:opacity-70 ${
            monthKey >= currentMonth ? 'opacity-30' : ''
          }`}
        >
          <ChevronRight size={20} color={palette.foreground} />
        </Pressable>
      </View>

      {spent === 0 ? (
        <EmptyState
          emoji="📊"
          title="Nothing spent this month yet"
          body="Charts of where your money goes by category, day and month appear as you add expenses."
        />
      ) : (
        <>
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
                  <View className="h-3 w-3 rounded-full" style={{ backgroundColor: slice.color }} />
                  <Text className="flex-1 text-base text-foreground">{slice.label}</Text>
                  <Text className="text-sm text-muted">
                    {Math.round((slice.value / spent) * 100)}%
                  </Text>
                  <Text className="w-24 text-right text-base font-semibold text-foreground">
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
        </>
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

      <Pressable
        accessibilityRole="button"
        onPress={() => navigation.navigate('Budgets')}
        className="items-center rounded-2xl border border-border bg-surface py-4 active:opacity-70"
      >
        <Text className="text-base font-semibold text-primary">Budgets →</Text>
      </Pressable>
    </Screen>
  );
}
