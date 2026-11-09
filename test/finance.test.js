import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cashStatus, cents, monthly, shift } from '../src/core/finance.ts';
test('integer money and unsupported values', () => {
  assert.equal(cents('10.09'), 1009);
  assert.equal(cents('7.1'), 710);
  for (const raw of ['10.123', '-3', '1e3', '1,000', 'abc', '', '0']) assert.equal(cents(raw), 0);
});
test('calendar boundaries, uncapped expenses and savings stay separate', () => {
  const rows = [
    { id: 1, kind: 'expense', day: '2024-02-29', category: 'Food', amount: 500 },
    { id: 2, kind: 'income', day: '2024-03-01', amount: 300 },
    { id: 3, kind: 'goal', day: '2024-02-10', amount: 1000 },
    { id: 4, kind: 'contribution', day: '2024-02-29', amount: 200, goal: 3 },
    { id: 5, kind: 'contribution', day: '2024-03-01', amount: 800, goal: 3 },
  ];
  const feb = monthly(rows, '2024-02');
  assert.equal(feb.net, -500);
  assert.equal(feb.series.length, 29);
  assert.equal(feb.series.at(-1), -500);
  assert.equal(feb.goals[0].percent, 20);
  assert.equal(feb.categories[0].limit, 0);
  const mar = monthly(rows, '2024-03');
  assert.equal(mar.goals[0].percent, 100);
  assert.equal(mar.net, 300);
  assert.equal(shift('2024-01', -1), '2023-12');
  assert.equal(shift('2024-12', 1), '2025-01');
});

test('Pip switches at the exact remaining income thresholds', () => {
  for (const [spent, mood] of [
    [0, 'high'],
    [5000, 'high'],
    [5001, 'steady'],
    [8000, 'steady'],
    [8001, 'low'],
    [10000, 'low'],
    [10001, 'negative'],
  ]) {
    assert.equal(cashStatus(10000, spent).mood, mood);
  }
  assert.equal(cashStatus(0, 0).mood, 'empty');
  assert.equal(cashStatus(0, 1).mood, 'negative');
});
test('Arabic and Persian amount entry keeps piastre precision', () => {
  assert.equal(cents('١٢٣٫٥٠'), 12350);
  assert.equal(cents('۱۲۳.۵'), 12350);
  assert.equal(cents('١٫٢٣٤'), 0);
  assert.equal(cents('١٫٢٫٣'), 0);
});
