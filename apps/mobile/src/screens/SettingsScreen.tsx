import React, { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, Switch, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  ChevronRight,
  Download,
  ExternalLink,
  LifeBuoy,
  ShieldCheck,
  Target,
  Trash2,
} from '../ui/icons';
import type { LucideIcon } from '../ui/icons';
import { config } from '../config';
import { CategoryIcon } from '../features/expenses/components/CategoryIcon';
import { useEraseAllData, useExportCsv } from '../features/data/hooks';
import { useCategories } from '../features/expenses/hooks';
import {
  UNLOCK_METHODS,
  canUseAppLock,
  disableAppLock,
  enableAppLock,
} from '../features/security/appLock';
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
            accessibilityState={{ checked: selected }}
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

/** Opens a page in the browser (privacy policy, support). */
function LinkRow({ icon: Icon, label, url }: { icon: LucideIcon; label: string; url: string }) {
  const { palette } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityHint="Opens in your browser"
      onPress={() => {
        Linking.openURL(url).catch(() => {});
      }}
      className="flex-row items-center gap-3 py-2.5 active:opacity-60"
    >
      <Icon size={20} color={palette.foreground} />
      <Text className="flex-1 text-[15px] text-foreground">{label}</Text>
      <ExternalLink size={16} color={palette.muted} />
    </Pressable>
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
  const aiConsent = useSettingsStore(state => state.aiConsent);
  const setAiConsent = useSettingsStore(state => state.setAiConsent);
  const theme = useSettingsStore(state => state.theme);
  const setTheme = useSettingsStore(state => state.setTheme);
  const reminder = useSettingsStore(state => state.reminder);
  const setReminder = useSettingsStore(state => state.setReminder);
  const budgetAlerts = useSettingsStore(state => state.budgetAlerts);
  const crashReports = useSettingsStore(state => state.crashReports);
  const setCrashReports = useSettingsStore(state => state.setCrashReports);
  const setBudgetAlerts = useSettingsStore(state => state.setBudgetAlerts);
  const showSnackbar = useSnackbar(state => state.show);
  const appLock = useSettingsStore(state => state.appLock);
  const setAppLock = useSettingsStore(state => state.setAppLock);
  const [lockAvailable, setLockAvailable] = useState(false);
  useEffect(() => {
    canUseAppLock().then(setLockAvailable);
  }, []);
  const exportCsv = useExportCsv();
  const eraseAll = useEraseAllData();

  const toggleAppLock = async (enabled: boolean) => {
    try {
      if (enabled) {
        // Turning it on asks once, which proves it works on this device.
        if (await enableAppLock()) setAppLock(true);
      } else {
        await disableAppLock();
        setAppLock(false);
      }
    } catch {
      showSnackbar({ message: 'Couldn’t change app lock' });
    }
  };

  const onExport = async () => {
    try {
      const count = await exportCsv();
      if (count === 0) showSnackbar({ message: 'No expenses to export yet' });
    } catch {
      showSnackbar({ message: 'Couldn’t export' });
    }
  };

  const onErase = () =>
    Alert.alert(
      'Delete all data?',
      'Every expense, budget and setting on this phone is erased. This can’t be undone. Export first if you want a copy.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: () =>
            eraseAll().catch(() => showSnackbar({ message: 'Couldn’t delete everything' })),
        },
      ],
    );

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

      <Card>
        <SectionLabel>Privacy</SectionLabel>
        <SettingRow
          title="Read entries with AI"
          subtitle={
            aiConsent
              ? 'What you say is sent as text to be understood. Not stored by us.'
              : 'Off: entries are read on this phone and nothing is sent.'
          }
          value={aiConsent}
          onChange={setAiConsent}
        />
        <View className="my-3 h-px bg-border" />
        <SettingRow
          title="Send crash reports"
          subtitle="Technical details when the app crashes. Never your expenses or what you say."
          value={crashReports}
          onChange={setCrashReports}
        />
        {lockAvailable ? (
          <>
            <View className="my-3 h-px bg-border" />
            <SettingRow
              title="App lock"
              subtitle={`Ask for ${UNLOCK_METHODS} when opening SpendWise`}
              value={appLock}
              onChange={toggleAppLock}
            />
          </>
        ) : null}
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

      <Card className="gap-1">
        <SectionLabel>Your data</SectionLabel>
        <Pressable
          accessibilityRole="button"
          onPress={onExport}
          className="flex-row items-center gap-3 py-2.5 active:opacity-60"
        >
          <Download size={20} color={palette.foreground} />
          <View className="flex-1">
            <Text className="text-[15px] text-foreground">Export as CSV</Text>
            <Text className="mt-0.5 text-[13px] text-muted">Opens in Excel, Sheets or Numbers</Text>
          </View>
        </Pressable>
        <View className="h-px bg-border" />
        <Pressable
          accessibilityRole="button"
          onPress={onErase}
          className="flex-row items-center gap-3 py-2.5 active:opacity-60"
        >
          <Trash2 size={20} color={palette.danger} />
          <Text className="flex-1 text-[15px] text-danger">Delete all data</Text>
        </Pressable>
      </Card>

      <Card className="gap-1">
        <SectionLabel>About</SectionLabel>
        <LinkRow icon={ShieldCheck} label="Privacy policy" url={config.privacyPolicyUrl} />
        <View className="h-px bg-border" />
        <LinkRow icon={LifeBuoy} label="Help & support" url={config.supportUrl} />
        <Text className="mt-2 text-[13px] text-muted">
          SpendWise AI {config.appVersion} ({config.appBuild})
        </Text>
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
