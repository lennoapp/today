import { Pressable, StyleSheet, Text, View } from 'react-native';
import { pad } from '../lib/date';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);

/** Tap-friendly clock: one grid for hours, one for minutes. */
export function TimePicker({ value, onChange }: { value: string; onChange: (time: string) => void }) {
  const { t } = useStore();
  const c = useTheme();
  const [h, m] = value.split(':').map(Number);

  const chip = (label: string, selected: boolean, onPress: () => void, key: string) => (
    <Pressable
      key={key}
      onPress={onPress}
      style={[styles.chip, { borderColor: c.border, backgroundColor: selected ? c.primary : c.card }]}
    >
      <Text style={{ color: selected ? c.primaryText : c.text, fontVariant: ['tabular-nums'] }}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: c.muted }]}>{t.hour}</Text>
      <View style={styles.grid}>
        {HOURS.map((hour) => chip(pad(hour), hour === h, () => onChange(`${pad(hour)}:${pad(m)}`), `h${hour}`))}
      </View>
      <Text style={[styles.label, { color: c.muted }]}>{t.minute}</Text>
      <View style={styles.grid}>
        {MINUTES.map((min) => chip(pad(min), min === m, () => onChange(`${pad(h)}:${pad(min)}`), `m${min}`))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingVertical: 8 },
  label: { fontSize: 12, marginTop: 4, marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { width: 46, paddingVertical: 8, borderRadius: 8, borderWidth: 1, alignItems: 'center' },
});
