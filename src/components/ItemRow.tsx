import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { accentOf, tintOf } from '../lib/categories';
import { endTimeOf } from '../lib/duration';
import { formatTime } from '../lib/format';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import type { Occurrence } from '../lib/types';

/**
 * One entry in the day view.
 * Tap = edit, tick = done (greyed out, stays in place), long press = actions (copy, delete).
 * (Horizontal swipes change the day, see SwipeNav.)
 */
export function ItemRow({ occ, onLongPress, overlap }: { occ: Occurrence; onLongPress: (occ: Occurrence) => void; overlap?: boolean }) {
  const { toggleDone, settings, t } = useStore();
  const c = useTheme();
  const { item, done, date } = occ;
  const isTodo = item.time === null;
  const endTime = endTimeOf(item);
  // Category colour for the bar; done entries turn grey (no strike-through).
  const accent = done ? c.done : accentOf(item, c);
  const bg = done ? c.doneBg : isTodo ? tintOf(item, c) : c.card;

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/edit/[id]', params: { id: item.id, date } })}
      onLongPress={() => onLongPress(occ)}
      delayLongPress={450}
      style={[styles.row, { backgroundColor: bg, borderLeftColor: accent, borderColor: c.border }]}
    >
      <View style={styles.timeCol}>
        <Text style={[styles.time, { color: accent }]}>{item.time ? formatTime(item.time, settings.language) : '•'}</Text>
        {endTime ? <Text style={[styles.end, { color: done ? c.done : c.muted }]}>–{formatTime(endTime, settings.language)}</Text> : null}
      </View>
      <View style={styles.body}>
        <Text style={[styles.title, { color: done ? c.done : c.text }]} numberOfLines={2}>
          {item.title}
          {item.repeat !== 'none' ? '  ↻' : ''}
        </Text>
        {overlap ? <Text style={[styles.overlap, { color: c.danger }]}>⚠ {t.overlapShort}</Text> : null}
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
  comment: { fontSize: 13, marginTop: 2 },
  end: { fontSize: 12, fontVariant: ['tabular-nums'] },
  overlap: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  checkMark: { color: '#fff', fontWeight: '800', fontSize: 14 },
});
