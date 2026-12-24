import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Target } from 'lucide-react-native';
import { toMonthKey } from '../../../lib/dates';
import { useTheme } from '../../../ui';
import { useBudgetStatuses } from '../hooks';

/**
 * Compact "Budgets" button for a screen header. A dot signals a budget that is
 * near its limit (amber) or over it (red), so status is visible without a card.
 */
export function BudgetsHeaderButton() {
  const navigation = useNavigation();
  const { palette } = useTheme();
  const statuses = useBudgetStatuses(toMonthKey(new Date())) ?? [];
  const worst = statuses.some(s => s.level === 'over')
    ? 'over'
    : statuses.some(s => s.level === 'warning')
    ? 'warning'
    : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Budgets${
        worst === 'over'
          ? ', a budget is over its limit'
          : worst
          ? ', a budget is near its limit'
          : ''
      }`}
      hitSlop={8}
      onPress={() => navigation.navigate('Budgets')}
      className="flex-row items-center gap-1.5 rounded-full border border-border bg-surface py-1.5 pl-2.5 pr-3 active:opacity-70"
    >
      <Target size={16} color={palette.primary} />
      <Text className="text-[13px] font-semibold text-foreground">Budgets</Text>
      {worst ? (
        <View
          className="h-2 w-2 rounded-full"
          style={{ backgroundColor: worst === 'over' ? palette.danger : palette.warning }}
        />
      ) : null}
    </Pressable>
  );
}
