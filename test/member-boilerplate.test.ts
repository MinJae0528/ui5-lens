import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMemberRecIndex, recommendMembers, BOILERPLATE_DECL } from '../src/domain/memberRecommend.ts';
import type { MemberRow } from '../src/domain/memberIndex.ts';
import type { IntentEntry } from '../src/domain/recommend.ts';

const intents: IntentEntry[] = [{ ko: ['별점'], en: ['rating', 'indicator'] }] as unknown as IntentEntry[];
const row = (c: string, n: string, t: string): MemberRow => ({ c, k: 'm', n, f: 0, s: null, t, a: null });

test('틀 메서드(여러 클래스가 똑같이 선언, 이름에 질문 낱말 없음)는 클래스 이름만 겹쳐서는 올라오지 못한다', () => {
  const rows: MemberRow[] = [];
  for (let i = 0; i < BOILERPLATE_DECL + 5; i++) rows.push(row(`sap.m.Class${i}`, 'getMetadata', `Returns a metadata object for class sap.m.Class${i}.`));
  rows.push(row('sap.m.RatingIndicator', 'getMetadata', 'Returns a metadata object for class sap.m.RatingIndicator.'));
  rows.push(row('sap.m.RatingIndicator', 'displayOnly', 'Rating indicator is not interactive.'));
  const r = recommendMembers(buildMemberRecIndex(rows), '별점', intents, 5, { classes: new Map([['sap.m.RatingIndicator', 1]]) });
  assert.equal(r.results[0].r.n, 'displayOnly');
  assert.ok(r.results.findIndex((x) => x.r.n === 'getMetadata') > 0);
});

test('이름에 질문 낱말이 있으면 많이 선언된 멤버라도 감점하지 않는다', () => {
  const rows: MemberRow[] = [];
  for (let i = 0; i < BOILERPLATE_DECL + 5; i++) rows.push(row(`sap.m.Class${i}`, 'getRating', 'Gets the rating.'));
  const r = recommendMembers(buildMemberRecIndex(rows), 'rating', intents, 3);
  assert.equal(r.results[0].r.n, 'getRating');
});
