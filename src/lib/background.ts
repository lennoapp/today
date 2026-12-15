import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { rescheduleAll } from './notifications';
import { loadConfirmedDate, loadItems, loadSettings, saveItems, saveLastSync } from './storage';
import { isSignedIn, syncItems } from './sync';

export const BACKGROUND_TASK = 'today-refresh';

/**
 * Runs about every 15-30 minutes (Android decides the exact time).
 * It pulls changes from the web interface and re-arms the next reminder,
 * so the 30-minute reminders keep coming while the app is closed.
 */
export async function refreshInBackground(): Promise<void> {
  let items = await loadItems();
  try {
    if (await isSignedIn()) {
      items = await syncItems(items);
      await saveItems(items);
      await saveLastSync(Date.now());
    }
  } catch {
    // Offline: keep going with local data.
  }
  const [confirmed, settings] = await Promise.all([loadConfirmedDate(), loadSettings()]);
  await rescheduleAll(items, confirmed, settings.language);
}

if (Platform.OS !== 'web') {
  TaskManager.defineTask(BACKGROUND_TASK, async () => {
    try {
      await refreshInBackground();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

export async function registerBackgroundTask(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const status = await BackgroundTask.getStatusAsync();
    if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;
    const registered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_TASK);
    if (!registered) await BackgroundTask.registerTaskAsync(BACKGROUND_TASK, { minimumInterval: 15 });
  } catch {
    // Not available in this environment (e.g. Expo Go).
  }
}
