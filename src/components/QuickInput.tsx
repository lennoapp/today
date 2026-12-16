import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { parseQuickEntry, type ParsedEntry } from '../lib/ai';
import { todayKey } from '../lib/date';
import { parseLocally } from '../lib/localParse';
import { localeOf } from '../lib/i18n';
import { useStore } from '../lib/store';
import { isSupabaseConfigured } from '../lib/supabase';
import { useTheme } from '../lib/theme';

/** Write or speak a sentence, the AI fills in the form. */
export function QuickInput({ onParsed }: { onParsed: (entry: ParsedEntry, note?: string) => void }) {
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
    setError(null);
    const useAi = isSupabaseConfigured && !!userEmail;
    if (!useAi) {
      onParsed(parseLocally(text, todayKey()), t.quickLocalOnly);
      setText('');
      return;
    }
    setLoading(true);
    try {
      onParsed(await parseQuickEntry(text, settings.aiProvider, settings.language));
    } catch (e) {
      // AI not reachable (daily limit, offline, slow): fall back to the built-in recognition.
      const reason = e instanceof Error && e.message ? e.message : '';
      onParsed(parseLocally(text, todayKey()), `${t.quickFallback}${reason ? `\n(${reason})` : ''}`);
    } finally {
      setLoading(false);
      setText('');
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
      <View style={styles.row}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={listening ? t.quickListening : `✨ ${t.quickInput}: ${t.quickPlaceholder}`}
          placeholderTextColor={c.muted}
          style={[styles.input, { color: c.text, borderColor: c.border }]}
          returnKeyType="done"
          onSubmitEditing={fill}
        />
        <Pressable
          onPress={toggleSpeech}
          accessibilityLabel={listening ? t.quickStop : t.quickSpeak}
          style={[styles.icon, { borderColor: listening ? c.danger : c.border, backgroundColor: listening ? c.danger : c.card }]}
        >
          <Text style={styles.iconText}>{listening ? '■' : '🎤'}</Text>
        </Pressable>
        <Pressable
          onPress={fill}
          disabled={!text.trim() || loading}
          accessibilityLabel={t.quickFill}
          style={[styles.icon, { backgroundColor: c.primary, borderColor: c.primary, opacity: !text.trim() ? 0.5 : 1 }]}
        >
          {loading ? <ActivityIndicator color={c.primaryText} size="small" /> : <Text style={[styles.iconText, { color: c.primaryText }]}>✨</Text>}
        </Pressable>
      </View>
      {error ? <Text style={{ color: c.danger, fontSize: 12 }}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 8, gap: 6, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  input: { flex: 1, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 15 },
  icon: { width: 40, height: 40, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  iconText: { fontSize: 18 },
});
