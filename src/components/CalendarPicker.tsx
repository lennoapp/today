import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { addMonths, daysInMonth, fromKey, startOfMonth, todayKey, toKey } from '../lib/date';
import { formatMonthYear } from '../lib/format';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';

/** Month grid to pick a date. Works the same on Android and web. */
export function CalendarPicker({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  const { t, settings } = useStore();
  const c = useTheme();
  const [month, setMonth] = useState(startOfMonth(value));
  const first = fromKey(month);
  const offset = (first.getDay() + 6) % 7;
  const total = daysInMonth(first.getFullYear(), first.getMonth());
  const cells: (string | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= total; d++) cells.push(toKey(new Date(first.getFullYear(), first.getMonth(), d)));
  while (cells.length % 7 !== 0) cells.push(null);
  const today = todayKey();

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Pressable onPress={() => setMonth(addMonths(month, -1))} hitSlop={12} style={styles.nav}>
          <Text style={[styles.navText, { color: c.primary }]}>‹</Text>
        </Pressable>
        <Text style={[styles.title, { color: c.text }]}>{formatMonthYear(month, settings.language)}</Text>
        <Pressable onPress={() => setMonth(addMonths(month, 1))} hitSlop={12} style={styles.nav}>
          <Text style={[styles.navText, { color: c.primary }]}>›</Text>
        </Pressable>
      </View>
      <View style={styles.row}>
        {t.weekdaysShort.map((w) => (
          <Text key={w} style={[styles.weekday, { color: c.muted }]}>
            {w}
          </Text>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((key, i) => {
          if (!key) return <View key={`e${i}`} style={styles.cell} />;
          const selected = key === value;
          const isToday = key === today;
          return (
            <Pressable key={key} style={styles.cell} onPress={() => onChange(key)}>
              <View
                style={[
                  styles.day,
                  selected && { backgroundColor: c.primary },
                  !selected && isToday && { borderWidth: 1.5, borderColor: c.primary },
                ]}
              >
                <Text style={{ color: selected ? c.primaryText : c.text, fontWeight: isToday ? '700' : '400' }}>{fromKey(key).getDate()}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingVertical: 8 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  nav: { paddingHorizontal: 12, paddingVertical: 4 },
  navText: { fontSize: 26, fontWeight: '600' },
  title: { fontSize: 16, fontWeight: '600' },
  row: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, marginBottom: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1.2, alignItems: 'center', justifyContent: 'center' },
  day: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
