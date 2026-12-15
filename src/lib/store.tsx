import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { todayKey } from './date';
import { strings, type Strings } from './i18n';
import { uuid } from './id';
import { dismissDailyNotifications, rescheduleAll } from './notifications';
import {
  DEFAULT_SETTINGS,
  loadConfirmedDate,
  loadItems,
  loadLastSync,
  loadSettings,
  loadSummaries,
  saveConfirmedDate,
  saveItems,
  saveLastSync,
  saveSettings,
  saveSummaries,
} from './storage';
import { supabase } from './supabase';
import { syncItems } from './sync';
import type { Item, Settings } from './types';

export type NewItem = Omit<Item, 'id' | 'createdAt' | 'updatedAt' | 'doneDates' | 'exDates' | 'deleted'>;

interface StoreValue {
  ready: boolean;
  items: Item[];
  settings: Settings;
  t: Strings;
  confirmedDate: string | null;
  isConfirmedToday: boolean;
  lastSync: number | null;
  syncing: boolean;
  syncError: string | null;
  userEmail: string | null;
  summaries: Record<string, string>;
  addItem: (item: NewItem) => Item;
  updateItem: (id: string, patch: Partial<NewItem>) => void;
  toggleDone: (id: string, dateKey: string) => void;
  deleteItem: (id: string) => void;
  deleteOccurrence: (id: string, dateKey: string) => void;
  confirmToday: () => void;
  setSettings: (patch: Partial<Settings>) => void;
  syncNow: () => Promise<void>;
  setSummary: (dateKey: string, text: string) => void;
  /** Plan notifications again, e.g. right after the permission was granted. */
  replanNotifications: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [allItems, setAllItems] = useState<Item[]>([]);
  const [settings, setSettingsState] = useState<Settings>(DEFAULT_SETTINGS);
  const [confirmedDate, setConfirmedDate] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [summaries, setSummaries] = useState<Record<string, string>>({});
  const [today, setToday] = useState(todayKey());
  const [planTick, setPlanTick] = useState(0);
  const itemsRef = useRef<Item[]>([]);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load everything once.
  useEffect(() => {
    (async () => {
      const [i, s, c, l, sm] = await Promise.all([loadItems(), loadSettings(), loadConfirmedDate(), loadLastSync(), loadSummaries()]);
      itemsRef.current = i;
      setAllItems(i);
      setSettingsState(s);
      setConfirmedDate(c);
      setLastSync(l);
      setSummaries(sm);
      setReady(true);
    })();
  }, []);

  // Keep track of the signed-in user.
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setUserEmail(data.session?.user.email ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUserEmail(session?.user.email ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  const syncNow = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    if (!data.session) return;
    setSyncing(true);
    setSyncError(null);
    try {
      const merged = await syncItems(itemsRef.current);
      itemsRef.current = merged;
      setAllItems(merged);
      await saveItems(merged);
      const ts = Date.now();
      setLastSync(ts);
      await saveLastSync(ts);
    } catch (e) {
      setSyncError(e instanceof Error ? e.message : String(e));
    } finally {
      setSyncing(false);
    }
  }, []);

  // Sync on start, on sign-in, and whenever the app comes back to the foreground.
  useEffect(() => {
    if (!ready || !userEmail) return;
    syncNow();
  }, [ready, userEmail, syncNow]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setToday(todayKey());
        syncNow();
      }
    });
    return () => sub.remove();
  }, [syncNow]);

  // Re-plan notifications whenever the data changes.
  useEffect(() => {
    if (!ready) return;
    rescheduleAll(allItems, confirmedDate, settings.language).catch(() => {});
  }, [ready, allItems, confirmedDate, settings.language, today, planTick]);

  const replanNotifications = useCallback(() => setPlanTick((n) => n + 1), []);

  const commit = useCallback(
    (next: Item[]) => {
      itemsRef.current = next;
      setAllItems(next);
      saveItems(next);
      // Push changes shortly after the last edit.
      if (syncTimer.current) clearTimeout(syncTimer.current);
      syncTimer.current = setTimeout(() => syncNow(), 1500);
    },
    [syncNow],
  );

  const addItem = useCallback(
    (data: NewItem) => {
      const now = Date.now();
      const item: Item = { ...data, id: uuid(), doneDates: [], exDates: [], createdAt: now, updatedAt: now };
      commit([...itemsRef.current, item]);
      return item;
    },
    [commit],
  );

  const mutate = useCallback(
    (id: string, fn: (it: Item) => Item) => {
      commit(itemsRef.current.map((it) => (it.id === id ? { ...fn(it), updatedAt: Date.now() } : it)));
    },
    [commit],
  );

  const updateItem = useCallback((id: string, patch: Partial<NewItem>) => mutate(id, (it) => ({ ...it, ...patch })), [mutate]);

  const toggleDone = useCallback(
    (id: string, dateKey: string) =>
      mutate(id, (it) => ({
        ...it,
        doneDates: it.doneDates.includes(dateKey) ? it.doneDates.filter((d) => d !== dateKey) : [...it.doneDates, dateKey],
      })),
    [mutate],
  );

  const deleteItem = useCallback((id: string) => mutate(id, (it) => ({ ...it, deleted: true })), [mutate]);

  const deleteOccurrence = useCallback(
    (id: string, dateKey: string) => mutate(id, (it) => ({ ...it, exDates: [...it.exDates, dateKey] })),
    [mutate],
  );

  const confirmToday = useCallback(() => {
    const key = todayKey();
    setConfirmedDate(key);
    saveConfirmedDate(key);
    dismissDailyNotifications().catch(() => {});
  }, []);

  const setSettings = useCallback((patch: Partial<Settings>) => {
    setSettingsState((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const setSummary = useCallback((dateKey: string, text: string) => {
    setSummaries((prev) => {
      const next = { ...prev, [dateKey]: text };
      saveSummaries(next);
      return next;
    });
  }, []);

  const value = useMemo<StoreValue>(
    () => ({
      ready,
      items: allItems.filter((it) => !it.deleted),
      settings,
      t: strings[settings.language],
      confirmedDate,
      isConfirmedToday: confirmedDate === today,
      lastSync,
      syncing,
      syncError,
      userEmail,
      summaries,
      addItem,
      updateItem,
      toggleDone,
      deleteItem,
      deleteOccurrence,
      confirmToday,
      setSettings,
      syncNow,
      setSummary,
      replanNotifications,
    }),
    [ready, allItems, settings, confirmedDate, today, lastSync, syncing, syncError, userEmail, summaries, addItem, updateItem, toggleDone, deleteItem, deleteOccurrence, confirmToday, setSettings, syncNow, setSummary, replanNotifications],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const v = useContext(StoreContext);
  if (!v) throw new Error('useStore must be used inside StoreProvider');
  return v;
}
