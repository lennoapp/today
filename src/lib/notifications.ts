import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { planNotifications } from './notificationPlan';
import type { Item, Language, Settings } from './types';

export const CHANNEL_ID = 'daily';
const isNative = Platform.OS === 'android' || Platform.OS === 'ios';

let initialized = false;

export async function initNotifications(): Promise<void> {
  if (!isNative || initialized) return;
  initialized = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Today',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
}

export async function hasNotificationPermission(): Promise<boolean> {
  if (!isNative) return false;
  const p = await Notifications.getPermissionsAsync();
  return p.granted;
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!isNative) return false;
  const p = await Notifications.requestPermissionsAsync();
  return p.granted;
}

/** true if Android lets the app fire reminders at the exact minute (always true before Android 12). */
export async function hasExactAlarms(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    return (await Notifications.getExactAlarmPermissionsAsync()).granted;
  } catch {
    return true;
  }
}

/** Opens the Android settings page for exact alarms if needed; returns the new state. */
export async function requestExactAlarms(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    if (await hasExactAlarms()) return true;
    return (await Notifications.requestExactAlarmPermissionsAsync()).granted;
  } catch {
    return true;
  }
}

/** Replace every scheduled notification with a fresh plan. */
export async function rescheduleAll(items: Item[], confirmedDate: string | null, settings: Settings): Promise<void> {
  if (!isNative) return;
  await initNotifications();
  if (!(await hasNotificationPermission())) return;
  const plan = planNotifications(items, confirmedDate, new Date(), settings.language, settings.summaryTime);
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const n of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: n.id,
      content: { title: n.title, body: n.body, data: { kind: n.kind } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.date, channelId: CHANNEL_ID },
    });
  }
}

/** Remove the summary/reminder from the notification shade after confirming. */
export async function dismissDailyNotifications(): Promise<void> {
  if (!isNative) return;
  const presented = await Notifications.getPresentedNotificationsAsync();
  for (const n of presented) {
    const id = n.request.identifier;
    if (id.startsWith('daily')) {
      await Notifications.dismissNotificationAsync(id);
    }
  }
}

export async function sendTestNotification(lang: Language): Promise<void> {
  if (!isNative) return;
  await initNotifications();
  await Notifications.scheduleNotificationAsync({
    identifier: 'test',
    content: { title: 'Today', body: lang === 'de' ? 'Benachrichtigungen funktionieren 🎉' : 'Notifications work 🎉' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 2, channelId: CHANNEL_ID },
  });
}
