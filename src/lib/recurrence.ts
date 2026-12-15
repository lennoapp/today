import { addDays, daysInMonth, diffDays, fromKey, timeToMinutes } from './date';
import type { Item, Occurrence } from './types';

/** Does `item` occur on the day `key`? */
export function occursOn(item: Item, key: string): boolean {
  if (item.deleted) return false;
  if (item.exDates.includes(key)) return false;
  const diff = diffDays(item.date, key);
  if (diff < 0) return false;
  switch (item.repeat) {
    case 'none':
      return diff === 0;
    case 'daily':
      return true;
    case 'weekly':
      return diff % 7 === 0;
    case 'monthly': {
      const start = fromKey(item.date);
      const d = fromKey(key);
      const wanted = Math.min(start.getDate(), daysInMonth(d.getFullYear(), d.getMonth()));
      return d.getDate() === wanted;
    }
    case 'yearly': {
      const start = fromKey(item.date);
      const d = fromKey(key);
      if (d.getMonth() !== start.getMonth()) return false;
      const wanted = Math.min(start.getDate(), daysInMonth(d.getFullYear(), d.getMonth()));
      return d.getDate() === wanted;
    }
  }
}

/**
 * Items for one day: todos without a time first (in creation order),
 * then appointments chronologically. Checking an item never moves it.
 */
export function occurrencesOn(items: Item[], key: string): Occurrence[] {
  const list = items
    .filter((it) => occursOn(it, key))
    .map((item) => ({ item, date: key, done: item.doneDates.includes(key) }));
  return list.sort(compareOccurrences);
}

export function compareOccurrences(a: Occurrence, b: Occurrence): number {
  const ta = a.item.time;
  const tb = b.item.time;
  if (ta === null && tb !== null) return -1;
  if (ta !== null && tb === null) return 1;
  if (ta !== null && tb !== null) {
    const d = timeToMinutes(ta) - timeToMinutes(tb);
    if (d !== 0) return d;
  }
  return a.item.createdAt - b.item.createdAt;
}

/** Occurrences in the inclusive range [from, to], grouped by day key. */
export function occurrencesInRange(items: Item[], from: string, to: string): Record<string, Occurrence[]> {
  const out: Record<string, Occurrence[]> = {};
  const days = diffDays(from, to);
  for (let i = 0; i <= days; i++) {
    const key = addDays(from, i);
    out[key] = occurrencesOn(items, key);
  }
  return out;
}
