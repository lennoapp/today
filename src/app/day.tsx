import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmBanner } from '../components/ConfirmBanner';
import { DateNav } from '../components/DateNav';
import { DeleteDialog } from '../components/DeleteDialog';
import { ItemActions } from '../components/ItemActions';
import { ItemRow } from '../components/ItemRow';
import { SwipeNav } from '../components/SwipeNav';
import { addDays, isValidKey, todayKey } from '../lib/date';
import { overlappingIds } from '../lib/duration';
import { formatCompactDate } from '../lib/format';
import { occurrencesOn } from '../lib/recurrence';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import { defaultDayKey } from '../lib/dayDefault';
import type { Occurrence } from '../lib/types';


export default function DayScreen() {
  const { items, t, settings, isConfirmedToday } = useStore();
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ date?: string }>();
  // The automatic default is only recalculated when the screen is opened or the app comes back,
  // so ticking off the last entry does not make the list jump away.
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const [autoDate, setAutoDate] = useState(() => defaultDayKey(items));
  useFocusEffect(useCallback(() => setAutoDate(defaultDayKey(itemsRef.current)), []));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') setAutoDate(defaultDayKey(itemsRef.current));
    });
    return () => sub.remove();
  }, []);
  const date = isValidKey(params.date) ? params.date : autoDate;
  const [toDelete, setToDelete] = useState<Occurrence | null>(null);
  const [actionsFor, setActionsFor] = useState<Occurrence | null>(null);
  const occ = useMemo(() => occurrencesOn(items, date), [items, date]);
  const todos = occ.filter((o) => o.item.time === null);
  const clash = useMemo(() => overlappingIds(occ), [occ]);
  const timed = occ.filter((o) => o.item.time !== null);
  const setDate = (d: string) => router.setParams({ date: d });
  const isToday = date === todayKey();
  // Also ask for the confirmation when the view already jumped to tomorrow.
  const showConfirm = isToday || (!isConfirmedToday && date === addDays(todayKey(), 1) && new Date().getHours() < 18);

  return (
    <View style={{ flex: 1 }}>
      <DateNav
        title={t.day}
        label={formatCompactDate(date, settings.language)}
        onPrev={() => setDate(addDays(date, -1))}
        onNext={() => setDate(addDays(date, 1))}
      />
      <SwipeNav onPrev={() => setDate(addDays(date, -1))} onNext={() => setDate(addDays(date, 1))}>
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: 100 + insets.bottom }]}>
        {showConfirm ? <ConfirmBanner /> : null}
        {occ.length === 0 ? <Text style={[styles.empty, { color: c.muted }]}>{t.empty}</Text> : null}
        {todos.length > 0 ? (
          <>
            <Text style={[styles.section, { color: c.todo }]}>{t.todos}</Text>
            {todos.map((o) => (
              <View key={o.item.id} style={styles.gap}>
                <ItemRow occ={o} onLongPress={setActionsFor} />
              </View>
            ))}
          </>
        ) : null}
        {timed.length > 0 ? (
          <>
            <Text style={[styles.section, todos.length > 0 && styles.sectionGap, { color: c.event }]}>{t.appointments}</Text>
            {timed.map((o) => (
              <View key={o.item.id} style={styles.gap}>
                <ItemRow occ={o} onLongPress={setActionsFor} overlap={clash.has(o.item.id)} />
              </View>
            ))}
          </>
        ) : null}
      </ScrollView>
      </SwipeNav>
      <Pressable
        onPress={() => router.navigate({ pathname: '/add', params: { date } })}
        style={[styles.fab, { backgroundColor: c.primary, bottom: 20 + insets.bottom }]}
        accessibilityLabel={t.add}
      >
        <Text style={[styles.fabText, { color: c.primaryText }]}>＋</Text>
      </Pressable>
      <ItemActions occ={actionsFor} onClose={() => setActionsFor(null)} onDelete={setToDelete} />
      <DeleteDialog occ={toDelete} onClose={() => setToDelete(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 100, maxWidth: 720, width: '100%', alignSelf: 'center' },
  empty: { textAlign: 'center', marginVertical: 32, fontSize: 15 },
  section: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 4, marginBottom: 8 },
  sectionGap: { marginTop: 24 },
  gap: { marginBottom: 8 },
  fab: {
    position: 'absolute',
    right: 20,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  fabText: { fontSize: 30, fontWeight: '600', marginTop: -2 },
});
