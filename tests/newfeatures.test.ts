import assert from 'node:assert/strict';
import { test } from 'node:test';
import { guessCategory } from '../src/lib/categories';
import { defaultDayKey } from '../src/lib/dayDefault';
import { parseLocally, splitTodosLocally } from '../src/lib/localParse';
import { KEEP_DONE_MS, pruneTodos, sortTodos, type TodoEntry } from '../src/lib/todoList';
import type { Item } from '../src/lib/types';

const item = (p: Partial<Item>): Item => ({
  id: Math.random().toString(),
  title: 'x',
  comment: '',
  date: '2026-12-16',
  time: null,
  reminders: [],
  repeat: 'none',
  doneDates: [],
  exDates: [],
  createdAt: 0,
  updatedAt: 0,
  ...p,
});

test('day view default: tomorrow from 20:00 or when everything is done', () => {
  const morning = new Date(2026, 11, 16, 10, 0);
  const evening = new Date(2026, 11, 16, 20, 0);
  assert.equal(defaultDayKey([], morning), '2026-12-16');
  assert.equal(defaultDayKey([], evening), '2026-12-17');
  assert.equal(defaultDayKey([item({ doneDates: ['2026-12-16'] })], morning), '2026-12-17');
  assert.equal(defaultDayKey([item({ doneDates: ['2026-12-16'] }), item({})], morning), '2026-12-16');
});

test('todo list: done at the bottom, deleted after 7 days', () => {
  const now = 1_000_000_000_000;
  const list: TodoEntry[] = [
    { id: 'a', title: 'A', createdAt: 1, doneAt: now - 1000 },
    { id: 'b', title: 'B', createdAt: 2, doneAt: null },
    { id: 'c', title: 'C', createdAt: 3, doneAt: now - KEEP_DONE_MS - 1 },
    { id: 'd', title: 'D', createdAt: 0, doneAt: null },
  ];
  assert.deepEqual(sortTodos(list).map((x) => x.id), ['d', 'b', 'a', 'c']);
  assert.deepEqual(pruneTodos(list, now).map((x) => x.id), ['a', 'b', 'd']);
});

test('offline todo split and category guess', () => {
  assert.deepEqual(splitTodosLocally('Milch, Brot und Batterien kaufen'), ['Milch', 'Brot', 'Batterien kaufen']);
  assert.equal(guessCategory('Zahnarzt morgen'), 'health');
  assert.equal(guessCategory('Geburtstag Oma'), 'birthday');
  assert.equal(guessCategory('Irgendwas'), undefined);
  assert.equal(parseLocally('Training morgen 18 Uhr', '2026-12-16').category, 'sport');
});

import { endTimeOf, overlappingIds, overlaps } from '../src/lib/duration';
import { planNotifications } from '../src/lib/notificationPlan';

test('duration, end time and overlaps', () => {
  assert.equal(endTimeOf({ time: '18:30', duration: 60 }), '19:30');
  assert.equal(endTimeOf({ time: '18:30' }), null);
  assert.ok(overlaps({ time: '18:30', duration: 60 }, { time: '19:00' }));
  assert.ok(!overlaps({ time: '18:30', duration: 30 }, { time: '19:00', duration: 30 }));
  assert.ok(overlaps({ time: '10:00' }, { time: '10:00' }));
  assert.ok(!overlaps({ time: '10:00' }, { time: '10:30' }));
  const a = item({ time: '18:30', duration: 60 });
  const b = item({ time: '19:00' });
  const c = item({ time: '21:00' });
  const ids = overlappingIds([a, b, c].map((i) => ({ item: i, date: '2026-12-16', done: false })));
  assert.deepEqual([...ids].sort(), [a.id, b.id].sort());
});

test('local parser reads a time range as duration', () => {
  const p = parseLocally('Training morgen von 18 bis 19:30 Uhr', '2026-12-16');
  assert.equal(p.time, '18:00');
  assert.equal(p.duration, 90);
  assert.equal(p.title, 'Training');
  assert.equal(parseLocally('Zahnarzt morgen 15 Uhr', '2026-12-16').duration, undefined);
});

test('morning summary time is configurable', () => {
  const now = new Date(2026, 11, 15, 6, 0);
  const plan = planNotifications([], null, now, 'de', '07:30');
  assert.ok(plan.some((p) => p.id === 'daily-2026-12-15-0730' && p.kind === 'summary'));
  assert.ok(plan.some((p) => p.id === 'daily-2026-12-15-0800' && p.kind === 'daily'));
  assert.ok(!plan.some((p) => p.id === 'daily-2026-12-15-0900' && p.kind === 'summary'));
});
