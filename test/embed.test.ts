import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dot, embedDocs, embedFeats, embedQuery, packEmbed, parseEmbed } from '../src/domain/embed.ts';
import { buildIndex, recommend, type CorpusEntry } from '../src/domain/recommend.ts';
import { buildMemberRecIndex, recommendMembers } from '../src/domain/memberRecommend.ts';
import { expandMembers } from '../src/domain/memberIndex.ts';

const buf = readFileSync('data/embed-model.bin');
const model = parseEmbed(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));

test('임베딩 특징: 한국어는 2-그램(k), 영어는 낱말(e), 빈 쪽은 건너뛴다', () => {
  const f = embedFeats('날짜 선택', 'Date picker');
  assert.ok(f.includes('k날짜') && f.includes('e' + 'date') && f.includes('epicker'));
  assert.deepEqual(embedFeats('', ''), []);
});

test('임베딩 파일: 저장·읽기가 되고(양자화 오차 작음), 어휘 밖 글은 null, 같은 글은 같은 벡터', () => {
  const vocab = ['eaa', 'ebb', 'ecc'], K = 4, rows = Float32Array.from([1, 0, 0, 0, 0, 1, 0, 0, 0.5, 0.5, 0, 0]);
  const m = parseEmbed(packEmbed(vocab, rows, K).buffer.slice(0) as ArrayBuffer);
  assert.equal(m.V, 3); assert.equal(m.K, 4);
  assert.ok(Math.abs(m.E[0] - 1) < 0.01 && Math.abs(m.E[9] - 0.5) < 0.01);
  assert.ok(embedDocs(m, ['aa']).some((x) => x > 0.99), '어휘 안 낱말은 정규화된 단위 벡터');
  assert.equal(embedQuery(m, '전혀없는말'), null);
  assert.deepEqual(embedDocs(model, ['calendar date']), embedDocs(model, ['calendar date']));
  const a = embedDocs(model, ['date picker calendar']);
  let n = 0; for (let k = 0; k < model.K; k++) n += a[k] * a[k];
  assert.ok(Math.abs(n - 1) < 1e-4, '정규화');
});

test('임베딩 결합(컨트롤): 사전·낱말이 겹치지 않아도 의미가 가까운 클래스가 올라오고, 임베딩이 없으면 이전과 같다', () => {
  const mk = (n: string, t: string, k: string): CorpusEntry => ({ n, c: 1, k, t, m: '' } as CorpusEntry);
  const corpus = [mk('sap.x.Calendar', 'Displays a calendar so that the user can pick a date', '사용자가 날짜를 고를 수 있는 달력을 보여 줍니다'), mk('sap.x.Gauge', 'Shows a meter gauge with a needle', '바늘이 달린 계기판을 보여 줍니다')];
  const q = '날짜를 고르게 하고 싶어요';
  const plain = recommend(buildIndex(corpus), q, [], 2).results;
  const withEmb = recommend(buildIndex(corpus, undefined, undefined, undefined, model), q, [], 2).results;
  assert.equal(withEmb[0]?.c.n, 'sap.x.Calendar');
  assert.ok(withEmb.length >= plain.length);
  assert.deepEqual(recommend(buildIndex(corpus), q, [], 2).results.map((r) => r.c.n), plain.map((r) => r.c.n), '임베딩 없는 색인은 결과가 변하지 않는다');
});

test('임베딩 결합(메서드): 낱말이 맞은 행은 점수가 코사인만큼 오르고, 낱말이 안 맞은 행도 가까우면 후보로 올라오며, 임베딩이 없으면 이전과 같다', () => {
  const raw = { c: ['sap.x.Dialog', 'sap.x.Other'], m: [[0, 'm', 'open', 0, 0, 'Opens the dialog and shows it to the user.'], [1, 'm', 'refresh', 0, 0, 'Reloads the data from the server.']] } as unknown as Parameters<typeof expandMembers>[0];
  const rows = expandMembers(raw);
  const intents = [{ ko: ['열기'], en: ['open'] }] as unknown as Parameters<typeof recommendMembers>[2];
  const q = '대화상자 열기';
  const plain = recommendMembers(buildMemberRecIndex(rows), q, intents, 3).results;
  const withEmb = recommendMembers(buildMemberRecIndex(rows, undefined, undefined, undefined, model), q, intents, 3).results;
  assert.equal(plain[0].r.n, 'open'); assert.equal(withEmb[0].r.n, 'open');
  assert.ok(withEmb[0].score > 1, '정규화한 점수(1) + 코사인 가중분');
  assert.ok(withEmb.some((r) => r.r.n === 'refresh' && r.ko), '낱말이 안 맞아도 코사인 상위 행은 후보(한국어 설명의 비슷한 표현으로 표시)');
  assert.ok(!plain.some((r) => r.r.n === 'refresh'));
  assert.ok(dot(embedDocs(model, ['open dialog']), 0, embedQuery(model, '대화상자 열기') as Float32Array, model.K) > 0);
});
