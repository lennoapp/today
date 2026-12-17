import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { DeleteDialog } from '../../components/DeleteDialog';
import { ItemForm } from '../../components/ItemForm';
import { useStore } from '../../lib/store';
import type { Occurrence } from '../../lib/types';

export default function EditScreen() {
  const { items, updateItem, t } = useStore();
  const { id, date } = useLocalSearchParams<{ id: string; date?: string }>();
  const item = items.find((it) => it.id === id);
  const [toDelete, setToDelete] = useState<Occurrence | null>(null);

  if (!item) {
    return (
      <View style={{ padding: 24 }}>
        <Text>{t.emptyShort}</Text>
      </View>
    );
  }
  const backToDay = (d: string) => router.navigate({ pathname: '/day', params: { date: d } });

  return (
    <>
      <ItemForm
        key={item.id}
        initial={{ title: item.title, comment: item.comment, date: item.date, time: item.time, reminders: item.reminders, repeat: item.repeat, category: item.category, duration: item.duration }}
        editingId={item.id}
        onSave={(data) => {
          updateItem(item.id, data);
          backToDay(item.repeat === 'none' ? data.date : date ?? data.date);
        }}
        onDelete={() => setToDelete({ item, date: date ?? item.date, done: false })}
      />
      <DeleteDialog occ={toDelete} onClose={() => setToDelete(null)} onDeleted={() => backToDay(date ?? item.date)} />
    </>
  );
}
