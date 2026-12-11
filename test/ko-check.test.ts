import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { mergeReview, textHash, officialUrl as mergeUrl } from '../scripts/cross-check-merge.mjs';
import { CHECK_LABEL, MODELS, checkOf, checkSummary, koSentences, officialUrl, reasonOf, tally, urlLabel } from '../src/domain/check.ts';
import type { KoDoc } from '../src/types.ts';

const ko = (over: Partial<KoDoc> = {}): KoDoc => ({
  api: 'x.Y', baseMinor: '1.154', hashes: {}, provenance: { ui5Version: '1.154.0', checkedAt: '', generator: 'AI', ai: true, review: 'draft' },
  basedOn: { officialHash: 'H' },
  overview: { summary: '요약 문장', whenToUse: [{ text: '언제 쓰나' }], compare: [], related: [] },
  members: { 'method:a': { text: '메서드 a' }, 'method:b': { text: '메서드 b' }, 'property:c': { text: '속성 c' } },
  usage: { prerequisites: [], exampleFlow: [], recommended: [] }, examples: [], ...over,
});
const U = 'https://ui5.sap.com/1.154.0/#/api/x.Y';
const rev = (verdict: string, quote: string | null = 'Q') => ({ verdict, url: verdict === 'no_evidence' ? null : U, quote: verdict === 'no_evidence' ? null : quote, evidenceFound: verdict !== 'no_evidence' });
const item = (text: string, status: string, reviews: object, extra: object = {}) => ({ text, textHash: textHash(text), evidenceCandidates: [U], reviews, status, ...extra });

test('textHash: sha1 앞 12자(실제 결과 파일과 같음)', () => {
  const r = JSON.parse(readFileSync('docs/cross-check/results/ko/sap.ui.core.mvc.Controller.review.json', 'utf8'));
  const k = JSON.parse(readFileSync('data/ko/sap.ui.core.mvc.Controller.json', 'utf8'));
  assert.equal(textHash(k.overview.summary), r.items['overview.summary'].textHash);
});

test('상태 4종 매핑: 교차 검증됨·확인 필요·AI 번역·결과 없으면 AI 초안', () => {
  const d = ko();
  const { check } = mergeReview(d, { officialHash: 'H', items: {
    'overview.summary': item('요약 문장', 'cross-checked', { claude: rev('correct'), codex: rev('correct') }),
    'overview.whenToUse[0].text': item('언제 쓰나', 'needs-check', { claude: rev('no_evidence'), codex: rev('no_evidence') }),
    'members.method:a': item('메서드 a', 'ai-translation', {}, { officialFix: { en: 'Official.', url: U, translatedBy: 'claude-sonnet', translatedAt: '2026-12-09', check: { codex: { verdict: 'same' } } }, replacedFrom: { text: '옛 문장', reviews: { claude: rev('wrong'), codex: rev('wrong') } } }),
  } });
  d.check = check!;
  assert.equal(checkOf(d, 'overview.summary').s, 'ok');
  assert.equal(checkOf(d, 'overview.whenToUse[0].text').s, 'warn');
  assert.equal(checkOf(d, 'members.method:a').s, 'tr');
  assert.equal(checkOf(d, 'members.method:b').s, 'draft');
  assert.equal(checkOf(d, 'members.method:a').tr!.old, '옛 문장');
  const s = checkSummary(d);
  assert.deepEqual(s.counts, { ok: 1, warn: 1, tr: 1, draft: 2 });
  assert.equal(s.total, 5);
  assert.deepEqual(s.judged, ['claude', 'codex']);
  assert.deepEqual(s.pending, []);
});

test('문장 해시가 다르면 이전 판정을 버리고 AI 초안(바뀜)', () => {
  const d = ko();
  const it = item('예전 요약', 'cross-checked', { claude: rev('correct'), codex: rev('correct') });
  const { check, dropped } = mergeReview(d, { officialHash: 'H', items: { 'overview.summary': it } });
  assert.deepEqual(check!['overview.summary'], { s: 'draft', d: 'changed' });
  assert.match(dropped.join(), /textHash/);
  assert.match(reasonOf(check!['overview.summary'])!, /문장이 바뀌어/);
});

test('공식 원문 해시가 다르면 결과 전체를 버림', () => {
  const { check } = mergeReview(ko(), { officialHash: 'OTHER', items: {} });
  assert.equal(check, null);
});

test('교차 검증됨 조건을 다시 본다: 작성자(Claude)만 맞음이거나 인용이 확인 안 되면 확인 필요', () => {
  const d = ko();
  const { check } = mergeReview(d, { officialHash: 'H', items: {
    'overview.summary': item('요약 문장', 'cross-checked', { claude: rev('correct'), codex: { ...rev('correct'), evidenceFound: false } }),
    'members.method:a': item('메서드 a', 'cross-checked', { claude: rev('correct') }),
  } });
  assert.equal(check!['overview.summary'].s, 'warn');
  assert.equal(check!['members.method:a'].s, 'warn');
});

