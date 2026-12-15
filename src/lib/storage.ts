import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Item, Settings } from './types';

const KEYS = {
  items: 'today.items.v1',
  settings: 'today.settings.v1',
  confirmed: 'today.confirmedDate.v1',
  lastSync: 'today.lastSync.v1',
  summaries: 'today.summaries.v1',
};

export const DEFAULT_SETTINGS: Settings = { language: 'de', aiProvider: 'gemini' };

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const loadItems = () => readJson<Item[]>(KEYS.items, []);
export const saveItems = (items: Item[]) => AsyncStorage.setItem(KEYS.items, JSON.stringify(items));

export const loadSettings = async (): Promise<Settings> => ({
  ...DEFAULT_SETTINGS,
  ...(await readJson<Partial<Settings>>(KEYS.settings, {})),
});
export const saveSettings = (s: Settings) => AsyncStorage.setItem(KEYS.settings, JSON.stringify(s));

/** Date key (YYYY-MM-DD) of the last day the user tapped "Bestätigen". */
export const loadConfirmedDate = () => readJson<string | null>(KEYS.confirmed, null);
export const saveConfirmedDate = (key: string) => AsyncStorage.setItem(KEYS.confirmed, JSON.stringify(key));

export const loadLastSync = () => readJson<number | null>(KEYS.lastSync, null);
export const saveLastSync = (ts: number) => AsyncStorage.setItem(KEYS.lastSync, JSON.stringify(ts));

/** Cached AI summaries per date key. */
export const loadSummaries = () => readJson<Record<string, string>>(KEYS.summaries, {});
export const saveSummaries = (s: Record<string, string>) => AsyncStorage.setItem(KEYS.summaries, JSON.stringify(s));
