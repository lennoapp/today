import type { Item, Occurrence } from './types';

export const DURATIONS = [15, 30, 45, 60, 90, 120, 180];

const toMin = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

/** End time HH:MM of an appointment with a duration, or null. */
export function endTimeOf(item: Pick<Item, 'time' | 'duration'>): string | null {
  if (!item.time || !item.duration || item.duration <= 0) return null;
  const end = Math.min(toMin(item.time) + item.duration, 24 * 60 - 1);
  const pad = (n: number) => (n < 10 ? '0' + n : '' + n);
  return `${pad(Math.floor(end / 60))}:${pad(end % 60)}`;
}

/** Do two timed entries collide? Appointments without a duration count as a point in time. */
export function overlaps(a: Pick<Item, 'time' | 'duration'>, b: Pick<Item, 'time' | 'duration'>): boolean {
  if (!a.time || !b.time) return false;
  const as = toMin(a.time);
  const bs = toMin(b.time);
  const ae = as + (a.duration ?? 0);
  const be = bs + (b.duration ?? 0);
  if (as === bs) return true;
  return as < be && bs < ae;
}

/** Ids of the entries of one day that overlap another one (done entries are ignored). */
export function overlappingIds(occ: Occurrence[]): Set<string> {
  const timed = occ.filter((o) => o.item.time !== null && !o.done);
  const ids = new Set<string>();
  for (let i = 0; i < timed.length; i++)
    for (let j = i + 1; j < timed.length; j++)
      if (overlaps(timed[i].item, timed[j].item)) {
        ids.add(timed[i].item.id);
        ids.add(timed[j].item.id);
      }
  return ids;
}

export function formatDuration(min: number, lang: 'de' | 'en'): string {
  if (min < 60) return `${min} min`;
  const h = min / 60;
  const s = Number.isInteger(h) ? String(h) : String(h).replace('.', lang === 'de' ? ',' : '.');
  return lang === 'de' ? `${s} Std.` : `${s} h`;
}
