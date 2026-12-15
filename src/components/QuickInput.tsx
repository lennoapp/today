import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { parseQuickEntry, type ParsedEntry } from '../lib/ai';
import { localeOf } from '../lib/i18n';
import { useStore } from '../lib/store';
import { isSupabaseConfigured } from '../lib/supabase';
import { useTheme } from '../lib/theme';
import { Button } from './Button';

/** Write or speak a sentence, the AI fills in the form. */
export function QuickInput({ onParsed }: { onParsed: (entry: ParsedEntry) => void }) {
  const { t, settings, userEmail } = useStore();
  const c = useTheme();
  const [text, setText] = useState('');
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useSpeechRecognitionEvent('start', () => setListening(true));
  useSpeechRecognitionEvent('end', () => setListening(false));
  useSpeechRecognitionEvent('result', (e) => {
    const transcript = e.results[0]?.transcript;
    if (transcript) setText(transcript);
  });
  useSpeechRecognitionEvent('error', (e) => {
    setListening(false);
    if (e.error !== 'aborted' && e.error !== 'no-speech') setError(e.message || t.speechUnavailable);
  });

  if (!isSupabaseConfigured) return null;

  const toggleSpeech = async () => {
    setError(null);
    if (listening) {
      ExpoSpeechRecognitionModule.stop();
      return;
    }
    try {
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
        setError(t.speechUnavailable);
        return;
      }
      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm.granted) {
        setError(t.speechUnavailable);
        return;
      }
      ExpoSpeechRecognitionModule.start({ lang: localeOf(settings.language), interimResults: true, continuous: false });
    } catch {
      setError(t.speechUnavailable);
    }
  };

  const fill = async () => {
    if (!text.trim()) return;
    setLoading(true);
    setError(null);
    try {
      onParsed(await parseQuickEntry(text, settings.aiProvider, settings.language));
      setText('');
    } catch (e) {
      setError(`${t.quickError}${e instanceof Error && e.message ? `\n(${e.message})` : ''}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
      <Text style={[styles.title, { color: c.text }]}>✨ {t.quickInput}</Text>
      {!userEmail ? (
        <Text style={{ color: c.muted }}>{t.aiNeedsLogin}</Text>
      ) : (
        <>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={listening ? t.quickListening : t.quickPlaceholder}
            placeholderTextColor={c.muted}
            multiline
            style={[styles.input, { color: c.text, borderColor: c.border }]}
            onSubmitEditing={fill}
          />
          {error ? <Text style={{ color: c.danger }}>{error}</Text> : null}
          <View style={styles.buttons}>
            <Button
              label={listening ? `■ ${t.quickStop}` : `🎤 ${t.quickSpeak}`}
              variant={listening ? 'danger' : 'secondary'}
              onPress={toggleSpeech}
              style={styles.flex}
            />
            <Button label={t.quickFill} onPress={fill} loading={loading} disabled={!text.trim()} style={styles.flex} />
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 14, gap: 10, marginBottom: 20 },
  title: { fontSize: 15, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 8, padding: 10, minHeight: 60, fontSize: 15, textAlignVertical: 'top' },
  buttons: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
});
