import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const aliases = JSON.parse(readFileSync('data/aliases.json', 'utf8')).aliases as { term: string; apis: string[] }[];

test('별칭 사전: 낱말은 겹치지 않고, 연결한 API 이름은 형식이 맞다', () => {
  const terms = aliases.map((a) => a.term.trim().toLowerCase());
  assert.equal(new Set(terms).size, terms.length);
  for (const a of aliases) {
    assert.ok(a.term.trim() && a.apis.length > 0, a.term);
    for (const api of a.apis) assert.match(api, /^sap(\.[A-Za-z0-9_]+)+$/, api);
  }
});

test('별칭 사전: 한국어 음역(체크박스·스위치 …)은 같은 이름의 영어 클래스만 가리킨다', () => {
  const want: Record<string, string> = { 체크박스: 'CheckBox', 스위치: 'Switch', 이미지: 'Image', 링크: 'Link', 레이블: 'Label', 패널: 'Panel', 페이지: 'Page', 셀렉트: 'Select', 캘린더: 'Calendar', 라우터: 'Router' };
  for (const [term, base] of Object.entries(want)) {
    const a = aliases.find((x) => x.term === term);
    assert.ok(a, term);
    for (const api of a.apis) assert.equal(api.split('.').pop(), base, term + ' → ' + api);
  }
});

test('첫 화면 문서: 언어·설명·아이콘(404 방지)이 있고, 본문은 main 영역이다', () => {
  const html = readFileSync('index.html', 'utf8');
  assert.match(html, /<html lang="ko">/);
  assert.match(html, /<meta name="description" content="[^"]{20,}"/);
  assert.match(html, /<link rel="icon" href="data:,"/); // data: 는 CSP img-src 에 허용돼 있다
  assert.match(readFileSync('src/App.tsx', 'utf8'), /<main className="work">/);
});
