import assert from 'node:assert/strict';
import { test } from 'node:test';
import { currentStreak, dateKey, historyStart, parseDay, removeHabit, weekCount, weekStart } from '../src/records.js';

test('월요일에 새 주가 시작하며 같은 주의 서로 다른 날짜만 센다', () => {
  const records = { '2026-11-29': ['a'], '2026-11-30': ['a', 'a'], '2026-12-01': ['a', 'b'] };
  const tuesday = parseDay('2026-12-01');
  assert.equal(dateKey(weekStart(tuesday)), '2026-11-30');
  assert.equal(weekCount(records, 'a', tuesday), 2);
  assert.equal(weekCount(records, 'b', tuesday), 1);
  assert.equal(weekCount(records, 'a', parseDay('2026-12-07')), 0);
});

test('연속 일수는 월 경계를 넘고 비어 있는 날에서 끊긴다', () => {
  const records = { '2026-11-28': ['a'], '2026-11-30': ['a'], '2026-12-01': ['b'] };
  assert.equal(currentStreak(records, parseDay('2026-12-01')), 2);
  assert.equal(currentStreak(records, parseDay('2026-12-02')), 2);
  assert.equal(currentStreak(records, parseDay('2026-12-03')), 0);
  assert.equal(currentStreak(records, parseDay('2026-12-01'), 'a'), 1);
  assert.equal(currentStreak(records, parseDay('2026-12-02'), 'a'), 0);
});

test('연간 범위는 윤년 경계에서도 유효한 날짜에서 시작한다', () => {
  assert.equal(dateKey(historyStart(parseDay('2024-02-29'))), '2023-03-01');
  assert.equal(dateKey(historyStart(parseDay('2025-02-28'))), '2024-02-29');
});

test('습관을 삭제하면 그 습관의 기록만 지우고 다른 습관과 메모를 남긴다', () => {
  const state = { habits: [{ id: 'a' }, { id: 'b' }], records: { '2026-12-01': ['a', 'b'], '2026-11-30': ['a'] }, notes: { '2026-11-30': '메모' } };
  const next = removeHabit(state, 'a');
  assert.deepEqual(next, { habits: [{ id: 'b' }], records: { '2026-12-01': ['b'] }, notes: state.notes });
  assert.deepEqual(state.records['2026-11-30'], ['a']);
});
