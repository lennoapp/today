import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addMonths, startOfWeek } from '../src/lib/date';
import { mergeItems } from '../src/lib/merge';
import { nextDailySlot, planNotifications } from '../src/lib/notificationPlan';
import { occurrencesOn, occursOn } from '../src/lib/recurrence';
import type { Item } from '../src/lib/types';

let n = 0;
function item(p: Partial<Item>): Item {
  n++;
  return {
    id: `id${n}`,
    title: `T${n}`,
    comment: '',
    date: '2026-12-15',
    time: null,
    reminders: [],
    repeat: 'none',
    doneDates: [],
    exDates: [],
    createdAt: n,
    updatedAt: n,
    ...p,
  };
}

test('untimed todos come first, then appointments by time; done items keep their place', () => {
  const a = item({ time: '14:00' });
  const b = item({ time: null });
  const c = item({ time: '08:30', doneDates: ['2026-12-15'] });
  const d = item({ time: null });
  const order = occurrencesOn([a, b, c, d], '2026-12-15').map((o) => o.item.id);
  assert.deepEqual(order, [b.id, d.id, c.id, a.id]);
  assert.equal(occurrencesOn([c], '2026-12-15')[0].done, true);
});

test('recurrence rules', () => {
  const weekly = item({ date: '2026-12-15', repeat: 'weekly' });
  assert.ok(occursOn(weekly, '2026-12-22'));
  assert.ok(!occursOn(weekly, '2026-12-23'));
  assert.ok(!occursOn(weekly, '2026-12-08'));
  const monthly = item({ date: '2026-01-31', repeat: 'monthly' });
  assert.ok(occursOn(monthly, '2026-02-28'));
  assert.ok(occursOn(monthly, '2026-03-31'));
  assert.ok(!occursOn(monthly, '2026-03-28'));
  const yearly = item({ date: '2024-02-29', repeat: 'yearly' });
  assert.ok(occursOn(yearly, '2025-02-28'));
  const daily = item({ repeat: 'daily', exDates: ['2026-12-17'] });
  assert.ok(occursOn(daily, '2026-12-16'));
  assert.ok(!occursOn(daily, '2026-12-17'));
  assert.ok(!occursOn(item({ deleted: true }), '2026-12-15'));
});

test('date helpers', () => {
  assert.equal(startOfWeek('2026-12-20'), '2026-12-14');
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
});

test('daily slot: 9:00 summary, then every 30 min until 18:00, stops after confirming', () => {
  const d = (h: number, m: number) => new Date(2026, 11, 15, h, m);
  const fmt = (x: Date) => `${x.getDate()} ${x.getHours()}:${x.getMinutes()}`;
  assert.equal(fmt(nextDailySlot(d(7, 0), null).date), '15 9:0');
  assert.equal(nextDailySlot(d(7, 0), null).isReminder, false);
  assert.equal(fmt(nextDailySlot(d(9, 0), null).date), '15 9:30');
  assert.equal(nextDailySlot(d(9, 0), null).isReminder, true);
  assert.equal(fmt(nextDailySlot(d(9, 45), null).date), '15 10:0');
  assert.equal(fmt(nextDailySlot(d(17, 40), null).date), '15 18:0');
  assert.equal(fmt(nextDailySlot(d(18, 0), null).date), '16 9:0');
  assert.equal(fmt(nextDailySlot(d(10, 0), '2026-12-15').date), '16 9:0');
  assert.equal(fmt(nextDailySlot(d(7, 0), '2026-12-15').date), '16 9:0');
});

test('plan: 9:00 summaries and 30-minute reminders scheduled in advance, item reminders', () => {
  const now = new Date(2026, 11, 15, 10, 5);
  const items = [
    item({ title: 'Zahnarzt', date: '2026-12-16', time: '15:00', reminders: ['dayBefore', 'h1'] }),
    item({ title: 'Einkaufen', date: '2026-12-15', time: null }),
  ];
  const plan = planNotifications(items, null, now, 'de');
  assert.ok(new Set(plan.map((p) => p.id)).size === plan.length, 'ids are unique');
  assert.ok(plan.every((p) => p.date > now));
  // Today: 10:30 … 18:00 = 16 reminders, no 9:00 summary (already past).
  const today = plan.filter((p) => p.id.startsWith('daily-2026-12-15-'));
  assert.equal(today.length, 16);
  assert.equal(today[0].id, 'daily-2026-12-15-1030');
  assert.equal(today[0].title, 'Erinnerung: Bitte Termine bestätigen');
  assert.match(today[0].body, /Einkaufen/);
  // Tomorrow: summary + 18 reminders; later days only the summary.
  assert.equal(plan.filter((p) => p.id.startsWith('daily-2026-12-16-')).length, 19);
  assert.equal(plan.filter((p) => p.id.startsWith('daily-2026-12-17-')).length, 1);
  assert.equal(plan.find((p) => p.id === 'daily-2026-12-16-0900')!.kind, 'summary');
  // Confirmed today: nothing left for today.
  const confirmed = planNotifications(items, '2026-12-15', now, 'de');
  assert.equal(confirmed.filter((p) => p.id.startsWith('daily-2026-12-15-')).length, 0);
  assert.equal(plan.filter((p) => p.kind === 'item').length, 2);
  assert.ok(plan.length < 450, 'stays below the Android alarm limit');
});

test('sync merge: newest version wins, local-only items are pushed', () => {
  const base = item({ title: 'A', updatedAt: 100 });
  const localNewer = { ...base, title: 'A2', updatedAt: 200 };
  const remoteOnly = item({ title: 'R', updatedAt: 50 });
  const localOnly = item({ title: 'L', updatedAt: 60 });
  const { merged, toPush } = mergeItems([localNewer, localOnly], [base, remoteOnly]);
  assert.equal(merged.find((m) => m.id === base.id)!.title, 'A2');
  assert.ok(merged.some((m) => m.id === remoteOnly.id));
  assert.deepEqual(toPush.map((p) => p.id).sort(), [base.id, localOnly.id].sort());
  const { merged: m2, toPush: p2 } = mergeItems([base], [{ ...base, title: 'server', updatedAt: 300 }]);
  assert.equal(m2[0].title, 'server');
  assert.equal(p2.length, 0);
});
