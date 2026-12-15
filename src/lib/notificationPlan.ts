import { addDays, at, toKey } from './date';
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
const MAX_ITEM_REMINDERS = 150;

/**
 * The single identifier shared by the 9:00 summary and all 30-minute reminders.
 * Android uses the identifier as the notification tag, so every new reminder
 * replaces the previous one instead of piling up.
 */
export const DAILY_ID = 'daily';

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

function reminderTime(key: string, time: string | null, r: ReminderKey): Date | null {
  // Todos without a time: only "day before" makes sense, at 9:00 the day before.
  if (time === null) {
    if (r !== 'dayBefore') return null;
    const d = at(addDays(key, -1), '09:00');
    return d;
  }
  const start = at(key, time);
  const minutes = { dayBefore: 24 * 60, h3: 180, h1: 60, min30: 30 }[r];
  return new Date(start.getTime() - minutes * 60000);
}

export function planNotifications(items: Item[], confirmedDate: string | null, now: Date, lang: Language): PlannedNotification[] {
  const s = strings[lang];
  const out: PlannedNotification[] = [];

  // 1) The replacing daily notification (summary or reminder).
  const slot = nextDailySlot(now, confirmedDate);
  const slotKey = toKey(slot.date);
  const sum = summaryFor(items, slotKey, lang);
  out.push({
    id: DAILY_ID,
    date: slot.date,
    title: slot.isReminder ? s.notifReminderTitle : sum.title,
    body: sum.body,
    kind: 'daily',
  });

  // 2) Fallback 9:00 summaries for later days, in case the app and its
  //    background task do not run for a while. They are replaced on every
  //    reschedule, so normally only the "daily" one is ever shown.
  const today = toKey(now);
  for (let i = 1; i <= DAYS_AHEAD; i++) {
    const key = addDays(today, i);
    if (key === slotKey) continue;
    const date = at(key, '09:00');
    if (date <= slot.date) continue;
    const f = summaryFor(items, key, lang);
    out.push({ id: `summary-${key}`, date, title: f.title, body: f.body, kind: 'summary' });
  }

  // 3) Reminders for single entries.
  const itemReminders: PlannedNotification[] = [];
  for (let i = 0; i <= DAYS_AHEAD + 1; i++) {
    const key = addDays(today, i);
    for (const o of occurrencesOn(items, key)) {
      if (o.done) continue;
      for (const r of o.item.reminders) {
        const date = reminderTime(key, o.item.time, r);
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
