import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parseSynText } from '../src/domain/recSyn.ts';
import { buildIndex, recommend, type CorpusEntry, type IntentEntry } from '../src/domain/recommend.ts';
import { buildMemberRecIndex, recommendMembers } from '../src/domain/memberRecommend.ts';
import { expandMembers } from '../src/domain/memberIndex.ts';
import { roundModel, type RecipeModel } from '../src/domain/recipeModel.ts';

const intents: IntentEntry[] = JSON.parse(readFileSync('data/intents.json', 'utf8')).intents;

test('합성 질문 파일 읽기: 클래스 줄과 멤버 줄, 중복 제거, 주석 무시', () => {
  const r = parseSynText([
    { kind: 'class', text: '# 주석\nm.Button | 버튼을 누르면 동작 ; 버튼을 누르면 동작 ; 짧은 글 하나\nm.Input | 한 줄 입력칸\n' },
    { kind: 'member', text: 'm.Input#liveChange,attachLiveChange | 글자를 칠 때마다 알림 ; 실시간 입력 감지\n' },
  ]);
  assert.deepEqual(r.c['sap.m.Button'], ['버튼을 누르면 동작', '짧은 글 하나']);
  assert.deepEqual(r.c['sap.m.Input'], ['한 줄 입력칸']);
  assert.deepEqual(r.m, [['sap.m.Input', ['liveChange', 'attachLiveChange'], ['글자를 칠 때마다 알림', '실시간 입력 감지']]]);
  assert.throws(() => parseSynText([{ kind: 'class', text: '형식이 틀린 줄' }]));
  assert.throws(() => parseSynText([{ kind: 'class', text: 'm.Input#x | 클래스 줄에 샵' }]));
});

test('저장소의 합성 질문 파일은 모두 형식이 맞고, 클래스·멤버마다 문장이 있다', () => {
  const files = readdirSync('data/synthetic').filter((f) => f.endsWith('.txt'));
  const syn = parseSynText(files.map((f) => ({ text: readFileSync(`data/synthetic/${f}`, 'utf8'), kind: f.startsWith('class-') ? 'class' as const : 'member' as const })));
  assert.ok(Object.keys(syn.c).length > 100 && syn.m.length > 300);
  for (const qs of Object.values(syn.c)) assert.ok(qs.length >= 1);
  for (const [, names, qs] of syn.m) assert.ok(names.length >= 1 && qs.length >= 1);
});

const corpus: CorpusEntry[] = [
  { n: 'sap.m.Panel', c: 1, t: 'A container for grouping content.', m: 'content headerText' },
  { n: 'sap.m.Carousel', c: 1, t: 'Navigate through content.', m: 'pages' },
];
test('합성 질문: 낱말이 겹치지 않아도 비슷한 문장을 가진 클래스가 올라오고, 합성 질문이 없으면 이전과 같다', () => {
  const q = '펼치고 접는 상자를 만들고 싶어요';
  const none = recommend(buildIndex(corpus), q, intents, 3).results.map((r) => r.c.n);
  assert.ok(!none.includes('sap.m.Panel') || none[0] !== 'sap.m.Panel');
  const withSyn = recommend(buildIndex(corpus, { 'sap.m.Panel': ['제목을 눌러 펼치고 접는 상자'] }), q, intents, 3).results.map((r) => r.c.n);
  assert.equal(withSyn[0], 'sap.m.Panel');
});

test('합성 질문(멤버): 이름·낱말이 하나도 안 겹쳐도 비슷한 문장이 있으면 후보가 되고, 없는 질문에는 비어 있다', () => {
  const rows = expandMembers({ c: ['sap.ui.core.mvc.Controller'], m: [[0, 'm', 'onInit', 0, 0, 'Called when the controller is instantiated.'], [0, 'm', 'onExit', 0, 0, 'Called when the view is destroyed.']] });
  const without = recommendMembers(buildMemberRecIndex(rows), '처음 만들어질 때 한 번 초기 설정을 하는 자리', [], 3).results;
  assert.deepEqual(without, []);
  const idx = buildMemberRecIndex(rows, [['sap.ui.core.mvc.Controller', ['onInit'], ['컨트롤러가 처음 만들어질 때 한 번 초기 설정을 하려면']]]);
  assert.equal(recommendMembers(idx, '처음 만들어질 때 한 번 초기 설정을 하는 자리', [], 3).results[0]?.r.n, 'onInit');
  assert.deepEqual(recommendMembers(idx, '오늘 점심 뭐 먹지', [], 3).results, []);
});

test('roundModel: 가중치를 소수 둘째 자리로 줄이고, 0 이 된 항목과 빈 표현을 버리며, 두 번 해도 같다', () => {
  const m: RecipeModel = { v: 1, vocab: ['a', 'b'], idf: [1.2345, 2.3456], classes: [{ id: 'x', centroid: [[0, 0.5555], [1, 0.004]], samples: [[[0, 0.1234]], [[1, 0.001]]] }] };
  const r = roundModel(m);
  assert.deepEqual(r.idf, [1.23, 2.35]);
  assert.deepEqual(r.classes[0].centroid, [[0, 0.56]]);
  assert.deepEqual(r.classes[0].samples, [[[0, 0.12]]]);
  assert.deepEqual(roundModel(r), r);
});

test('자동 파생: 합성 질문이 없는 항목은 공식 한국어 설명 조각으로 겹침을 재고, 합성 질문이 잘 맞는 질문에는 끼어들지 않는다', async () => {
  const { autoPieces } = await import('../src/domain/koMatch.ts');
  assert.deepEqual(autoPieces('', 2), []);
  assert.deepEqual(autoPieces('가나다라 마바사아, 자차카타. 짧다', 2), ['가나다라 마바사아', '자차카타']);
  assert.deepEqual(autoPieces('가나다라 마바사아, 자차카타', 1), ['가나다라 마바사아, 자차카타']);
  const mk = (n: string, k: string): CorpusEntry => ({ n, c: 1, k, t: '', m: '', x: '' } as CorpusEntry);
  const cs = [mk('sap.x.Alpha', '달력에서 날짜 범위를 고르는 컨트롤'), mk('sap.x.Beta', '표 머리글을 고정하는 컨트롤')];
  const q = '날짜 범위를 고르고 싶어요';
  const off = recommend(buildIndex(cs, { 'sap.x.Beta': ['표 머리글 고정'] }, 0), q, [], 2);
  const on = recommend(buildIndex(cs, { 'sap.x.Beta': ['표 머리글 고정'] }, 2), q, [], 2);
  assert.ok(on.results.length >= 1 && on.results[0].c.n === 'sap.x.Alpha');
  assert.ok((on.results[0].score ?? 0) >= (off.results[0]?.score ?? 0));
  // 합성 질문이 질문과 거의 같으면(top >= AUTO_TAU) 자동 파생 점수는 쓰지 않는다
  const near = recommend(buildIndex(cs, { 'sap.x.Beta': [q] }, 2), q, [], 2);
  assert.equal(near.results[0].c.n, 'sap.x.Beta');
});
