import { addDays, addMonths, fromKey, pad } from './date';
import { guessCategory, type CategoryKey } from './categories';
import type { ReminderKey, Repeat } from './types';

/** Same shape as the AI result. */
export interface LocalParsed {
  title: string;
  comment: string;
  date: string;
  time: string | null;
  reminders: ReminderKey[];
  repeat: Repeat;
  category?: CategoryKey;
  duration?: number;
}

const WEEKDAYS: Record<string, number> = {
  // 0 = Monday
  montag: 0, monday: 0, mo: 0,
  dienstag: 1, tuesday: 1, di: 1,
  mittwoch: 2, wednesday: 2, mi: 2,
  donnerstag: 3, thursday: 3, do: 3,
  freitag: 4, friday: 4, fr: 4,
  samstag: 5, saturday: 5, sa: 5, sonnabend: 5,
  sonntag: 6, sunday: 6, so: 6,
};

function nextWeekday(today: string, wd: number, allowToday: boolean): string {
  const cur = (fromKey(today).getDay() + 6) % 7;
  let diff = (wd - cur + 7) % 7;
  if (diff === 0 && !allowToday) diff = 7;
  return addDays(today, diff);
}

/**
 * Simple rule-based parser for quick entries in German or English, used when
 * the AI is not available (no quota, offline, slow). Recognises dates
 * (heute, morgen, übermorgen, weekdays, 24.12.), times (15 Uhr, 15:30, 3 pm),
 * reminders (1 h / 3 h / 30 min / Tag vorher) and repetitions (täglich, jeden Montag …).
 */
