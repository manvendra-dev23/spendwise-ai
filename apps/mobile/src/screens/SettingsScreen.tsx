import React from 'react';
import { Linking, Pressable, Switch, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ChevronRight } from 'lucide-react-native';
import { useCategories } from '../features/expenses/hooks';
import { useSettingsStore } from '../features/settings/store';
import {
  cancelDailyReminder,
  requestNotificationPermission,
  scheduleDailyReminder,
} from '../services/notifications';
import { Card, Chip, Screen, SectionLabel, useSnackbar, useTheme } from '../ui';

const REMINDER_TIMES = [
  { hour: 13, minute: 30, label: '1:30 PM' },
  { hour: 20, minute: 0, label: '8 PM' },
  { hour: 21, minute: 0, label: '9 PM' },
  { hour: 22, minute: 0, label: '10 PM' },
];

export function SettingsScreen() {
  const navigation = useNavigation();
  const { palette } = useTheme();
  const { categories } = useCategories();
  const reminder = useSettingsStore(state => state.reminder);
  const setReminder = useSettingsStore(state => state.setReminder);
  const budgetAlerts = useSettingsStore(state => state.budgetAlerts);
  const setBudgetAlerts = useSettingsStore(state => state.setBudgetAlerts);
  const showSnackbar = useSnackbar(state => state.show);

  /** Asks once; if refused, points to system settings (the OS won't ask again). */
  const ensurePermission = async () => {
    if (await requestNotificationPermission()) return true;
    showSnackbar({
      message: 'Notifications are off for SpendWise',
      actionLabel: 'Settings',
      onAction: () => Linking.openSettings(),
    });
    return false;
  };

  const applyReminder = async (next: typeof reminder) => {
    try {
      if (next.enabled) {
        if (!(await ensurePermission())) return;
        await scheduleDailyReminder(next.hour, next.minute);
      } else {
        await cancelDailyReminder();
      }
      setReminder(next);
    } catch {
      showSnackbar({ message: 'Couldn’t update the reminder' });
    }
  };

  return (
    <Screen title="Settings">
      <Pressable
        accessibilityRole="button"
        onPress={() => navigation.navigate('Budgets')}
        className="flex-row items-center justify-between rounded-3xl border border-border bg-surface p-5 active:opacity-70"
      >
        <Text className="text-base font-semibold text-foreground">💰 Budgets</Text>
        <ChevronRight size={20} color={palette.muted} />
      </Pressable>

      <Card className="gap-4">
        <SectionLabel>Notifications</SectionLabel>
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pr-4">
            <Text className="text-base text-foreground">Daily reminder</Text>
            <Text className="text-sm text-muted">A nudge to log what you spent</Text>
          </View>
          <Switch
            accessibilityLabel="Daily reminder"
            value={reminder.enabled}
            onValueChange={enabled => applyReminder({ ...reminder, enabled })}
            trackColor={{ true: palette.primary, false: palette['surface-muted'] }}
          />
        </View>
        {reminder.enabled ? (
          <View className="flex-row flex-wrap gap-2">
            {REMINDER_TIMES.map(time => (
              <Chip
                key={time.label}
                label={time.label}
                accessibilityLabel={`Remind me at ${time.label}`}
                selected={reminder.hour === time.hour && reminder.minute === time.minute}
                onPress={() =>
                  applyReminder({ enabled: true, hour: time.hour, minute: time.minute })
                }
              />
            ))}
          </View>
        ) : null}
        <View className="flex-row items-center justify-between">
          <View className="flex-1 pr-4">
            <Text className="text-base text-foreground">Budget alerts</Text>
            <Text className="text-sm text-muted">At 80% and when a budget is used up</Text>
          </View>
          <Switch
            accessibilityLabel="Budget alerts"
            value={budgetAlerts}
            onValueChange={async enabled => {
              if (enabled && !(await ensurePermission())) return;
              setBudgetAlerts(enabled);
            }}
            trackColor={{ true: palette.primary, false: palette['surface-muted'] }}
          />
        </View>
      </Card>

      <Card>
        <SectionLabel>Categories</SectionLabel>
        <View className="gap-3">
          {categories.map(category => (
            <View key={category.id} className="flex-row items-center gap-3">
              <View className="h-3 w-3 rounded-full" style={{ backgroundColor: category.color }} />
              <Text className="text-base text-foreground">
                {category.emoji} {category.name}
              </Text>
            </View>
          ))}
        </View>
      </Card>
    </Screen>
  );
}
