import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';

/** Slim "Bestätigen" bar. Confirming stops today's reminders. */
export function ConfirmBanner() {
  const { t, isConfirmedToday, confirmToday } = useStore();
  const c = useTheme();
  if (isConfirmedToday) {
    return <Text style={[styles.confirmed, { color: c.muted }]}>✓ {t.confirmed}</Text>;
  }
  return (
    <View style={[styles.bar, { backgroundColor: c.confirmBg, borderColor: c.confirmBorder }]}>
      <Text style={[styles.title, { color: c.text }]} numberOfLines={2}>
        {t.confirmShort}
      </Text>
      <Pressable onPress={confirmToday} style={[styles.button, { backgroundColor: c.primary }]} accessibilityRole="button">
        <Text style={[styles.buttonText, { color: c.primaryText }]}>{t.confirm}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 10, paddingVertical: 6, paddingLeft: 12, paddingRight: 6, marginBottom: 14 },
  title: { flex: 1, fontSize: 14, fontWeight: '600' },
  button: { borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  buttonText: { fontSize: 14, fontWeight: '700' },
  confirmed: { fontSize: 12, marginBottom: 10, textAlign: 'center' },
});
