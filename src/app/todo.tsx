import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { parseTodoList } from '../lib/ai';
import { uuid } from '../lib/id';
import { splitTodosLocally } from '../lib/localParse';
import { useStore } from '../lib/store';
import { isSupabaseConfigured } from '../lib/supabase';
import { useTheme } from '../lib/theme';
import { loadTodos, pruneTodos, saveTodos, sortTodos, type TodoEntry } from '../lib/todoList';
import { useSpeechInput } from '../lib/useSpeechInput';

/**
 * General ToDo list without dates. Ticked-off entries move to the bottom
 * and are deleted 7 days after they were ticked off.
 */
export default function TodoScreen() {
  const { t, settings, userEmail } = useStore();
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const [list, setList] = useState<TodoEntry[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<TodoEntry | null>(null);
  const listRef = useRef<TodoEntry[]>([]);
  const speech = useSpeechInput(settings.language, setText, setNote, t.speechUnavailable);

  const commit = (next: TodoEntry[]) => {
    listRef.current = next;
    setList(next);
    saveTodos(next);
  };

  // Load once, and clean up old ticked-off entries whenever the screen is opened.
  useEffect(() => {
    loadTodos().then((l) => {
      listRef.current = l;
      setList(l);
    });
  }, []);
  useFocusEffect(
    useCallback(() => {
      const pruned = pruneTodos(listRef.current);
      if (pruned.length !== listRef.current.length) commit(pruned);
    }, []),
  );

  const sorted = useMemo(() => sortTodos(list), [list]);
  const open = sorted.filter((x) => x.doneAt === null);
  const done = sorted.filter((x) => x.doneAt !== null);

  const addTitles = (titles: string[]) => {
    const now = Date.now();
    const entries = titles.map((title, i) => ({ id: uuid(), title, createdAt: now + i, doneAt: null }));
    commit([...listRef.current, ...entries]);
  };

  const addOne = () => {
    const v = text.trim();
    if (!v) return;
    addTitles([v]);
    setText('');
    setNote(null);
  };

  const addWithAi = async () => {
    const v = text.trim();
    if (!v) return;
    setNote(null);
    if (!isSupabaseConfigured || !userEmail) {
      addTitles(splitTodosLocally(v));
      setText('');
      return;
    }
    setLoading(true);
    try {
      addTitles(await parseTodoList(v, settings.aiProvider, settings.language));
    } catch (e) {
      addTitles(splitTodosLocally(v));
      const reason = e instanceof Error && e.message ? ` (${e.message})` : '';
      setNote(`${t.quickFallback}${reason}`);
    } finally {
      setLoading(false);
      setText('');
    }
  };

  const toggle = (id: string) =>
    commit(listRef.current.map((x) => (x.id === id ? { ...x, doneAt: x.doneAt === null ? Date.now() : null } : x)));

  const row = (x: TodoEntry) => {
    const isDone = x.doneAt !== null;
    return (
      <Pressable
        key={x.id}
        onPress={() => toggle(x.id)}
        onLongPress={() => setToDelete(x)}
        delayLongPress={450}
        style={[styles.row, { backgroundColor: isDone ? c.doneBg : c.card, borderColor: c.border }]}
      >
        <View style={[styles.check, { borderColor: isDone ? c.done : c.todo, backgroundColor: isDone ? c.done : 'transparent' }]}>
          {isDone ? <Text style={styles.checkMark}>✓</Text> : null}
        </View>
        <Text style={[styles.title, { color: isDone ? c.done : c.text }]}>{x.title}</Text>
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: 40 + insets.bottom }]} keyboardShouldPersistTaps="handled">
        <View style={[styles.inputCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={speech.listening ? t.quickListening : t.todoPlaceholder}
            placeholderTextColor={c.muted}
            style={[styles.input, { color: c.text, borderColor: c.border }]}
            returnKeyType="done"
            onSubmitEditing={addOne}
            blurOnSubmit={false}
          />
          <Pressable
            onPress={() => {
              setNote(null);
              speech.toggle();
            }}
            accessibilityLabel={speech.listening ? t.quickStop : t.quickSpeak}
            style={[styles.icon, { borderColor: speech.listening ? c.danger : c.border, backgroundColor: speech.listening ? c.danger : c.card }]}
          >
            <Text style={styles.iconText}>{speech.listening ? '■' : '🎤'}</Text>
          </Pressable>
          <Pressable
            onPress={addWithAi}
            disabled={!text.trim() || loading}
            accessibilityLabel={t.quickFill}
            style={[styles.icon, { borderColor: c.primary, backgroundColor: c.card, opacity: !text.trim() ? 0.5 : 1 }]}
          >
            {loading ? <ActivityIndicator color={c.primary} size="small" /> : <Text style={styles.iconText}>✨</Text>}
          </Pressable>
          <Pressable
            onPress={addOne}
            disabled={!text.trim()}
            accessibilityLabel={t.add}
            style={[styles.icon, { backgroundColor: c.primary, borderColor: c.primary, opacity: !text.trim() ? 0.5 : 1 }]}
          >
            <Text style={[styles.iconText, { color: c.primaryText, fontWeight: '700' }]}>＋</Text>
          </Pressable>
        </View>
        {note ? <Text style={[styles.note, { color: c.muted }]}>{note}</Text> : null}

        {open.length === 0 ? <Text style={[styles.empty, { color: c.muted }]}>{t.todoEmpty}</Text> : null}
        {open.map(row)}
        {done.length > 0 ? <Text style={[styles.section, { color: c.muted }]}>{t.todoDoneSection}</Text> : null}
        {done.map(row)}
      </ScrollView>

      {toDelete ? (
        <Modal transparent animationType="fade" visible onRequestClose={() => setToDelete(null)}>
          <Pressable style={styles.backdrop} onPress={() => setToDelete(null)}>
            <Pressable style={[styles.box, { backgroundColor: c.card }]} onPress={() => {}}>
              <Text style={[styles.boxTitle, { color: c.text }]}>{toDelete.title}</Text>
              <Text style={{ color: c.muted, marginBottom: 12 }}>{t.todoDeleteQuestion}</Text>
              <View style={{ gap: 8 }}>
                <Button
                  label={t.delete}
                  variant="danger"
                  onPress={() => {
                    commit(listRef.current.filter((x) => x.id !== toDelete.id));
                    setToDelete(null);
                  }}
                />
                <Button label={t.cancel} variant="secondary" onPress={() => setToDelete(null)} />
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, maxWidth: 720, width: '100%', alignSelf: 'center', gap: 8 },
  inputCard: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 12, padding: 8, marginBottom: 4 },
  input: { flex: 1, minWidth: 0, width: 0, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 15 },
  icon: { width: 40, height: 40, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  iconText: { fontSize: 18 },
  note: { fontSize: 12 },
  empty: { textAlign: 'center', marginVertical: 24, fontSize: 15 },
  section: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, paddingVertical: 12, paddingHorizontal: 12 },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  checkMark: { color: '#fff', fontWeight: '800', fontSize: 13 },
  title: { flex: 1, fontSize: 16 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  box: { borderRadius: 14, padding: 20, maxWidth: 420, width: '100%', alignSelf: 'center' },
  boxTitle: { fontSize: 18, fontWeight: '700', marginBottom: 6 },
});
