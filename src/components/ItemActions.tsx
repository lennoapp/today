import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useStore, type NewItem } from '../lib/store';
import { useTheme } from '../lib/theme';
import type { Occurrence } from '../lib/types';
import { Button } from './Button';
import { CalendarPicker } from './CalendarPicker';

/**
 * Long-press menu of an entry: duplicate, copy to another day, delete.
 * Copies are single entries (no repetition), not done yet.
 */
export function ItemActions({ occ, onClose, onDelete }: { occ: Occurrence | null; onClose: () => void; onDelete: (occ: Occurrence) => void }) {
  const { t, addItem } = useStore();
  const c = useTheme();
  const [picking, setPicking] = useState(false);
  if (!occ) return null;
  const { item } = occ;

  const close = () => {
    setPicking(false);
    onClose();
  };
  const copyTo = (date: string) => {
    const data: NewItem = {
      title: item.title,
      comment: item.comment,
      date,
      time: item.time,
      reminders: item.reminders,
      repeat: 'none',
      ...(item.category ? { category: item.category } : {}),
      ...(item.duration ? { duration: item.duration } : {}),
    };
    return addItem(data);
  };

  return (
    <Modal transparent animationType="fade" visible onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close}>
        <Pressable style={[styles.box, { backgroundColor: c.card }]} onPress={() => {}}>
          <Text style={[styles.title, { color: c.text }]} numberOfLines={2}>
            {item.title}
          </Text>
          {picking ? (
            <>
              <Text style={[styles.text, { color: c.muted }]}>{t.actionCopyPick}</Text>
              <CalendarPicker
                value={occ.date}
                onChange={(date) => {
                  copyTo(date);
                  close();
                  router.navigate({ pathname: '/day', params: { date } });
                }}
              />
              <Button label={t.cancel} variant="secondary" onPress={() => setPicking(false)} />
            </>
          ) : (
            <View style={styles.buttons}>
              <Button
                label={`⧉ ${t.actionDuplicate}`}
                variant="secondary"
                onPress={() => {
                  const copy = copyTo(occ.date);
                  close();
                  router.push({ pathname: '/edit/[id]', params: { id: copy.id, date: occ.date } });
                }}
              />
              <Button label={`📅 ${t.actionCopyTo}`} variant="secondary" onPress={() => setPicking(true)} />
              <Button
                label={`🗑 ${t.delete}`}
                variant="danger"
                onPress={() => {
                  close();
                  onDelete(occ);
                }}
              />
              <Button label={t.cancel} variant="secondary" onPress={close} />
            </View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  box: { borderRadius: 14, padding: 18, maxWidth: 420, width: '100%', alignSelf: 'center', gap: 8 },
  title: { fontSize: 18, fontWeight: '700', marginBottom: 4 },
  text: { fontSize: 14 },
  buttons: { gap: 8 },
});
