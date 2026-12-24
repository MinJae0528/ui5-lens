import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recWhere } from '../src/domain/recWhere.ts';
import type { Rec } from '../src/domain/recommend.ts';

const rec = (over: Partial<Rec>): Rec => ({ c: { n: 'sap.m.DatePicker' }, why: { name: [], desc: [], mem: [] }, ko: false, task: false, ...over }) as unknown as Rec;

test('추천 이유 조각: 겹친 곳만, 같은 낱말은 한 번씩, 한국어·작업 목록 표시는 맨 뒤에', () => {
  assert.deepEqual(recWhere(rec({})), []);
  assert.deepEqual(recWhere(rec({ why: { name: ['date', 'date'], desc: ['date'], mem: [] }, ko: true, task: true })), ['이름: date', '공식 설명: date', '한국어 설명의 비슷한 표현', '미리 정리한 작업 목록의 비슷한 작업']);
});
