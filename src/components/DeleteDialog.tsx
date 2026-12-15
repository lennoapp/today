import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import type { Occurrence } from '../lib/types';
import { Button } from './Button';

/** Asks before deleting; for repeating entries: only this day or the whole series. */
export function DeleteDialog({ occ, onClose, onDeleted }: { occ: Occurrence | null; onClose: () => void; onDeleted?: () => void }) {
  const { t, deleteItem, deleteOccurrence } = useStore();
  const c = useTheme();
  if (!occ) return null;
  const recurring = occ.item.repeat !== 'none';
  const done = () => {
    onClose();
    onDeleted?.();
  };
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.box, { backgroundColor: c.card }]} onPress={() => {}}>
          <Text style={[styles.title, { color: c.text }]}>{occ.item.title}</Text>
          <Text style={[styles.text, { color: c.muted }]}>{recurring ? t.deleteRecurringQuestion : t.deleteQuestion}</Text>
          <View style={styles.buttons}>
            {recurring ? (
              <>
                <Button label={t.deleteOnlyThis} variant="danger" onPress={() => { deleteOccurrence(occ.item.id, occ.date); done(); }} />
                <Button label={t.deleteAll} variant="danger" onPress={() => { deleteItem(occ.item.id); done(); }} />
              </>
            ) : (
              <Button label={t.delete} variant="danger" onPress={() => { deleteItem(occ.item.id); done(); }} />
            )}
            <Button label={t.cancel} variant="secondary" onPress={onClose} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  box: { borderRadius: 14, padding: 20, maxWidth: 420, width: '100%', alignSelf: 'center' },
  title: { fontSize: 18, fontWeight: '700', marginBottom: 6 },
  text: { fontSize: 15, marginBottom: 16 },
  buttons: { gap: 8 },
});
