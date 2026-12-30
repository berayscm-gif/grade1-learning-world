import test from 'node:test';
import assert from 'node:assert/strict';
import { knowledgeState } from '../js/mastery.js';

const rule = { window: 5, min_correct: 4, min_independent: 4, retained_after_days: 3 };
const DAY = 864e5;
const at = (day, i) => new Date(Date.UTC(2026, 0, 1) + day * DAY + i * 60000).toISOString();
const att = (day, i, ok, indep) => ({
  knowledge_id: 'K', timestamp: at(day, i),
  is_correct: ok, independent: indep, hint_used: !indep,
});

test('không có dữ liệu thì không ghi trạng thái đã học', () => {
  assert.equal(knowledgeState([], 'K', rule, false), 'not_introduced');
  assert.equal(knowledgeState([], 'K', rule, true), 'introduced');
});

test('chưa đủ 5 lượt thì là đang luyện tập', () => {
  const a = [0, 1, 2, 3].map(i => att(0, i, true, true));
  assert.equal(knowledgeState(a, 'K', rule), 'practicing');
});

test('5 lượt đúng độc lập là thành thạo ban đầu', () => {
  const a = [0, 1, 2, 3, 4].map(i => att(0, i, true, true));
  assert.equal(knowledgeState(a, 'K', rule), 'initial_mastery');
});

test('đúng 3/5 lượt thì chưa thành thạo', () => {
  const a = [true, true, true, false, false].map((ok, i) => att(0, i, ok, true));
  assert.equal(knowledgeState(a, 'K', rule), 'practicing');
});

test('đúng nhưng có gợi ý ở 2 lượt thì chưa thành thạo', () => {
  const a = [true, true, true, true, true].map((ok, i) => att(0, i, ok, i < 3));
  assert.equal(knowledgeState(a, 'K', rule), 'practicing');
});

test('làm đúng lại sau 3 ngày mới là còn nhớ', () => {
  const base = [0, 1, 2, 3, 4].map(i => att(0, i, true, true));
  assert.equal(knowledgeState([...base, att(1, 0, true, true)], 'K', rule), 'initial_mastery');
  assert.equal(knowledgeState([...base, att(3, 0, true, true)], 'K', rule), 'retained');
});