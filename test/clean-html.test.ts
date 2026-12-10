import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanHtml } from '../scripts/clean-html.mjs';
import { assertSafeVersion } from '../scripts/version-guard.mjs';

const known = new Set(['sap.m.Button']);

test('빌드 정리기: 태그 재조립 우회 입력이 안전해진다(금지 태그를 한 번만 지우던 결함)', () => {
  const out = cleanHtml('<<x>img src=x onerror=alert(1)>', known);
  assert.doesNotMatch(out, /<img/i);
  assert.doesNotMatch(out, /onerror/i);
  // 몇 겹으로 감싸도 더 이상 바뀌지 않을 때까지 정리한다
  const deep = cleanHtml('<<x><y>img src=x onerror=alert(1)>', known);
  assert.doesNotMatch(deep, /<img|onerror=/i);
  assert.equal(cleanHtml(out, known), out); // 한 번 더 돌려도 같다
});

test('빌드 정리기: 허용 태그·링크는 그대로 유지한다', () => {
  assert.equal(cleanHtml('<b>굵게</b> <code>x</code>', known), '<b>굵게</b> <code>x</code>');
  assert.equal(cleanHtml('{@link sap.m.Button 버튼}', known), '<a data-api="sap.m.Button">버튼</a>');
  assert.equal(cleanHtml('<a href="https://ui5.sap.com/x" onclick="alert(1)">l</a>', known), '<a href="https://ui5.sap.com/x" target="_blank" rel="noreferrer noopener">l</a>');
  assert.equal(cleanHtml('<script>alert(1)</script>', known), 'alert(1)');
  assert.equal(cleanHtml('', known), '');
});

test('버전 값 검사: 숫자.숫자 / 숫자.숫자.숫자 만 통과, 경로 이탈·특수문자는 오류', () => {
  assert.doesNotThrow(() => assertSafeVersion({ minor: '1.154', hosted: true, path: '1.154.3' }));
  assert.doesNotThrow(() => assertSafeVersion({ minor: '1.108', hosted: true, path: '1.108' })); // 실제 데이터에 있는 별칭 형식
  assert.doesNotThrow(() => assertSafeVersion({ minor: '1.50', hosted: false }));
  for (const minor of ['../x', '1.154/..', '1', '1.154.0', '1.a', '', 'x\y', undefined]) assert.throws(() => assertSafeVersion({ minor, hosted: false }), /minor/);
  for (const path of ['../../etc', '1.154/../x', '1.154.0/', '1', 'a.b.c', '', undefined]) assert.throws(() => assertSafeVersion({ minor: '1.154', hosted: true, path }), /path/);
});

test('CI: 정화기 시험을 빌드 결과물(preview)에도 돌리고, 설치 스크립트를 막는다', () => {
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
  assert.match(ci, /npm ci --ignore-scripts/);
  assert.match(ci, /vite preview/);
});

test('러너 응답 헤더에 sandbox allow-scripts 가 더해져 있다(_headers·vercel.json)', () => {
  const h = readFileSync('public/_headers', 'utf8');
  assert.match(h, /Content-Security-Policy: [^\n]*; sandbox allow-scripts/);
  const v = readFileSync('vercel.json', 'utf8');
  assert.match(v, /; sandbox allow-scripts"/);
});
