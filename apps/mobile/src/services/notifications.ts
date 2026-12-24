import { Platform } from 'react-native';
import notifee, {
  AlarmType,
  AndroidImportance,
  AuthorizationStatus,
  RepeatFrequency,
  TriggerType,
} from 'react-native-notify-kit';
import { nextOccurrence } from '../lib/dates';

/**
 * Local notifications only (no push server): the daily reminder is scheduled on
 * the device, budget alerts are shown when spending crosses a threshold.
 * Library: react-native-notify-kit, the maintained New-Architecture fork of
 * Notifee (archived April 2026), same API.
 */

const CHANNEL_REMINDERS = 'reminders';
const CHANNEL_BUDGETS = 'budgets';
const REMINDER_ID = 'daily-reminder';

let channelsReady: Promise<void> | null = null;

/** Android 8+ needs a channel per kind of notification (users can mute each one). */
function ensureChannels(): Promise<void> {
  channelsReady ??= (async () => {
    if (Platform.OS !== 'android') return;
    await notifee.createChannel({
      id: CHANNEL_REMINDERS,
      name: 'Daily reminder',
      importance: AndroidImportance.DEFAULT,
    });
    await notifee.createChannel({
      id: CHANNEL_BUDGETS,
      name: 'Budget alerts',
      importance: AndroidImportance.HIGH,
    });
  })();
  return channelsReady;
}

/** Asks for permission (iOS; Android 13+ POST_NOTIFICATIONS). True if we may notify. */
export async function requestNotificationPermission(): Promise<boolean> {
  const settings = await notifee.requestPermission();
  return settings.authorizationStatus >= AuthorizationStatus.AUTHORIZED;
}

async function hasPermission(): Promise<boolean> {
  const settings = await notifee.getNotificationSettings();
  return settings.authorizationStatus >= AuthorizationStatus.AUTHORIZED;
}

/** (Re)schedules the repeating daily reminder. Replaces any earlier one (same id). */
export async function scheduleDailyReminder(hour: number, minute: number): Promise<void> {
  await ensureChannels();
  await notifee.createTriggerNotification(
    {
      id: REMINDER_ID,
      title: 'Anything to log today?',
      body: 'Say it in one sentence. SpendWise does the rest.',
      android: { channelId: CHANNEL_REMINDERS, pressAction: { id: 'default' } },
    },
    {
      type: TriggerType.TIMESTAMP,
      timestamp: nextOccurrence(hour, minute, new Date()).getTime(),
      repeatFrequency: RepeatFrequency.DAILY,
      // Inexact is fine for a reminder, and avoids the exact-alarm permission
      // (Play restricts it to alarm/calendar apps; removed from the manifest).
      alarmManager: { type: AlarmType.SET_AND_ALLOW_WHILE_IDLE },
    },
  );
}

export async function cancelDailyReminder(): Promise<void> {
  await notifee.cancelTriggerNotification(REMINDER_ID);
}

/** Shows a budget alert now. Silently does nothing without permission. */
export async function showBudgetNotification(
  id: string,
  { title, body }: { title: string; body: string },
): Promise<void> {
  if (!(await hasPermission())) return;
  await ensureChannels();
  await notifee.displayNotification({
    id,
    title,
    body,
    android: { channelId: CHANNEL_BUDGETS, pressAction: { id: 'default' } },
    ios: { foregroundPresentationOptions: { banner: true, list: true, sound: true } },
  });
}

/** Cancels the reminder and clears shown notifications (used by "Delete all data"). */
export async function cancelAllNotifications(): Promise<void> {
  await notifee.cancelAllNotifications();
}
