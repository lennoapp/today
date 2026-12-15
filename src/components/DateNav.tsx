import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';

export function DateNav({ label, onPrev, onNext, onToday }: { label: string; onPrev: () => void; onNext: () => void; onToday?: () => void }) {
  const { t } = useStore();
  const c = useTheme();
  return (
    <View style={[styles.bar, { backgroundColor: c.card, borderBottomColor: c.border }]}>
      <Pressable onPress={onPrev} hitSlop={12} style={styles.arrow}>
        <Text style={[styles.arrowText, { color: c.primary }]}>‹</Text>
      </Pressable>
      <View style={styles.center}>
        <Text style={[styles.label, { color: c.text }]} numberOfLines={1}>
          {label}
        </Text>
        {onToday ? (
          <Pressable onPress={onToday} hitSlop={8}>
            <Text style={[styles.today, { color: c.primary }]}>{t.today}</Text>
          </Pressable>
        ) : null}
      </View>
      <Pressable onPress={onNext} hitSlop={12} style={styles.arrow}>
        <Text style={[styles.arrowText, { color: c.primary }]}>›</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  arrow: { paddingHorizontal: 18, paddingVertical: 4 },
  arrowText: { fontSize: 30, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center' },
  label: { fontSize: 16, fontWeight: '700' },
  today: { fontSize: 13, fontWeight: '600', marginTop: 2 },
});
