import React from 'react';
import { Linking, Pressable, Switch, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ChevronRight, Target } from 'lucide-react-native';
import { CategoryIcon } from '../features/expenses/components/CategoryIcon';
import { useCategories } from '../features/expenses/hooks';
import { useSettingsStore, type ThemePreference } from '../features/settings/store';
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

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

/** iOS-style segmented control. */
function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View className="flex-row rounded-xl bg-surface-muted p-1" accessibilityRole="radiogroup">
      {options.map(option => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            className={`flex-1 items-center rounded-lg py-2 ${selected ? 'bg-surface' : ''}`}
          >
            <Text
              className={`text-sm ${selected ? 'font-semibold text-foreground' : 'text-muted'}`}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function SettingRow({
  title,
  subtitle,
  value,
  onChange,
}: {
  title: string;
  subtitle: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const { palette } = useTheme();
  return (
    <View className="flex-row items-center justify-between py-1">
      <View className="flex-1 pr-4">
        <Text className="text-[15px] text-foreground">{title}</Text>
        <Text className="mt-0.5 text-[13px] text-muted">{subtitle}</Text>
      </View>
      <Switch
        accessibilityLabel={title}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: palette.primary, false: palette.border }}
        thumbColor="#FFFFFF"
        ios_backgroundColor={palette.border}
      />
    </View>
  );
}

export function SettingsScreen() {
  const navigation = useNavigation();
  const { palette } = useTheme();
  const { categories } = useCategories();
  const theme = useSettingsStore(state => state.theme);
  const setTheme = useSettingsStore(state => state.setTheme);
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
      <Card>
        <SectionLabel>Appearance</SectionLabel>
        <Segmented options={THEMES} value={theme} onChange={setTheme} />
      </Card>

      <Pressable
        accessibilityRole="button"
        onPress={() => navigation.navigate('Budgets')}
        className="flex-row items-center gap-3 rounded-card border border-border bg-surface p-4 active:opacity-70"
      >
        <View className="h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
          <Target size={18} color={palette.primary} />
        </View>
        <Text className="flex-1 text-[15px] font-medium text-foreground">Budgets</Text>
        <ChevronRight size={20} color={palette.muted} />
      </Pressable>

      <Card className="gap-3">
        <SectionLabel>Notifications</SectionLabel>
        <SettingRow
          title="Daily reminder"
          subtitle="A nudge to log what you spent"
          value={reminder.enabled}
          onChange={enabled => applyReminder({ ...reminder, enabled })}
        />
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
        <View className="h-px bg-border" />
        <SettingRow
          title="Budget alerts"
          subtitle="At 80% and when a budget is used up"
          value={budgetAlerts}
          onChange={async enabled => {
            if (enabled && !(await ensurePermission())) return;
            setBudgetAlerts(enabled);
          }}
        />
      </Card>

      <Card>
        <SectionLabel>Categories</SectionLabel>
        <View className="gap-3">
          {categories.map(category => (
            <View key={category.id} className="flex-row items-center gap-3">
              <CategoryIcon category={category} size={30} />
              <Text className="text-[15px] text-foreground">{category.name}</Text>
            </View>
          ))}
        </View>
      </Card>
    </Screen>
  );
}
