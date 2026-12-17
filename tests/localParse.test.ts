import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseLocally } from '../src/lib/localParse';

const today = '2026-12-16'; // Wednesday

test('German examples', () => {
  assert.deepEqual(parseLocally('Zahnarzt morgen 15 Uhr, 1h vorher erinnern', today), {
    title: 'Zahnarzt', comment: '', date: '2026-12-17', time: '15:00', reminders: ['h1'], repeat: 'none', category: 'health',
  });
  const a = parseLocally('Einkaufen', today);
  assert.equal(a.title, 'Einkaufen');
  assert.equal(a.date, today);
  assert.equal(a.time, null);
  const b = parseLocally('Jeden Montag 18:30 Sport, 30 min vorher', today);
  assert.equal(b.title, 'Sport');
  assert.equal(b.repeat, 'weekly');
  assert.equal(b.date, '2026-12-21');
  assert.equal(b.time, '18:30');
  assert.deepEqual(b.reminders, ['min30']);
  const c = parseLocally('Steuer abgeben am 24.12. einen Tag vorher erinnern', today);
  assert.equal(c.title, 'Steuer abgeben');
  assert.equal(c.date, '2026-12-24');
  assert.deepEqual(c.reminders, ['dayBefore']);
  const d = parseLocally('Freitag um 9 Uhr Meeting - Raum 3', today);
  assert.equal(d.date, '2026-12-18');
  assert.equal(d.time, '09:00');
  assert.equal(d.title, 'Meeting');
  assert.equal(d.comment, 'Raum 3');
  const e = parseLocally('Mama anrufen übermorgen', today);
  assert.equal(e.title, 'Mama anrufen');
  assert.equal(e.date, '2026-12-18');
  const f = parseLocally('Geburtstag Oma 3.1. jährlich', today);
  assert.equal(f.date, '2027-01-03');
  assert.equal(f.repeat, 'yearly');
});

test('English examples', () => {
  const a = parseLocally('Dentist tomorrow at 3 pm, remind me 1 hour before', today);
  assert.equal(a.title, 'Dentist');
  assert.equal(a.date, '2026-12-17');
  assert.equal(a.time, '15:00');
  assert.deepEqual(a.reminders, ['h1']);
});
