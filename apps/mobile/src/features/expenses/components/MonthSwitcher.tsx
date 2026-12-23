import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { addMonths, formatMonthLabel, toMonthKey } from '../../../lib/dates';
import { useTheme } from '../../../ui';

interface MonthSwitcherProps {
  monthKey: string;
  onChange: (monthKey: string) => void;
}

export function MonthSwitcher({ monthKey, onChange }: MonthSwitcherProps) {
  const { palette } = useTheme();
  const isCurrentMonth = monthKey >= toMonthKey(new Date());

  return (
    <View className="flex-row items-center justify-between">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Previous month"
        hitSlop={12}
        onPress={() => onChange(addMonths(monthKey, -1))}
        className="h-10 w-10 items-center justify-center rounded-full bg-surface-muted active:opacity-60"
      >
        <ChevronLeft color={palette.foreground} size={22} />
      </Pressable>
      <Text className="text-lg font-semibold text-foreground">{formatMonthLabel(monthKey)}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Next month"
        accessibilityState={{ disabled: isCurrentMonth }}
        disabled={isCurrentMonth}
        hitSlop={12}
        onPress={() => onChange(addMonths(monthKey, 1))}
        className={`h-10 w-10 items-center justify-center rounded-full bg-surface-muted active:opacity-60 ${
          isCurrentMonth ? 'opacity-30' : ''
        }`}
      >
        <ChevronRight color={palette.foreground} size={22} />
      </Pressable>
    </View>
  );
}
