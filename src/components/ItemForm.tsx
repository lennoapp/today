import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import type { ParsedEntry } from '../lib/ai';
import { formatLongDate, formatTime } from '../lib/format';
import { useStore, type NewItem } from '../lib/store';
import { useTheme } from '../lib/theme';
import { REMINDER_KEYS, REPEATS, type ReminderKey } from '../lib/types';
import { Button } from './Button';
import { CalendarPicker } from './CalendarPicker';
import { Chip } from './Chip';
import { QuickInput } from './QuickInput';
import { TimePicker } from './TimePicker';

type Open = 'date' | 'time' | null;

export function ItemForm({
  initial,
  onSave,
  onDelete,
  showQuickInput,
}: {
  initial: NewItem;
  onSave: (data: NewItem) => void;
  onDelete?: () => void;
  showQuickInput?: boolean;
}) {
  const { t, settings } = useStore();
  const c = useTheme();
  const [form, setForm] = useState<NewItem>(initial);
  const [lastTime, setLastTime] = useState(initial.time ?? '09:00');
  const [open, setOpen] = useState<Open>(null);
  const [error, setError] = useState<string | null>(null);
  const [aiFilled, setAiFilled] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);

  const set = (patch: Partial<NewItem>) => setForm((f) => ({ ...f, ...patch }));
  const noTime = form.time === null;

  const toggleReminder = (r: ReminderKey) =>
    set({ reminders: form.reminders.includes(r) ? form.reminders.filter((x) => x !== r) : [...form.reminders, r] });

  const save = (data: NewItem = form) => {
    if (!data.title.trim()) {
      setError(t.titleRequired);
      return;
    }
    const reminders = data.time === null ? data.reminders.filter((r) => r === 'dayBefore') : data.reminders;
    onSave({ ...data, title: data.title.trim(), comment: data.comment.trim(), reminders });
  };

  const applyAi = (p: ParsedEntry, note?: string) => {
    setAiNote(note ?? null);
    setForm({ ...p });
    if (p.time) setLastTime(p.time);
    setOpen(null);
    setError(null);
    setAiFilled(true);
  };

  const field = (label: string, value: string, which: Exclude<Open, null>, disabled?: boolean) => (
    <Pressable
      disabled={disabled}
      onPress={() => setOpen(open === which ? null : which)}
      style={[styles.field, { borderColor: open === which ? c.primary : c.border, backgroundColor: c.card, opacity: disabled ? 0.5 : 1 }]}
    >
      <Text style={[styles.fieldLabel, { color: c.muted }]}>{label}</Text>
      <Text style={[styles.fieldValue, { color: c.text }]}>{value}</Text>
      <Text style={{ color: c.muted }}>{open === which ? '▲' : '▼'}</Text>
    </Pressable>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {showQuickInput ? <QuickInput onParsed={applyAi} /> : null}

        {aiFilled ? (
          <View style={[styles.aiBox, { backgroundColor: c.eventBg, borderColor: c.primary }]}>
            <Text style={{ color: c.text, fontWeight: '600' }}>{t.quickFilled}</Text>
            {aiNote ? <Text style={{ color: c.muted, fontSize: 12 }}>{aiNote}</Text> : null}
            <View style={styles.row}>
              <Button label={`✓ ${t.quickAccept}`} onPress={() => save()} style={[styles.flex, styles.small]} />
              <Button label={`✎ ${t.quickCorrect}`} variant="secondary" onPress={() => setAiFilled(false)} style={[styles.flex, styles.small]} />
            </View>
          </View>
        ) : null}

        <Text style={[styles.label, { color: c.muted }]}>{t.title}</Text>
        <TextInput
          value={form.title}
          onChangeText={(title) => set({ title })}
          placeholder={t.titlePlaceholder}
          placeholderTextColor={c.muted}
          style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.card }]}
        />

        <Text style={[styles.label, { color: c.muted }]}>{t.comment}</Text>
        <TextInput
          value={form.comment}
          onChangeText={(comment) => set({ comment })}
          placeholder={t.commentPlaceholder}
          placeholderTextColor={c.muted}
          multiline
          style={[styles.input, styles.multiline, { color: c.text, borderColor: c.border, backgroundColor: c.card }]}
        />

        {field(t.date, formatLongDate(form.date, settings.language), 'date')}
        {open === 'date' ? (
          <CalendarPicker
            value={form.date}
            onChange={(date) => {
              set({ date });
              setOpen(null);
            }}
          />
        ) : null}

        <View style={[styles.noTimeRow, { borderColor: c.border, backgroundColor: noTime ? c.todoBg : c.card }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: noTime ? c.todo : c.text, fontWeight: '600' }}>{t.noTime}</Text>
            <Text style={{ color: c.muted, fontSize: 12 }}>{t.noTimeHint}</Text>
          </View>
          <Switch
            value={noTime}
            onValueChange={(v) => {
              if (v) {
                if (form.time) setLastTime(form.time);
                set({ time: null });
                if (open === 'time') setOpen(null);
              } else {
                set({ time: lastTime });
              }
            }}
          />
        </View>

        {field(t.time, form.time ? formatTime(form.time, settings.language) : t.noTime, 'time', noTime)}
        {open === 'time' && form.time ? <TimePicker value={form.time} onChange={(time) => set({ time })} /> : null}

        <Text style={[styles.label, { color: c.muted }]}>{t.reminder}</Text>
        <View style={styles.chips}>
          {REMINDER_KEYS.filter((r) => !noTime || r === 'dayBefore').map((r) => (
            <Chip key={r} label={t.reminders[r]} selected={form.reminders.includes(r)} onPress={() => toggleReminder(r)} />
          ))}
        </View>

        <Text style={[styles.label, { color: c.muted }]}>{t.repeat}</Text>
        <View style={styles.chips}>
          {REPEATS.map((r) => (
            <Chip key={r} label={t.repeats[r]} selected={form.repeat === r} onPress={() => set({ repeat: r })} />
          ))}
        </View>

        {error ? <Text style={[styles.error, { color: c.danger }]}>{error}</Text> : null}

        <View style={styles.actions}>
          <Button label={t.save} onPress={() => save()} big />
          <Button label={t.cancel} variant="secondary" onPress={() => (router.canGoBack() ? router.back() : router.replace('/day'))} />
          {onDelete ? <Button label={t.delete} variant="danger" onPress={onDelete} /> : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 48, maxWidth: 640, width: '100%', alignSelf: 'center' },
  label: { fontSize: 13, marginTop: 14, marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 16 },
  multiline: { minHeight: 70, textAlignVertical: 'top' },
  field: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 14, gap: 8 },
  fieldLabel: { width: 70, fontSize: 13 },
  fieldValue: { flex: 1, fontSize: 16 },
  noTimeRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  error: { marginTop: 12 },
  actions: { marginTop: 24, gap: 10 },
  aiBox: { borderWidth: 1.5, borderRadius: 12, padding: 10, gap: 8, marginBottom: 4 },
  row: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
  small: { paddingVertical: 8 },
});
