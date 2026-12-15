import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { summarizeDay } from '../lib/ai';
import { useStore } from '../lib/store';
import { isSupabaseConfigured } from '../lib/supabase';
import { useTheme } from '../lib/theme';
import type { Occurrence } from '../lib/types';
import { Button } from './Button';

/** AI overview of the day, shown below all entries. Created on tap and cached per day. */
export function SmartSummary({ dateKey, occurrences }: { dateKey: string; occurrences: Occurrence[] }) {
  const { t, settings, summaries, setSummary, userEmail } = useStore();
  const c = useTheme();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const text = summaries[dateKey];

  if (!isSupabaseConfigured) return null;

  const create = async () => {
    setLoading(true);
    setError(null);
    try {
      setSummary(dateKey, await summarizeDay(dateKey, occurrences, settings.aiProvider, settings.language));
    } catch (e) {
      setError(`${t.quickError}${e instanceof Error && e.message ? `\n(${e.message})` : ''}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
      <Text style={[styles.title, { color: c.text }]}>✨ {t.smartSummary}</Text>
      {!userEmail ? (
        <Text style={{ color: c.muted }}>{t.aiNeedsLogin}</Text>
      ) : (
        <>
          {text ? <Text style={[styles.text, { color: c.text }]}>{text}</Text> : null}
          {error ? <Text style={{ color: c.danger }}>{error}</Text> : null}
          <Button
            label={text ? t.smartSummaryRefresh : t.smartSummaryCreate}
            variant="secondary"
            loading={loading}
            onPress={create}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 14, gap: 10, marginTop: 20 },
  title: { fontSize: 15, fontWeight: '700' },
  text: { fontSize: 15, lineHeight: 21 },
});
