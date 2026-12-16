import { useNavigation } from 'expo-router';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';

/**
 * One compact header line for Tag / Woche / Monat:
 * ☰  Tag   ‹ Di., 15. Dez. ›   Heute
 * (replaces the default drawer header, see _layout.tsx)
 */
export function DateNav({
  title,
  label,
  onPrev,
  onNext,
  onToday,
}: {
  title: string;
  label: string;
  onPrev: () => void;
  onNext: () => void;
  onToday?: () => void;
}) {
  const { t } = useStore();
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  const wide = width >= 1000;
  return (
    <View style={[styles.bar, { backgroundColor: c.card, borderBottomColor: c.border, paddingTop: insets.top + 4 }]}>
      {wide ? null : (
        <Pressable
          onPress={() => (navigation as unknown as { openDrawer?: () => void }).openDrawer?.()}
          hitSlop={10}
          style={styles.menu}
          accessibilityLabel="Menu"
        >
          <Text style={[styles.menuText, { color: c.text }]}>☰</Text>
        </Pressable>
      )}
      <Text style={[styles.title, { color: c.text }]}>{title}</Text>
      <Pressable onPress={onPrev} hitSlop={10} style={styles.arrow}>
        <Text style={[styles.arrowText, { color: c.primary }]}>‹</Text>
      </Pressable>
      <Text style={[styles.label, { color: c.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {label}
      </Text>
      <Pressable onPress={onNext} hitSlop={10} style={styles.arrow}>
        <Text style={[styles.arrowText, { color: c.primary }]}>›</Text>
      </Pressable>
      <View style={styles.todayBox}>
        {onToday ? (
          <Pressable onPress={onToday} hitSlop={8} style={[styles.todayPill, { borderColor: c.primary }]}>
            <Text style={[styles.today, { color: c.primary }]}>{t.today}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingBottom: 4, paddingHorizontal: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  menu: { paddingHorizontal: 10, paddingVertical: 6 },
  menuText: { fontSize: 22 },
  title: { fontSize: 18, fontWeight: '700', marginRight: 4 },
  arrow: { paddingHorizontal: 8, paddingVertical: 2 },
  arrowText: { fontSize: 28, fontWeight: '600' },
  label: { flexShrink: 1, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  todayBox: { flex: 1, alignItems: 'flex-end', paddingRight: 8 },
  todayPill: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 },
  today: { fontSize: 12, fontWeight: '700' },
});
