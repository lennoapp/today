import { fromKey } from './date';
import { strings } from './i18n';
import type { Language } from './types';

export function weekdayIndex(key: string): number {
  return (fromKey(key).getDay() + 6) % 7; // 0 = Monday
}

export function formatLongDate(key: string, lang: Language): string {
  const s = strings[lang];
  const d = fromKey(key);
  const wd = s.weekdaysLong[weekdayIndex(key)];
  return lang === 'de'
    ? `${wd}, ${d.getDate()}. ${s.months[d.getMonth()]} ${d.getFullYear()}`
    : `${wd}, ${s.months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

export function formatShortDate(key: string, lang: Language): string {
  const d = fromKey(key);
  return lang === 'de' ? `${d.getDate()}.${d.getMonth() + 1}.` : `${d.getMonth() + 1}/${d.getDate()}`;
}

export function formatMonthYear(key: string, lang: Language): string {
  const d = fromKey(key);
  return `${strings[lang].months[d.getMonth()]} ${d.getFullYear()}`;
}

/** ISO 8601 week number. */
export function isoWeek(key: string): number {
  const d = fromKey(key);
  const target = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNr = (target.getUTCDay() + 6) % 7;
  target.setUTCDate(target.getUTCDate() - dayNr + 3);
  const firstThursday = new Date(Date.UTC(target.getUTCFullYear(), 0, 4));
  const diff = (target.getTime() - firstThursday.getTime()) / 86400000;
  return 1 + Math.round((diff - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
}

export function formatTime(time: string, lang: Language): string {
  if (lang === 'de') return time;
  const [h, m] = time.split(':').map(Number);
  const suffix = h < 12 ? 'am' : 'pm';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m < 10 ? '0' + m : m} ${suffix}`;
}

export function formatDateTime(ts: number, lang: Language): string {
  const d = new Date(ts);
  const pad = (n: number) => (n < 10 ? '0' + n : '' + n);
  const date = lang === 'de' ? `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}` : `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
  return `${date} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Compact date for the header bar, e.g. "Di., 15. Dez." (year only if not the current one). */
export function formatCompactDate(key: string, lang: Language): string {
  const s = strings[lang];
  const d = fromKey(key);
  const wd = s.weekdaysShort[weekdayIndex(key)];
  const mon = s.months[d.getMonth()].slice(0, 3);
  const year = d.getFullYear() === new Date().getFullYear() ? '' : ` ${d.getFullYear()}`;
  return lang === 'de' ? `${wd}., ${d.getDate()}. ${mon}.${year}` : `${wd}, ${mon} ${d.getDate()}${year}`;
}