test('공식 URL 정화: https SAP 공식 사이트만, 그 밖의 링크는 싣지 않음', () => {
  for (const f of [officialUrl, mergeUrl]) {
    assert.equal(f(U), U);
    assert.equal(f('http://ui5.sap.com/x'), null);
    assert.equal(f('https://evil.example/ui5.sap.com'), null);
    assert.equal(f('https://ui5.sap.com.evil.example/'), null);
    assert.equal(f('javascript:alert(1)'), null);
    assert.equal(f('https://learning.sap.com/x'), null);
  }
  const d = ko();
  const bad = { ...rev('correct'), url: 'https://evil.example/' };
  const { check } = mergeReview(d, { officialHash: 'H', items: { 'overview.summary': { ...item('요약 문장', 'needs-check', { claude: bad }), evidenceCandidates: ['https://evil.example/'] } } });
  assert.equal(check!['overview.summary'].u, undefined);
  assert.equal(urlLabel(U), 'ui5.sap.com API 참조 · x.Y (1.154.0)');
});

test('인용은 공식 원문에서 찾은 것(evidenceFound)만 싣고, 알 수 없는 모델은 버림', () => {
  const d = ko();
  const { check } = mergeReview(d, { officialHash: 'H', items: { 'overview.summary': item('요약 문장', 'needs-check', { claude: { ...rev('correct'), evidenceFound: false }, someone: rev('correct') }) } });
  assert.deepEqual(check!['overview.summary'].r, [{ m: 'claude', v: 'correct' }]);
});

test('판정 문구: 판정한 모델 수만 세고, 이유를 판정에서 계산', () => {
  assert.equal(tally([{ m: 'claude', v: 'correct' }, { m: 'codex', v: 'no_evidence' }]), 'Claude·Codex 2개 중 1개 맞음 · 1개 공식 근거 없음');
  assert.equal(reasonOf({ s: 'warn', r: [{ m: 'claude', v: 'correct' }, { m: 'codex', v: 'no_evidence' }] }), '판정이 엇갈림');
  assert.equal(reasonOf({ s: 'warn', r: [{ m: 'claude', v: 'wrong' }, { m: 'codex', v: 'correct' }] }), '틀림 의견이 있음(Claude)');
  assert.match(reasonOf({ s: 'warn', r: [{ m: 'claude', v: 'no_evidence' }, { m: 'codex', v: 'no_evidence' }] })!, /2개 모델 모두 .*틀렸다는 뜻은 아님/);
});

test('실제 Controller: 교차 검증됨 4 · 확인 필요 0 · AI 번역 4 · AI 초안 0', () => {
  const k = JSON.parse(readFileSync('data/ko/sap.ui.core.mvc.Controller.json', 'utf8')) as KoDoc;
  k.check = mergeReview(k, JSON.parse(readFileSync('docs/cross-check/results/ko/sap.ui.core.mvc.Controller.review.json', 'utf8'))).check!;
  assert.deepEqual(checkSummary(k).counts, { ok: 4, warn: 0, tr: 4, draft: 0 });
});

test('실제 결과 전체: 버려지는 문장 없이 모두 반영, 문장 수는 결과 요약(696)과 같음', () => {
  let n = 0, dropped = 0;
  const counts = { ok: 0, warn: 0, tr: 0, draft: 0 };
  for (const f of readdirSync('data/ko')) {
    const k = JSON.parse(readFileSync(`data/ko/${f}`, 'utf8')) as KoDoc;
    const rf = `docs/cross-check/results/ko/${f.replace(/\.json$/, '.review.json')}`;
    let r; try { r = JSON.parse(readFileSync(rf, 'utf8')); } catch { continue; }
    const m = mergeReview(k, r);
    dropped += m.dropped.length;
    k.check = m.check!;
    n += Object.keys(m.check!).length;
    for (const { id } of koSentences(k)) if (id in m.check!) counts[checkOf(k, id).s]++;
  }
  assert.equal(dropped, 0);
  assert.equal(n, 696);
  assert.deepEqual(counts, { ok: 619, warn: 10, tr: 67, draft: 0 });
});

test('화면 문구에 판정 모델 수 부풀리기·사람 검토 주장이 없음', () => {
  const src = ['src/detail/Check.tsx', 'src/domain/check.ts'].map((f) => readFileSync(f, 'utf8')).join('\n') + Object.values(CHECK_LABEL).join(' ');
  for (const bad of [/3\s*모델/, /3개 모델/, /세 모델/, /사람이 검토함/, /사람 검토 완료/, /사람이 확인함/]) assert.doesNotMatch(src, bad);
});

test('판정 모델은 Claude·Codex 둘뿐이고 Gemini 는 화면 문구에 없음, 한 모델만 본 문장은 AI 검증 완료가 아님', () => {
  assert.deepEqual([...MODELS], ['claude', 'codex']);
  assert.equal(CHECK_LABEL.ok, '✓ AI 검증 완료');
  const { check } = mergeReview(ko(), { officialHash: 'H', items: {
    'overview.summary': item('요약 문장', 'cross-checked', { claude: rev('correct'), gemini: rev('correct') }),
  } });
  assert.notEqual(check!['overview.summary'].s, 'ok');
  const src = ['src/detail/Check.tsx', 'src/domain/check.ts', 'src/shell/Landing.tsx', 'src/detail/Usage.tsx', 'src/detail/Examples.tsx'].map((f) => readFileSync(f, 'utf8')).join('\n');
  for (const bad of [/gemini/i, /ERP Lens가 씀/, /공식 아님/, /사람이 검토하지/, /사람이 검토했는지/]) assert.doesNotMatch(src, bad);
});
