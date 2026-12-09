// 교차 검증 결과(docs/cross-check/results/ko/<api>.review.json)를 화면용으로 줄여 한국어 설명에 붙인다.
// 안전 규칙
//  - 공식 원문 해시(officialHash)가 한국어 문서와 다르면 결과 전체를 버린다 → 화면은 모두 "AI 초안".
//  - 문장 해시(textHash)가 지금 문장과 다르면 그 문장의 결과를 버린다 → "AI 초안(판정 뒤 문장이 바뀜)".
//  - "교차 검증됨"은 결과 파일의 status 만 믿지 않고 조건을 다시 본다(맞음+인용 확인 2개 이상, 작성자 Claude 가 아닌 모델의 맞음, 틀림 없음).
//  - 링크는 https 의 SAP 공식 사이트 주소만 남긴다. 그 밖의 주소는 버린다(링크로 내보내지 않음).
import { createHash } from 'node:crypto';
import { MODELS, officialUrl } from '../src/domain/check.ts';

export const REVIEW_DIR = 'docs/cross-check/results/ko';
export { MODELS, officialUrl };
const AUTHOR = 'claude';
const VERDICTS = new Set(['correct', 'wrong', 'no_evidence']);
const MAX = 600;

/** 결과 작업자와 맞춘 해시: sha1(문장 그대로, utf8) hex 앞 12자 */
export const textHash = (s) => createHash('sha1').update(s, 'utf8').digest('hex').slice(0, 12);

const str = (s) => (typeof s === 'string' && s.trim() ? s.slice(0, MAX) : undefined);

/** 필드 경로 → 지금 한국어 문장 */
export function textAt(ko, field) {
  if (field === 'overview.summary') return ko.overview?.summary;
  let m = /^overview\.(whenToUse|compare)\[(\d+)\]\.text$/.exec(field);
  if (m) return ko.overview?.[m[1]]?.[Number(m[2])]?.text;
  m = /^members\.([a-z]+:[^.]+)$/.exec(field);
  if (m) return ko.members?.[m[1]]?.text;
  return undefined;
}

function verdicts(reviews) {
  const out = [];
  for (const m of MODELS) {
    const x = reviews?.[m];
    if (!x || !VERDICTS.has(x.verdict)) continue;
    const v = { m, v: x.verdict };
    // 인용은 프로그램이 공식 원문에서 찾은 것(evidenceFound)만 싣는다.
    const q = x.evidenceFound === true ? str(x.quote) : undefined;
    if (q) v.q = q;
    out.push(v);
  }
  return out;
}

function firstUrl(...lists) {
  for (const list of lists) for (const x of list) { const u = officialUrl(x); if (u) return u; }
  return undefined;
}

export function crossChecked(r) {
  const ok = r.filter((x) => x.v === 'correct' && x.q);
  return ok.length >= 2 && ok.some((x) => x.m !== AUTHOR) && !r.some((x) => x.v === 'wrong');
}

/**
 * @returns {{ check: Record<string, object> | null, dropped: string[] }}
 *   check[field] = { s: 'ok'|'warn'|'tr'|'draft', r?: 판정[], u?: 공식 URL, tr?: 번역 정보, d?: 'changed' }
 */
export function mergeReview(ko, file) {
  const dropped = [];
  if (!file || typeof file !== 'object' || !file.items || typeof file.items !== 'object') return { check: null, dropped: ['결과 파일 형식이 아님'] };
  if (file.officialHash !== ko.basedOn?.officialHash) return { check: null, dropped: [`officialHash 다름(${file.officialHash} ≠ ${ko.basedOn?.officialHash}) → 전체 AI 초안`] };
  const check = {};
  for (const [field, it] of Object.entries(file.items)) {
    const text = textAt(ko, field);
    if (typeof text !== 'string') { dropped.push(`${field}: 지금 한국어에 없는 필드`); continue; }
    if (it?.textHash !== textHash(text)) { check[field] = { s: 'draft', d: 'changed' }; dropped.push(`${field}: 문장이 바뀜(textHash 다름) → AI 초안`); continue; }
    const r = verdicts(it.reviews);
    const reviewUrls = MODELS.map((m) => it.reviews?.[m]?.url);
    if (it.status === 'ai-translation') {
      const f = it.officialFix;
      const en = str(f?.en);
      if (!en) { check[field] = { s: 'draft', d: 'changed' }; dropped.push(`${field}: ai-translation 인데 공식 원문 없음 → AI 초안`); continue; }
      const chk = MODELS.filter((m) => typeof f.check?.[m]?.verdict === 'string').map((m) => ({ m, v: f.check[m].verdict === 'same' ? 'same' : 'diff' }));
      const tr = { en, at: str(f.translatedAt) ?? '', by: /claude/i.test(f.translatedBy ?? '') ? 'claude' : /codex/i.test(f.translatedBy ?? '') ? 'codex' : 'unknown', chk };
      const old = str(it.replacedFrom?.text);
      if (old) { tr.old = old; tr.oldR = verdicts(it.replacedFrom.reviews); }
      const out = { s: 'tr', tr };
      const u = firstUrl([f.url], evUrls(it.evidenceCandidates), reviewUrls);
      if (u) out.u = u;
      check[field] = out;
      continue;
    }
    let s;
    if (it.status === 'cross-checked') {
      if (crossChecked(r)) s = 'ok';
      else { s = 'warn'; dropped.push(`${field}: cross-checked 조건 불충분 → 확인 필요`); }
    } else if (it.status === 'needs-check') s = 'warn';
    else { check[field] = { s: 'draft' }; continue; }
    const out = { s, r };
    // 근거 링크: 맞음 판정의 URL → 다른 판정의 URL → 후보 URL 순
    const u = firstUrl(MODELS.filter((m) => it.reviews?.[m]?.verdict === 'correct').map((m) => it.reviews[m].url), reviewUrls, evUrls(it.evidenceCandidates));
    if (u) out.u = u;
    check[field] = out;
  }
  return { check, dropped };
}

const evUrls = (a) => (Array.isArray(a) ? a : []);
