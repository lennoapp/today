import { addDays, at, isValidTime, toKey } from './date';
import { formatShortDate, formatTime } from './format';
import { strings } from './i18n';
import { occurrencesOn } from './recurrence';
import type { Item, Language, ReminderKey } from './types';

/** Hour of the daily summary and the window for the 30-minute reminders. */
export const SUMMARY_HOUR = 9;
export const REMINDER_END_HOUR = 18;
export const REMINDER_INTERVAL_MIN = 30;
/** How many days ahead fallback summaries and item reminders are scheduled. */
export const DAYS_AHEAD = 7;
const MAX_ITEM_REMINDERS = 120;

/**
 * Prefix of the 9:00 summaries and the 30-minute reminders. Each one has its own
 * identifier (daily-YYYY-MM-DD-HHMM) so they can all be scheduled in advance and
 * fire while the app is closed. A small patch of expo-notifications
 * (patches/expo-notifications+*.patch) shows every identifier with this prefix
 * under the same Android tag, so each new one replaces the previous one.
 */
export const DAILY_ID = 'daily';
/** Today and tomorrow get the full row of 30-minute reminders, later days only the 9:00 summary. */
export const FULL_REMINDER_DAYS = 2;

export interface PlannedNotification {
  id: string;
  date: Date;
  title: string;
  body: string;
  kind: 'daily' | 'summary' | 'item';
}

/** Compressed list of a day's entries, one per line. */
export function summaryBody(items: Item[], key: string, lang: Language): string {
  const s = strings[lang];
  const occ = occurrencesOn(items, key).filter((o) => !o.done);
  if (occ.length === 0) return s.notifNothing;
  return occ.map((o) => `• ${o.item.time ? formatTime(o.item.time, lang) + ' ' : ''}${o.item.title}`).join('\n');
}

function summaryFor(items: Item[], key: string, lang: Language) {
  const count = occurrencesOn(items, key).filter((o) => !o.done).length;
  return { title: strings[lang].notifSummaryTitle(count), body: summaryBody(items, key, lang) };
}

/**
 * Next slot for the "daily" notification:
 * - today 9:00 if it is earlier than that and today is not confirmed,
 * - the next half hour until 18:00 if today is not confirmed,
 * - otherwise tomorrow 9:00.
 */
export function nextDailySlot(now: Date, confirmedDate: string | null): { date: Date; isReminder: boolean } {
  const today = toKey(now);
  const confirmed = confirmedDate === today;
  const summary = new Date(now);
  summary.setHours(SUMMARY_HOUR, 0, 0, 0);
  if (!confirmed) {
    if (now < summary) return { date: summary, isReminder: false };
    const next = new Date(now);
    next.setSeconds(0, 0);
    const m = next.getMinutes();
    next.setMinutes(m - (m % REMINDER_INTERVAL_MIN) + REMINDER_INTERVAL_MIN);
    const end = new Date(now);
    end.setHours(REMINDER_END_HOUR, 0, 0, 0);
    if (next <= end) return { date: next, isReminder: true };
  }
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(SUMMARY_HOUR, 0, 0, 0);
  return { date: tomorrow, isReminder: false };
}

function reminderTime(key: string, time: string | null, r: ReminderKey, summaryTime: string): Date | null {
  // Todos without a time: only "day before" makes sense, at 9:00 the day before.
  if (time === null) {
    if (r !== 'dayBefore') return null;
    const d = at(addDays(key, -1), summaryTime);
    return d;
  }
  const start = at(key, time);
  const minutes = { dayBefore: 24 * 60, h3: 180, h1: 60, min30: 30 }[r];
  return new Date(start.getTime() - minutes * 60000);
}

const pad2 = (n: number) => (n < 10 ? '0' + n : '' + n);

export function planNotifications(
  items: Item[],
  confirmedDate: string | null,
  now: Date,
  lang: Language,
  summaryTime = '09:00',
): PlannedNotification[] {
  if (!isValidTime(summaryTime)) summaryTime = '09:00';
  const [sh, sm] = summaryTime.split(':').map(Number);
  const summaryMin = sh * 60 + sm;
  const s = strings[lang];
  const out: PlannedNotification[] = [];

  // 1) 9:00 summaries and 30-minute reminders, all scheduled in advance so they
  //    also arrive when the app is closed. They replace each other on Android.
  const today = toKey(now);
  const confirmedToday = confirmedDate === today;
  for (let i = 0; i <= DAYS_AHEAD; i++) {
    if (i === 0 && confirmedToday) continue;
    const key = addDays(today, i);
    const sum = summaryFor(items, key, lang);
    const slots: { date: Date; isReminder: boolean }[] = [{ date: at(key, summaryTime), isReminder: false }];
    if (i < FULL_REMINDER_DAYS) {
      for (let m = summaryMin + REMINDER_INTERVAL_MIN; m <= REMINDER_END_HOUR * 60; m += REMINDER_INTERVAL_MIN) {
        slots.push({ date: at(key, `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`), isReminder: true });
      }
    }
    for (const slot of slots) {
      if (slot.date <= now) continue;
      const hhmm = `${pad2(slot.date.getHours())}${pad2(slot.date.getMinutes())}`;
      out.push({
        id: `${DAILY_ID}-${key}-${hhmm}`,
        date: slot.date,
        title: slot.isReminder ? s.notifReminderTitle : sum.title,
        body: sum.body,
        kind: slot.isReminder ? 'daily' : 'summary',
      });
    }
  }

  // 3) Reminders for single entries.
  const itemReminders: PlannedNotification[] = [];
  for (let i = 0; i <= DAYS_AHEAD + 1; i++) {
    const key = addDays(today, i);
    for (const o of occurrencesOn(items, key)) {
      if (o.done) continue;
      for (const r of o.item.reminders) {
        const date = reminderTime(key, o.item.time, r, summaryTime);
        if (!date || date <= now) continue;
        const when = o.item.time
          ? `${r === 'dayBefore' ? s.notifTomorrow + ', ' : formatShortDate(key, lang) + ', '}${formatTime(o.item.time, lang)}`
          : `${s.notifTomorrow}: ${s.notifTodo}`;
        itemReminders.push({
          id: `item-${o.item.id}-${key}-${r}`,
          date,
          title: s.notifEventTitle(o.item.title),
          body: o.item.comment ? `${when}\n${o.item.comment}` : when,
          kind: 'item',
        });
      }
    }
  }
  itemReminders.sort((a, b) => a.date.getTime() - b.date.getTime());
  out.push(...itemReminders.slice(0, MAX_ITEM_REMINDERS));
  return out;
}
