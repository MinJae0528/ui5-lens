import { test } from 'node:test';
import assert from 'node:assert/strict';
import { learnAssoc } from '../src/domain/assoc.ts';
import { expandAssoc } from '../src/domain/koMatch.ts';
import { buildIndex, recommend, type CorpusEntry } from '../src/domain/recommend.ts';

test('연관 사전 학습: 같이 자주 나오는 한국어 조각과 영어 낱말을 잇고, 어디에나 있는 낱말·드문 짝은 버린다', () => {
  const pairs: [string, string[]][] = [];
  for (let i = 0; i < 6; i++) pairs.push(['달력에서 날짜를 고릅니다', ['date', 'select', 'common']]);
  for (let i = 0; i < 6; i++) pairs.push(['대화상자를 엽니다', ['dialog', 'open', 'common']]);
  for (let i = 0; i < 6; i++) pairs.push(['목록을 보여 줍니다', ['list', 'show', 'common']]);
  for (let i = 0; i < 20; i++) pairs.push(['배경 문장 '.repeat(1) + i, ['noise' + i]]);
  pairs.push(['날짜 한 번', ['rare']]);
  const d = learnAssoc(pairs, { min: 3, top: 3, minP: 0.2 });
  assert.equal(d['날짜']?.[0][0], 'date');
  assert.ok(!Object.values(d).some((l) => l.some(([e]) => e === 'common')), '모든 쌍에 나오는 낱말은 정보가 없다');
  assert.ok(!Object.values(d).some((l) => l.some(([e]) => e === 'rare')), '한 번 나온 짝은 버린다');
  assert.deepEqual(learnAssoc(pairs, { min: 3, top: 3, minP: 0.2 }), d, '같은 입력이면 같은 결과');
});

test('사전 확장: 질문의 조각마다 영어 낱말 증거를 모으고(최대 1), 이미 사전 용어로 잡힌 낱말은 건너뛴다', () => {
  const a = { '날짜': [['date', 0.8], ['time', 0.2]], '선택': [['date', 0.5]] } as Record<string, [string, number][]>;
  const ex = expandAssoc(a, '날짜 선택');
  assert.equal(ex.get('date'), 1);
  assert.equal(ex.get('time'), 0.2);
  assert.ok(!expandAssoc(a, '날짜 선택', new Map([['date', 1]])).has('date'));
  assert.equal(expandAssoc(undefined, '날짜').size, 0);
});

test('사전 확장 점수: 사전·영어 낱말이 없는 질문도 영어 설명으로 후보가 되고, 사전이 없으면 이전과 같다', () => {
  const mk = (n: string, t: string, k: string): CorpusEntry => ({ n, c: 1, k, t, m: '' } as CorpusEntry);
  const corpus = [mk('sap.x.Calendar', 'Displays a calendar to pick a date', '날짜를 고르는 달력'), mk('sap.x.Gauge', 'Shows a meter gauge', '계기판')];
  const q = '아무개묘사 날짜';
  const without = recommend(buildIndex(corpus), q, [], 3);
  const withA = recommend(buildIndex(corpus, undefined, undefined, { '날짜': [['date', 0.9]] }), q, [], 3);
  assert.equal(withA.results[0]?.c.n, 'sap.x.Calendar');
  assert.ok(withA.results.length >= without.results.length);
});