export function parseLocally(input: string, today: string): LocalParsed {
  let text = ` ${input.trim()} `;
  // "von 18 bis 19:30 Uhr" / "18-19 Uhr" / "18:00 bis 19:00": keep the start, remember the end.
  let endTime: string | null = null;
  const range = /(?:\bvon\s+|\bfrom\s+)?\b(\d{1,2})(?:[:.](\d{2}))?\s*(?:uhr\s*)?(?:bis|until|to|-|–)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(uhr|h|am|pm)?(?!\.\d)/i;
  const rm = text.match(range);
  if (rm && Number(rm[1]) < 24 && Number(rm[3]) < 24 && Number(rm[3]) >= Number(rm[1]) && (rm[2] || rm[4] || rm[5])) {
    endTime = `${pad(Number(rm[3]))}:${rm[4] ?? '00'}`;
    text = text.replace(range, ` ${rm[1]}${rm[2] ? ':' + rm[2] : ''} Uhr `);
  }
  const lower = () => text.toLowerCase();
  const cut = (re: RegExp) => {
    text = text.replace(re, ' ');
  };

  // Reminders
  const reminders: ReminderKey[] = [];
  const remRe = /,?\s*(?:und\s+)?(?:(?:bitte\s+)?(?:erinner(?:e|n|ung)?|remind(?:\s+me)?)\s*(?:mich\s+)?)?((?:einen|1|one|a)\s+tag|(?:1|eine|one|an)\s*(?:h|std\.?|stunde|hour)|3\s*(?:h|std\.?|stunden|hours)|30\s*(?:min\.?|minuten|minutes)|(?:eine\s+)?halbe\s+stunde|half\s+an\s+hour|(?:day|tag))\s+(?:vorher|davor|before|early|earlier)(?:\s+erinnern)?/gi;
  for (const m of lower().matchAll(remRe)) {
    const r = m[1];
    if (/tag|day/.test(r)) reminders.push('dayBefore');
    else if (/30|halb|half/.test(r)) reminders.push('min30');
    else if (/^3/.test(r)) reminders.push('h3');
    else reminders.push('h1');
  }
  cut(remRe);
  cut(/,?\s*(?:bitte\s+)?erinner(?:e|n)\s*(?:mich)?\s*/gi);

  // Repetition
  let repeat: Repeat = 'none';
  let repeatWeekday: number | null = null;
  const everyWd = /\b(?:jeden|jede|every|immer)\s+(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|\b(montags|dienstags|mittwochs|donnerstags|freitags|samstags|sonntags)\b/i;
  const ew = lower().match(everyWd);
  if (ew) {
    repeat = 'weekly';
    repeatWeekday = WEEKDAYS[(ew[1] ?? ew[2].replace(/s$/, '')).toLowerCase()];
    cut(everyWd);
  } else if (/(?<!\p{L})(täglich|jeden tag|daily|every day)(?!\p{L})/iu.test(text)) {
    repeat = 'daily';
    cut(/(?<!\p{L})(täglich|jeden tag|daily|every day)(?!\p{L})/giu);
  } else if (/(?<!\p{L})(wöchentlich|jede woche|weekly|every week)(?!\p{L})/iu.test(text)) {
    repeat = 'weekly';
    cut(/(?<!\p{L})(wöchentlich|jede woche|weekly|every week)(?!\p{L})/giu);
  } else if (/\b(monatlich|jeden monat|monthly|every month)\b/i.test(text)) {
    repeat = 'monthly';
    cut(/\b(monatlich|jeden monat|monthly|every month)\b/gi);
  } else if (/(?<!\p{L})(jährlich|jedes jahr|yearly|every year|annually)(?!\p{L})/iu.test(text)) {
    repeat = 'yearly';
    cut(/(?<!\p{L})(jährlich|jedes jahr|yearly|every year|annually)(?!\p{L})/giu);
  }

  // Leftover repeat words (e.g. "wöchentlich" next to "mittwochs").
  cut(/(?<!\p{L})(täglich|wöchentlich|monatlich|jährlich|daily|weekly|monthly|yearly)(?!\p{L})/giu);

  // Date
  let date = today;
  let m: RegExpMatchArray | null;
  if (repeatWeekday !== null) {
    date = nextWeekday(today, repeatWeekday, true);
  } else if ((m = text.match(/(?<!\p{L})(übermorgen|day after tomorrow)(?!\p{L})/iu))) {
    date = addDays(today, 2);
    cut(/(?<!\p{L})(übermorgen|day after tomorrow)(?!\p{L})/giu);
  } else if ((m = text.match(/\b(morgen|tomorrow)\b/i))) {
    date = addDays(today, 1);
    cut(/\b(morgen|tomorrow)\b/gi);
  } else if ((m = text.match(/\b(heute|today)\b/i))) {
    cut(/\b(heute|today)\b/gi);
  } else if ((m = text.match(/\b(?:am\s+|on\s+)?(\d{1,2})\.(\d{1,2})\.(\d{2,4})?/))) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    let y = m[3] ? Number(m[3]) : fromKey(today).getFullYear();
    if (y < 100) y += 2000;
    let key = `${y}-${pad(mo)}-${pad(d)}`;
    if (!m[3] && key < today) key = `${y + 1}-${pad(mo)}-${pad(d)}`;
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) date = key;
    cut(/\b(?:am\s+|on\s+)?\d{1,2}\.\d{1,2}\.(\d{2,4})?/);
  } else if ((m = text.match(/(?<!\p{L})(?:(?:am|nächsten|nächste|next|on)\s+)?(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?!\p{L})/iu))) {
    const isNext = /nächst|next/i.test(m[0]);
    date = nextWeekday(today, WEEKDAYS[m[1].toLowerCase()], !isNext);
    cut(/(?<!\p{L})(?:(?:am|nächsten|nächste|next|on)\s+)?(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?!\p{L})/iu);
  } else if (/(?<!\p{L})(nächste woche|next week)(?!\p{L})/iu.test(text)) {
    date = addDays(today, 7);
    cut(/(?<!\p{L})(nächste woche|next week)(?!\p{L})/giu);
  } else if (/(?<!\p{L})(nächsten monat|next month)(?!\p{L})/iu.test(text)) {
    date = addMonths(today, 1);
    cut(/(?<!\p{L})(nächsten monat|next month)(?!\p{L})/giu);
  }

  // Time
  let time: string | null = null;
  const timeRe = /\b(?:um\s+|at\s+|ab\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(uhr|h\b|am|pm|a\.m\.|p\.m\.)(?:\s*(\d{2}))?|\b(?:um\s+|at\s+)?(\d{1,2})[:.](\d{2})\b/i;
  if ((m = text.match(timeRe))) {
    let h = Number(m[1] ?? m[5]);
    const min = Number(m[2] ?? m[4] ?? m[6] ?? 0);
    const suffix = (m[3] ?? '').toLowerCase();
    if (/p/.test(suffix) && h < 12) h += 12;
    if (/a/.test(suffix) && h === 12) h = 0;
    if (h < 24 && min < 60) time = `${pad(h)}:${pad(min)}`;
    cut(timeRe);
  } else if (/\b(mittags|noon)\b/i.test(text)) {
    time = '12:00';
    cut(/\b(mittags|noon)\b/gi);
  }

  // What is left is the title; text after " - " or ":" becomes the comment.
  let title = text.replace(/\s+/g, ' ').replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '').trim();
  title = title.replace(/\s+(am|um|at|on)$/i, '').trim();
  let comment = '';
  const split = title.match(/^(.+?)\s+[-–:]\s+(.+)$/);
  if (split) {
    title = split[1].trim();
    comment = split[2].trim();
  }
  if (!title) title = input.trim();
  title = title.charAt(0).toUpperCase() + title.slice(1);
  if (time === null) {
    // "1 h vorher" without a time makes no sense; keep "Tag vorher" only.
    for (let i = reminders.length - 1; i >= 0; i--) if (reminders[i] !== 'dayBefore') reminders.splice(i, 1);
  }
  const category = guessCategory(input);
  let duration: number | undefined;
  if (time && endTime) {
    const [h1, m1] = time.split(':').map(Number);
    const [h2, m2] = endTime.split(':').map(Number);
    const d = h2 * 60 + m2 - (h1 * 60 + m1);
    if (d > 0) duration = d;
  }
  return { title, comment, date, time, reminders: [...new Set(reminders)], repeat, ...(category ? { category } : {}), ...(duration ? { duration } : {}) };
}


/** Offline split of a todo sentence: commas, line breaks, "und"/"and", semicolons. */
export function splitTodosLocally(input: string): string[] {
  return input
    .split(/[\n,;]+|\s+(?:und|and|sowie|&)\s+/i)
    .map((s) => s.trim().replace(/[.!]+$/, ''))
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1));
}
