import { addDays, todayKey } from './date';
import { occurrencesOn } from './recurrence';
import type { Item } from './types';

/** From 20:00, or once everything of today is ticked off, the day view opens on tomorrow. */
export function defaultDayKey(items: Item[], now = new Date()): string {
  const today = todayKey(now);
  if (now.getHours() >= 20) return addDays(today, 1);
  const occ = occurrencesOn(items, today);
  if (occ.length > 0 && occ.every((o) => o.done)) return addDays(today, 1);
  return today;
}
