import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ItemForm } from '../components/ItemForm';
import { isValidKey, todayKey } from '../lib/date';
import { useStore } from '../lib/store';

export default function AddScreen() {
  const { addItem } = useStore();
  const { date } = useLocalSearchParams<{ date?: string }>();
  const start = isValidKey(date) ? date : todayKey();
  // Bumped after saving so the next visit starts with an empty form.
  const [round, setRound] = useState(0);
  return (
    <ItemForm
      // Remount with a fresh form every time the screen is opened for another day.
      key={`${start}-${round}`}
      showQuickInput
      initial={{ title: '', comment: '', date: start, time: '09:00', reminders: [], repeat: 'none' }}
      onSave={(data) => {
        addItem(data);
        setRound((r) => r + 1);
        router.navigate({ pathname: '/day', params: { date: data.date } });
      }}
    />
  );
}
