import { StyleSheet, Text, View } from 'react-native';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import { Button } from './Button';

/** Big "Bestätigen" card. Confirming stops today's reminders. */
export function ConfirmBanner() {
  const { t, isConfirmedToday, confirmToday } = useStore();
  const c = useTheme();
  if (isConfirmedToday) {
    return <Text style={[styles.confirmed, { color: c.muted }]}>✓ {t.confirmed}</Text>;
  }
  return (
    <View style={[styles.card, { backgroundColor: c.confirmBg, borderColor: c.confirmBorder }]}>
      <Text style={[styles.title, { color: c.text }]}>{t.confirmTitle}</Text>
      <Text style={[styles.hint, { color: c.muted }]}>{t.confirmHint}</Text>
      <Button label={t.confirm} big onPress={confirmToday} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1.5, borderRadius: 14, padding: 16, gap: 8, marginBottom: 16 },
  title: { fontSize: 17, fontWeight: '700' },
  hint: { fontSize: 13, marginBottom: 4 },
  confirmed: { fontSize: 13, marginBottom: 12, textAlign: 'center' },
});
