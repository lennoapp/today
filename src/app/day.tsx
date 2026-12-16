import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ConfirmBanner } from '../components/ConfirmBanner';
import { DateNav } from '../components/DateNav';
import { DeleteDialog } from '../components/DeleteDialog';
import { ItemRow } from '../components/ItemRow';
import { SwipeNav } from '../components/SwipeNav';
import { addDays, isValidKey, todayKey } from '../lib/date';
import { formatLongDate } from '../lib/format';
import { occurrencesOn } from '../lib/recurrence';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import type { Occurrence } from '../lib/types';

export default function DayScreen() {
  const { items, t, settings } = useStore();
  const c = useTheme();
  const params = useLocalSearchParams<{ date?: string }>();
  const date = isValidKey(params.date) ? params.date : todayKey();
  const [toDelete, setToDelete] = useState<Occurrence | null>(null);
  const occ = useMemo(() => occurrencesOn(items, date), [items, date]);
  const todos = occ.filter((o) => o.item.time === null);
  const timed = occ.filter((o) => o.item.time !== null);
  const setDate = (d: string) => router.setParams({ date: d });
  const isToday = date === todayKey();

  return (
    <View style={{ flex: 1 }}>
      <DateNav
        label={formatLongDate(date, settings.language)}
        onPrev={() => setDate(addDays(date, -1))}
        onNext={() => setDate(addDays(date, 1))}
        onToday={isToday ? undefined : () => setDate(todayKey())}
      />
      <SwipeNav onPrev={() => setDate(addDays(date, -1))} onNext={() => setDate(addDays(date, 1))}>
      <ScrollView contentContainerStyle={styles.container}>
        {isToday ? <ConfirmBanner /> : null}
        {occ.length === 0 ? <Text style={[styles.empty, { color: c.muted }]}>{t.empty}</Text> : null}
        {todos.length > 0 ? (
          <>
            <Text style={[styles.section, { color: c.todo }]}>{t.todos}</Text>
            {todos.map((o) => (
              <View key={o.item.id} style={styles.gap}>
                <ItemRow occ={o} onDelete={setToDelete} />
              </View>
            ))}
          </>
        ) : null}
        {timed.length > 0 ? (
          <>
            <Text style={[styles.section, { color: c.event }]}>{t.appointments}</Text>
            {timed.map((o) => (
              <View key={o.item.id} style={styles.gap}>
                <ItemRow occ={o} onDelete={setToDelete} />
              </View>
            ))}
          </>
        ) : null}
      </ScrollView>
      </SwipeNav>
      <Pressable
        onPress={() => router.navigate({ pathname: '/add', params: { date } })}
        style={[styles.fab, { backgroundColor: c.primary }]}
        accessibilityLabel={t.add}
      >
        <Text style={[styles.fabText, { color: c.primaryText }]}>＋</Text>
      </Pressable>
      <DeleteDialog occ={toDelete} onClose={() => setToDelete(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 100, maxWidth: 720, width: '100%', alignSelf: 'center' },
  empty: { textAlign: 'center', marginVertical: 32, fontSize: 15 },
  section: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 8, marginBottom: 8 },
  gap: { marginBottom: 8 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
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
