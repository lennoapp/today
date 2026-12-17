import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DateNav } from '../components/DateNav';
import { accentOf } from '../lib/categories';
import { endTimeOf } from '../lib/duration';
import { SwipeNav } from '../components/SwipeNav';
import { addDays, fromKey, isValidKey, startOfWeek, todayKey } from '../lib/date';
import { formatShortDate, formatTime, isoWeek } from '../lib/format';
import { occurrencesInRange } from '../lib/recurrence';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';

/** All seven days on one page, one compact line per entry. */
export default function WeekScreen() {
  const { items, t, settings } = useStore();
  const c = useTheme();
  const params = useLocalSearchParams<{ date?: string }>();
  const start = startOfWeek(isValidKey(params.date) ? params.date : todayKey());
  const end = addDays(start, 6);
  const days = useMemo(() => occurrencesInRange(items, start, end), [items, start, end]);
  const today = todayKey();
  const label = `${t.weekLabel(isoWeek(start))} · ${formatShortDate(start, settings.language)} – ${formatShortDate(end, settings.language)}`;

  return (
    <View style={{ flex: 1 }}>
      <DateNav
        title={t.week}
        label={label}
        onPrev={() => router.setParams({ date: addDays(start, -7) })}
        onNext={() => router.setParams({ date: addDays(start, 7) })}
        onToday={start === startOfWeek(today) ? undefined : () => router.setParams({ date: today })}
      />
      <SwipeNav onPrev={() => router.setParams({ date: addDays(start, -7) })} onNext={() => router.setParams({ date: addDays(start, 7) })}>
      <ScrollView contentContainerStyle={styles.container}>
        {Object.entries(days).map(([key, occ], i) => {
          const isToday = key === today;
          return (
            <Pressable
              key={key}
              onPress={() => router.navigate({ pathname: '/day', params: { date: key } })}
              style={[styles.day, { backgroundColor: c.card, borderColor: isToday ? c.today : c.border, borderWidth: isToday ? 1.5 : StyleSheet.hairlineWidth }]}
            >
              <View style={styles.dayHead}>
                <Text style={[styles.weekday, { color: isToday ? c.today : c.text }]}>{t.weekdaysShort[i]}</Text>
                <Text style={[styles.date, { color: c.muted }]}>{fromKey(key).getDate()}.</Text>
              </View>
              <View style={styles.lines}>
                {occ.length === 0 ? <Text style={{ color: c.muted }}>{t.emptyShort}</Text> : null}
                {occ.map((o) => {
                  const color = o.done ? c.done : accentOf(o.item, c);
                  return (
                    <Text key={o.item.id} numberOfLines={1} style={[styles.line, { color: o.done ? c.done : c.text }]}>
                      <Text style={{ color, fontWeight: '700' }}>{o.item.time ? formatTime(o.item.time, settings.language) : '●'}{endTimeOf(o.item) ? `–${formatTime(endTimeOf(o.item)!, settings.language)}` : ''}</Text>
                      {'  '}
                      {o.item.title}
                    </Text>
                  );
                })}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
      </SwipeNav>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 12, gap: 8, maxWidth: 720, width: '100%', alignSelf: 'center' },
  day: { flexDirection: 'row', borderRadius: 10, padding: 10 },
  dayHead: { width: 48 },
  weekday: { fontSize: 15, fontWeight: '800' },
  date: { fontSize: 12 },
  lines: { flex: 1, gap: 3 },
  line: { fontSize: 14 },
  strike: { textDecorationLine: 'line-through' },
});
