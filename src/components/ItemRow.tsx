import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { formatTime } from '../lib/format';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import type { Occurrence } from '../lib/types';

/**
 * One entry in the day view.
 * Tap = edit, tick = done (greyed out, stays in place), swipe left = delete.
 */
export function ItemRow({ occ, onDelete }: { occ: Occurrence; onDelete: (occ: Occurrence) => void }) {
  const { toggleDone, settings } = useStore();
  const c = useTheme();
  const { item, done, date } = occ;
  const isTodo = item.time === null;
  const accent = done ? c.done : isTodo ? c.todo : c.event;
  const bg = done ? c.doneBg : isTodo ? c.todoBg : c.card;

  return (
    <ReanimatedSwipeable
      friction={2}
      rightThreshold={60}
      overshootRight={false}
      renderRightActions={(_p, _t, methods) => (
        <Pressable
          style={[styles.deleteAction, { backgroundColor: c.danger }]}
          onPress={() => {
            methods.close();
            onDelete(occ);
          }}
        >
          <Text style={styles.deleteText}>🗑</Text>
        </Pressable>
      )}
    >
      <Pressable
        onPress={() => router.push({ pathname: '/edit/[id]', params: { id: item.id, date } })}
        style={[styles.row, { backgroundColor: bg, borderLeftColor: accent, borderColor: c.border }]}
      >
        <View style={styles.timeCol}>
          <Text style={[styles.time, { color: accent }]}>{item.time ? formatTime(item.time, settings.language) : '•'}</Text>
        </View>
        <View style={styles.body}>
          <Text style={[styles.title, { color: done ? c.done : c.text }, done && styles.strike]} numberOfLines={2}>
            {item.title}
            {item.repeat !== 'none' ? '  ↻' : ''}
          </Text>
          {item.comment ? (
            <Text style={[styles.comment, { color: done ? c.done : c.muted }]} numberOfLines={2}>
              {item.comment}
            </Text>
          ) : null}
        </View>
        <Pressable
          hitSlop={10}
          onPress={() => toggleDone(item.id, date)}
          style={[styles.check, { borderColor: accent, backgroundColor: done ? accent : 'transparent' }]}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
        >
          {done ? <Text style={styles.checkMark}>✓</Text> : null}
        </Pressable>
      </Pressable>
    </ReanimatedSwipeable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderLeftWidth: 5,
    borderWidth: StyleSheet.hairlineWidth,
  },
  timeCol: { width: 64 },
  time: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  body: { flex: 1, paddingRight: 8 },
  title: { fontSize: 16, fontWeight: '500' },
  strike: { textDecorationLine: 'line-through' },
  comment: { fontSize: 13, marginTop: 2 },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  checkMark: { color: '#fff', fontWeight: '800', fontSize: 14 },
  deleteAction: { justifyContent: 'center', alignItems: 'center', width: 72, borderRadius: 10, marginLeft: 8 },
  deleteText: { fontSize: 22 },
});
