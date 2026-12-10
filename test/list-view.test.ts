import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { examplesMark, listSummary } from '../src/domain/listView.ts';

test('목록 설명 순서: 직접 쓴 한국어 > 자동 번역 > 영어 원문', () => {
  assert.deepEqual(listSummary({ kz: '한국어 요약', tk: '번역', t: 'English' }), { text: '한국어 요약', source: 'kz' });
  assert.deepEqual(listSummary({ kz: null, tk: '번역', t: 'English' }), { text: '번역', source: 'tk' });
  assert.deepEqual(listSummary({ t: 'English' }), { text: 'English', source: 'en' });
});

test('예제 탭 표시: 자료를 불러오지 못했으면 표시 없음, 자료가 없으면 없음, 예제가 있으면 있음, 비었으면 없음', () => {
  assert.equal(examplesMark(null, true), null);
  assert.equal(examplesMark(null), '없음');
  assert.equal(examplesMark({ examples: [] }), '없음');
  assert.equal(examplesMark({}), '없음');
  assert.equal(examplesMark({ examples: [1] }), '있음');
});

test('옛 배지 문구가 목록·카드 배지에 남지 않고, 호버 안내가 있다', () => {
  const ui = readFileSync('src/ui.tsx', 'utf8');
  assert.ok(ui.includes("'한국어 · AI 작성'"));
  assert.ok(!ui.includes('한국어 · AI 초안 · 사람이 검토하지 않음'));
  assert.ok(ui.includes('문장별 교차 검증 결과와 사람 검토 여부는 상세 화면에서 확인할 수 있습니다.'));
});

test('상세 머리 외부 링크 이름은 공식 예제 보기(영어)이고 화살표가 없다', () => {
  const d = readFileSync('src/detail/Detail.tsx', 'utf8');
  assert.ok(d.includes('>공식 예제 보기(영어)</a>'));
  assert.ok(!/공식 예제 보기\(영어\)[^<]*[↗→]/.test(d));
});
