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
