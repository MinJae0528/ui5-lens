// 공식 근거 재확인 공용 코드. 작업 폴더(캐시)는 RECHECK_RUN, 이전 1단계 결과 폴더는 CROSS_CHECK_RUN.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { homedir } from 'node:os';

const CACHE_ROOT = join(process.env.LOCALAPPDATA ?? join(homedir(), '.cache'), 'ui5-lens-cache');
export const RUN1 = process.env.CROSS_CHECK_RUN ?? join(CACHE_ROOT, 'cross-check-run');
export const RUN = process.env.RECHECK_RUN ?? join(CACHE_ROOT, 'recheck-run');
export const UI5_CACHE = join(CACHE_ROOT, '1.154');
export const VER = '1.154.0';
export const RESULTS = 'docs/cross-check/results/';
mkdirSync(RUN, { recursive: true });
export const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
export const sha = (s, n = 12) => createHash('sha1').update(s).digest('hex').slice(0, n);
export const OFFICIAL = /^https:\/\/(ui5\.sap\.com|sapui5\.hana\.ondemand\.com|help\.sap\.com)\//;
export const norm = (s) => String(s ?? '').normalize('NFKC').replace(/[‘’‛]/g, "'").replace(/[“”]/g, '"').replace(/[​-‍﻿]/g, '').replace(/[`]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
export const plain = (h) => String(h ?? '').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
  .replace(/\{@link\s+([^\s}]+)(?:\s+([^}]*))?\}/g, (m, a, b) => b || a).replace(/\s+/g, ' ').trim();
export const pageFile = (u) => join(RUN, 'pages', sha(u, 16) + '.json');

/** 1단계에서 이미 받은 공식 페이지(RUN1/pages)와 이번에 받은 페이지(RUN/pages)를 합쳐 읽는다 */
export function readPage(u) {
  for (const f of [pageFile(u), join(RUN1, 'pages', sha(u, 16) + '.json')]) {
    if (existsSync(f)) { const p = readJson(f); if (p.ok && p.text) return p; }
  }
  return null;
}

// ---------- 리뷰 파일 ----------
export function loadReviews() {
  const out = [];
  for (const d of readdirSync(RESULTS, { withFileTypes: true }).filter((x) => x.isDirectory()))
    for (const f of readdirSync(RESULTS + d.name).filter((x) => x.endsWith('.review.json')))
      out.push({ cat: d.name, path: `${RESULTS}${d.name}/${f}`, rf: readJson(`${RESULTS}${d.name}/${f}`) });
  return out;
}
let _ev1;
export const evidence1 = () => (_ev1 ??= readJson(join(RUN1, 'evidence.json')));
export function verifiedQuote(r) {
  const ev = evidence1();
  return !!(r.evidenceId && ev[r.evidenceId] && r.quote && r.quote.length >= 10 && norm(ev[r.evidenceId].text).includes(norm(r.quote)) && OFFICIAL.test(ev[r.evidenceId].url));
}
/** 확인 필요 + 어떤 모델도 공식 원문에서 확인되는 인용을 못 댄 문장 = 재확인 대상 */
export function isNoEvidence(it) {
  if (it.status !== 'needs-check') return false;
  return !Object.values(it.reviews || {}).some((r) => verifiedQuote(r)) && !Object.values(it.reviews || {}).some((r) => r.verdict === 'wrong');
}
