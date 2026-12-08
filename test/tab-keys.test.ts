import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextTabIndex } from '../src/domain/tabKeys.ts';

test('상세 탭 키보드: → ← 는 한 칸씩, 끝에서는 반대쪽 끝으로', () => {
  assert.equal(nextTabIndex('ArrowRight', 0, 11), 1);
  assert.equal(nextTabIndex('ArrowRight', 10, 11), 0);
  assert.equal(nextTabIndex('ArrowLeft', 3, 11), 2);
  assert.equal(nextTabIndex('ArrowLeft', 0, 11), 10);
});

test('상세 탭 키보드: Home·End 는 처음·끝, 다른 키는 무시', () => {
  assert.equal(nextTabIndex('Home', 7, 11), 0);
  assert.equal(nextTabIndex('End', 2, 11), 10);
  for (const k of ['Tab', 'Enter', ' ', 'ArrowDown', 'ArrowUp', 'a']) assert.equal(nextTabIndex(k, 2, 11), null, k);
  assert.equal(nextTabIndex('ArrowRight', 0, 0), null);
});
