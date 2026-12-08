import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { conceptErrors } from '../scripts/check-ui5-concepts.mjs';
import { DEFAULT_ROUTE, parse, productOf, serialize, switchProduct } from '../src/controller/routeState.ts';
import { backlinks, linkIds, localGraph, matchConcept, outgoing, plainText, segments } from '../src/domain/concepts.ts';
import type { ConceptDoc } from '../src/types.ts';

const doc = JSON.parse(readFileSync('data/ui5/concepts.json', 'utf8')) as ConceptDoc;
const get = (id: string) => doc.entries.find((e) => e.id === id)!;

test('설명 속 [[id|글자]] 를 글과 링크로 나눈다', () => {
  assert.deepEqual(segments('앞 [[a|가]] 뒤'), ['앞 ', { id: 'a', label: '가' }, ' 뒤']);
  assert.equal(plainText('앞 [[a|가]] 뒤'), '앞 가 뒤');
  assert.deepEqual(linkIds('[[a|가]] [[a|나]] [[b|다]]'), ['a', 'b']);
});

test('개념 자료: 12항목, 점검 통과, AI 초안 표시, 가는 링크와 백링크의 수가 같다', () => {
  assert.equal(doc.entries.length, 12);
  assert.deepEqual(conceptErrors(doc), []);
  assert.equal(doc.provenance.review, 'draft');
  assert.equal(doc.provenance.executed, false);
  const out = doc.entries.reduce((n, e) => n + outgoing(doc, e).length, 0);
  const back = doc.entries.reduce((n, e) => n + backlinks(doc, e.id).length, 0);
  assert.equal(out, 16);
  assert.equal(back, 16);
  assert.ok(get('binding').code.some((c) => c.text.includes('binding="{/user}"')), '요소 바인딩 예제');
});

test('백링크는 그 개념을 가리키는 설명의 한 문장을 함께 준다', () => {
  assert.deepEqual(backlinks(doc, 'mvc'), []);
  const f = backlinks(doc, 'formatter');
  assert.deepEqual(f.map((b) => b.entry.id), ['define', 'binding']);
  const sentence = f[1].sentence.map((s) => (typeof s === 'string' ? s : s.label)).join('');
  assert.equal(sentence, '보이기 전에 값을 바꿔야 하면 formatter를 붙입니다.');
});

test('점검기는 어긋난 링크, 순환, 넣으면 안 되는 낱말, 없는 API 를 잡는다', () => {
  const bad = structuredClone(doc);
  bad.entries[0].next.pop();
  assert.ok(conceptErrors(bad).some((x) => x.includes('다름')));
  const cyc = structuredClone(doc);
  const err = cyc.entries.find((e) => e.id === 'errors')!;
  err.text += ' [[mvc|MVC]]'; err.next.push({ id: 'mvc', label: '처음으로' });
  assert.ok(conceptErrors(cyc).some((x) => x.includes('순환')));
  const word = structuredClone(doc);
  word.entries[0].summary += ' 시험';
  assert.ok(conceptErrors(word).some((x) => x.includes('넣으면 안 되는')));
  const official = { names: new Set<string>(), topics: new Set<string>(), docBase: doc.docBase };
  assert.ok(conceptErrors(doc, official).some((x) => x.includes('공식 자료에 없는 API')));
});

test('개념 검색은 이름·설명·API 를 함께 본다', () => {
  assert.ok(matchConcept(get('fragment'), '팝업'));
  assert.ok(matchConcept(get('filter'), 'sorter'));
  assert.ok(!matchConcept(get('formatter'), '팝업'));
});

test('작은 그림: 선은 모두 곧은 가로선이고 이웃 상자끼리 겹치지 않는다', () => {
  for (const w of [300, 358, 520, 640, 900]) {
    for (const e of doc.entries) {
      const g = localGraph(e.id, backlinks(doc, e.id).map((b) => b.entry.id), outgoing(doc, e).map((o) => o.entry.id), w);
      assert.ok(g.w >= 300 && g.w <= 640);
      for (const x of g.edges) assert.match(x.d, /^M\d+,\d+ H\d+$/);
      for (const a of g.nodes) {
        assert.ok(a.x >= 0 && a.x + a.w <= g.w && a.y >= 0 && a.y + a.h <= g.h, `${e.id}@${w} ${a.id}`);
        for (const b of g.nodes) if (a !== b) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
      }
    }
  }
});

test('주소: m=concept 와 cp 는 오가고, API 를 열어도 개념이 남는다', () => {
  const r = parse('#?v=1.154&m=concept&cp=binding&api=sap.m.List');
  assert.equal(r.m, 'concept');
  assert.equal(r.cp, 'binding');
  assert.equal(r.api, 'sap.m.List');
  assert.deepEqual(parse(serialize(r)), r);
  assert.equal(productOf('concept'), 'ui5');
});

test('주소: 모양이 아닌 cp 는 버리고, 다른 방식에서는 쓰지 않으며, 상위 탭을 바꾸면 비운다', () => {
  assert.equal(parse('#?m=concept&cp=..%2Fx').cp, '');
  assert.equal(parse('#?m=concept&cp=<script>').cp, '');
  assert.ok(!serialize({ ...DEFAULT_ROUTE, cp: 'binding' }).includes('cp='));
  assert.equal(switchProduct('abap', 'concept').cp, '');
  assert.equal(switchProduct('ui5', 'concept').m, 'concept');
});
