import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DateNav } from '../components/DateNav';
import { accentOf, tintOf } from '../lib/categories';
import { SwipeNav } from '../components/SwipeNav';
import { addDays, addMonths, daysInMonth, fromKey, isValidKey, startOfMonth, todayKey } from '../lib/date';
import { formatMonthYear, formatTime } from '../lib/format';
import { occurrencesInRange } from '../lib/recurrence';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';

const MAX_LINES = 4;

/** Month grid: per day a few short titles and a counter. */
export default function MonthScreen() {
  const { items, t, settings } = useStore();
  const c = useTheme();
  const params = useLocalSearchParams<{ date?: string }>();
  const month = startOfMonth(isValidKey(params.date) ? params.date : todayKey());
  const first = fromKey(month);
  const total = daysInMonth(first.getFullYear(), first.getMonth());
  const last = addDays(month, total - 1);
  const occ = useMemo(() => occurrencesInRange(items, month, last), [items, month, last]);
  const offset = (first.getDay() + 6) % 7;
  const cells: (string | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 0; d < total; d++) cells.push(addDays(month, d));
  while (cells.length % 7 !== 0) cells.push(null);
  const today = todayKey();

  return (
    <View style={{ flex: 1 }}>
      <DateNav
        title={t.month}
        label={formatMonthYear(month, settings.language)}
        onPrev={() => router.setParams({ date: addMonths(month, -1) })}
        onNext={() => router.setParams({ date: addMonths(month, 1) })}
        onToday={month === startOfMonth(today) ? undefined : () => router.setParams({ date: today })}
      />
      <SwipeNav onPrev={() => router.setParams({ date: addMonths(month, -1) })} onNext={() => router.setParams({ date: addMonths(month, 1) })}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.row}>
          {t.weekdaysShort.map((w) => (
            <Text key={w} style={[styles.weekday, { color: c.muted }]}>
              {w}
            </Text>
          ))}
        </View>
        <View style={styles.grid}>
          {cells.map((key, i) => {
            if (!key) return <View key={`e${i}`} style={[styles.cell, { borderColor: c.border }]} />;
            const list = occ[key] ?? [];
            const open = list.filter((o) => !o.done);
            const isToday = key === today;
            return (
              <Pressable
                key={key}
                onPress={() => router.navigate({ pathname: '/day', params: { date: key } })}
                style={[styles.cell, { borderColor: c.border }, isToday && { backgroundColor: c.eventBg }]}
              >
                <Text style={[styles.num, { color: isToday ? c.today : c.text, fontWeight: isToday ? '800' : '600' }]}>{fromKey(key).getDate()}</Text>
                {list.slice(0, MAX_LINES).map((o) => (
                  <Text
                    key={o.item.id}
                    numberOfLines={2}
                    style={[
                      styles.mini,
                      { backgroundColor: o.done ? c.doneBg : o.item.category ? tintOf(o.item, c) : o.item.time === null ? c.todoBg : c.eventBg, color: o.done ? c.done : accentOf(o.item, c) },
                    ]}
                  >
                    {o.item.time ? `${formatTime(o.item.time, settings.language)} ` : ''}
                    {o.item.title}
                  </Text>
                ))}
                {list.length > MAX_LINES ? <Text style={[styles.more, { color: c.muted }]}>+{list.length - MAX_LINES}</Text> : null}
                {open.length === 0 && list.length > 0 ? <Text style={[styles.more, { color: c.done }]}>✓</Text> : null}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      </SwipeNav>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 4, maxWidth: 900, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '600', marginBottom: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, minHeight: 110, borderWidth: StyleSheet.hairlineWidth, padding: 2, gap: 2 },
  num: { fontSize: 13 },
  mini: { fontSize: 10, lineHeight: 12, borderRadius: 3, paddingHorizontal: 2, paddingVertical: 1, overflow: 'hidden' },
  more: { fontSize: 10 },
});
