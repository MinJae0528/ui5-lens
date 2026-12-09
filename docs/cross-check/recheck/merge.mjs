// 재확인 판정(out/codex/*.json)을 합쳐 docs/cross-check/results/recheck.json 으로 저장한다. 다시 돌려도 같은 결과.
// found = Codex 가 correct/wrong 로 답했고, 그 인용이 재확인 근거 원문에 문자열로 있으며(1단계와 같은 정규화), 근거 주소가 공식 도메인.
// 그 밖(no_evidence, 인용 불확인)은 none = 재확인 후에도 공식 근거 없음.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { RUN, RESULTS, readJson, norm, OFFICIAL } from './common.mjs';
const items = new Map(readJson(join(RUN, 'items.json')).map((i) => [i.id, i]));
const evidence = readJson(join(RUN, 'evidence.json'));
const dir = join(RUN, 'out', 'codex');
const got = new Map(); let ranAt = null;
for (const f of existsSync(dir) ? readdirSync(dir) : []) {
  const o = readJson(join(dir, f)); ranAt = !ranAt || o.ranAt > ranAt ? o.ranAt : ranAt;
  for (const r of o.results) if (r.itemId) got.set(r.itemId, { ...r, ranAt: o.ranAt });
}
const out = {}; const c = { found: 0, none: 0, notRun: 0 };
for (const [id, it] of [...items].sort((a, b) => a[0].localeCompare(b[0]))) {
  const r = got.get(id);
  if (!r) { const none = !it.ev.length; c[none ? 'none' : 'notRun']++; out[id] = { cat: it.cat, target: it.target, field: it.field, text: it.text, result: none ? 'none' : 'not-run', evidenceCount: it.ev.length, note: none ? '받을 수 있는 공식 페이지가 없어 판정하지 못함' : undefined }; continue; }
  const q = r.quote && String(r.quote).trim();
  const ev = r.evidenceKey && evidence[r.evidenceKey];
  const quoteFound = !!(ev && q && q.length >= 10 && norm(ev.text).includes(norm(q)));
  const found = r.verdict !== 'no_evidence' && quoteFound && OFFICIAL.test(ev.url);
  c[found ? 'found' : 'none']++;
  out[id] = { cat: it.cat, target: it.target, field: it.field, text: it.text, evidenceCount: it.ev.length, result: found ? 'found' : 'none', verdict: r.verdict, evidenceId: r.evidenceKey ?? null, url: ev?.url ?? null, quote: q || null, quoteFound, fix: r.verdict === 'wrong' ? r.fix : null, ranAt: r.ranAt, model: 'codex exec (ChatGPT 로그인 기본 모델)' };
}
writeFileSync(RESULTS + 'recheck.json', JSON.stringify({ rule: '확인 필요 중 모든 검토자가 공식 근거를 못 댄 문장을, 근거 묶음을 넓혀(클래스 전체 설명·개념 문서·ABAP 관련 페이지) Codex 로 다시 판정. found=인용이 근거 원문에 있음, none=재확인 후에도 근거 없음', ranAt, counts: c, items: out }, null, 1) + '\n');
console.log(c);

// 재확인에서 근거를 찾은 문장은 리뷰 파일에 reviews["codex-recheck"] 로 덧붙인다(상태는 그대로 확인 필요).
// scripts/apply-official-fixes.mjs 가 이 인용(근거는 재확인 작업 폴더의 evidence.json)을 보고 번역 교체 후보로 삼는다.
import { loadReviews } from './common.mjs';
import { createHash } from 'node:crypto';
let attached = 0;
// 문장을 뺀 뒤 번호가 당겨졌을 수 있으니, 필드 주소가 달라도 같은 문장이면 같은 판정으로 본다
const byText = new Map(Object.values(out).filter((x) => x.text).map((x) => [`${x.cat}|${x.target}|${x.text}`, x]));
for (const { cat, path, rf } of loadReviews()) {
  let changed = false;
  for (const [field, it] of Object.entries(rf.items)) {
    const r = byText.get(`${cat}|${rf.target}|${it.text}`);
    if (!r) continue;
    if (r.result === 'found') {
      const rec = { verdict: r.verdict, evidenceId: r.evidenceId, url: r.url, source: r.url, quote: r.quote, evidenceFound: true, fix: r.fix, ranAt: r.ranAt, model: r.model, note: '근거 묶음을 넓혀 다시 판정(docs/cross-check/recheck)' };
      if (JSON.stringify(it.reviews['codex-recheck']) !== JSON.stringify(rec)) { it.reviews['codex-recheck'] = rec; changed = true; attached++; }
    } else if (it.reviews['codex-recheck']) { delete it.reviews['codex-recheck']; changed = true; }
  }
  if (changed) { const ind = readFileSync(path, 'utf8').match(/^[{[]\r?\n( +)/)?.[1].length ?? 1; writeFileSync(path, JSON.stringify(rf, null, ind) + '\n'); }
}
console.log('리뷰 파일에 덧붙임', attached);
