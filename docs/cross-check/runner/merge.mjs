// 모델별 결과(out/<model>/*.json)를 합쳐 docs/cross-check/results/ 아래 항목별 JSON 과 집계(stats.json)를 만든다.
// 판정 규칙(design.md 2-4절 + 사용자 조건): 교차 검증됨 = 맞음 2개 이상 + 인용이 공식 원문에 실제로 있음(문자열 대조) + 작성자(Claude) 아닌 모델 1개 이상 + 틀림 없음.
// 그 밖에 돌린 항목은 모두 확인 필요. 아직 안 돌렸거나 결과가 비면 AI 초안(draft).
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
const RUN = new URL('.', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
const REPO = 'C:/Users/yangm/orca/workspaces/ui5-lens/auk/';
const OUTDIR = REPO + 'docs/cross-check/results/';
const items = JSON.parse(readFileSync(RUN + 'items.json', 'utf8'));
const evidence = JSON.parse(readFileSync(RUN + 'evidence.json', 'utf8'));
const MODELS = ['claude', 'codex', 'gemini'];
const AUTHOR = new Set(['claude']);
const norm = (s) => String(s ?? '').normalize('NFKC').replace(/[\u2018\u2019\u201B]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/[`]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
const normEv = new Map();
const evNorm = (k) => { if (!normEv.has(k)) normEv.set(k, norm(evidence[k]?.text)); return normEv.get(k); };

const reviews = new Map(); // itemId -> {model: review}
const meta = {};
for (const m of MODELS) {
  const d = RUN + 'out/' + m + '/'; if (!existsSync(d)) continue;
  for (const f of readdirSync(d)) {
    const o = JSON.parse(readFileSync(d + f, 'utf8'));
    meta[m] ??= { batches: 0, ms: 0, model: new Set() };
    meta[m].batches++; meta[m].ms += o.ms; if (o.usage?.model) meta[m].model.add(o.usage.model);
    for (const r of o.results) {
      if (!r.itemId) continue;
      const q = r.quote && String(r.quote).trim();
      const found = !!(r.evidenceKey && q && q.length >= 10 && evNorm(r.evidenceKey).includes(norm(q)));
      const rec = { verdict: r.verdict, evidenceId: r.evidenceKey ?? null, url: r.evidenceKey ? evidence[r.evidenceKey]?.url ?? null : null, source: r.evidenceKey ? evidence[r.evidenceKey]?.source ?? null : null,
        quote: q || null, evidenceFound: found, fix: r.verdict === 'wrong' ? (r.fix || null) : null, ranAt: o.ranAt, model: m === 'claude' ? 'claude-sonnet (claude -p --model sonnet)' : m === 'codex' ? 'codex exec (ChatGPT 로그인 기본 모델)' : 'gemini-4-hydrogen-high' };
      (reviews.get(r.itemId) ?? reviews.set(r.itemId, {}).get(r.itemId))[m] = rec;
    }
  }
}
function decide(it) {
  if (!it.ev.length) return { status: 'needs-check', statusReason: '공식 근거 자료를 찾지 못함(데이터에 공식 링크 없음 또는 공식 도메인 아님) → 모델 판정 안 함' };
  const rv = reviews.get(it.id) || {};
  const ms = Object.keys(rv);
  if (!ms.length) return { status: 'draft', statusReason: '아직 검토 결과 없음' };
  const okM = ms.filter((m) => rv[m].verdict === 'correct' && rv[m].evidenceFound);
  const wrongM = ms.filter((m) => rv[m].verdict === 'wrong');
  if (wrongM.length) return { status: 'needs-check', statusReason: `틀림 의견: ${wrongM.join(', ')}` };
  if (okM.length >= 2 && okM.some((m) => !AUTHOR.has(m))) return { status: 'cross-checked', statusReason: `맞음+인용 확인: ${okM.join(', ')}` };
  if (ms.length < 2) return { status: 'draft', statusReason: `검토자 1개만 결과 있음(${ms.join(', ')})` };
  const badQuote = ms.filter((m) => rv[m].verdict === 'correct' && !rv[m].evidenceFound);
  if (badQuote.length) return { status: 'needs-check', statusReason: `맞음이라 했지만 인용이 원문에서 확인 안 됨: ${badQuote.join(', ')}` };
  if (ms.every((m) => rv[m].verdict === 'no_evidence')) return { status: 'needs-check', statusReason: '모든 검토자가 공식 근거 없음' };
  return { status: 'needs-check', statusReason: '검토자 판정이 엇갈림 (' + ms.map((m) => m + '=' + rv[m].verdict).join(', ') + ')' };
}

const files = new Map(); // path -> object
const rel = (cat, target) => cat === 'ko' ? `ko/${target.split('/').pop().replace(/\.json$/, '')}.review.json` : `${cat}/${target.split('/').pop().replace(/\.(json|jsonl)$/, '')}.review.json`;
const stats = {}; const wrongList = []; const matrix = {};
for (const it of items) {
  const p = rel(it.cat, it.target);
  if (!files.has(p)) {
    let officialHash = null;
    if (it.cat === 'ko') officialHash = JSON.parse(readFileSync(REPO + it.target, 'utf8')).basedOn?.officialHash ?? null;
    files.set(p, { target: it.target, officialHash, rules: 'docs/cross-check/design.md 2-4절 (교차 검증됨 = 맞음 2+ · 인용 원문 확인 · 작성자 아닌 모델 1+ · 틀림 없음)', generatedAt: new Date().toISOString(), items: {} });
  }
  const rv = reviews.get(it.id) || {};
  const d = decide(it);
  files.get(p).items[it.field] = { text: it.text, textHash: it.textHash, ...(it.cat === 'mt-sample' ? { english: evidence[it.ev[0]]?.text.replace(/^English official sentence \([^)]*\): /, ''), where: it.context } : {}), evidenceCandidates: it.ev.map((k) => evidence[k]?.url), reviews: rv, ...d };
  const s = (stats[it.cat] ??= { items: 0, 'cross-checked': 0, 'needs-check': 0, draft: 0, wrongAny: 0, wrongVerified: 0, wrongBoth: 0, noEvidenceData: 0 });
  s.items++; s[d.status]++; if (!it.ev.length) s.noEvidenceData++;
  const w = Object.entries(rv).filter(([, r]) => r.verdict === 'wrong');
  if (w.length) { s.wrongAny++; if (w.some(([, r]) => r.evidenceFound)) s.wrongVerified++; if (w.length >= 2) s.wrongBoth++;
    wrongList.push({ cat: it.cat, target: it.target, field: it.field, text: it.text, by: w.map(([m, r]) => ({ m, quote: r.quote, url: r.url, found: r.evidenceFound, fix: r.fix })), others: Object.entries(rv).filter(([, r]) => r.verdict !== 'wrong').map(([m, r]) => m + '=' + r.verdict) }); }
  if (rv.claude && rv.codex) { const k = rv.claude.verdict + '|' + rv.codex.verdict; (matrix[it.cat] ??= {})[k] = (matrix[it.cat][k] || 0) + 1; }
}
for (const [p, o] of files) { mkdirSync(OUTDIR + p.split('/').slice(0, -1).join('/'), { recursive: true }); writeFileSync(OUTDIR + p, JSON.stringify(o, null, 1) + '\n'); }
const usage = {};
for (const m of MODELS) {
  const f = RUN + 'usage-' + m + '.jsonl'; if (!existsSync(f)) continue;
  const L = readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((x) => x.batch);
  const good = L.filter((x) => x.good);
  const sum = (fn) => good.reduce((a, x) => a + (fn(x) || 0), 0);
  const byCat = {}; for (const x of good) { const c = x.batch.replace(/-\d+$/, ''); (byCat[c] ??= { batches: 0, items: 0, ms: 0 }); byCat[c].batches++; byCat[c].items += x.items; byCat[c].ms += x.ms; }
  usage[m] = { calls: L.length, ok: good.length, failed: L.length - good.length, totalMs: sum((x) => x.ms), items: sum((x) => x.items),
    inputTokens: sum((x) => (x.usage?.input_tokens || 0) + (x.usage?.cache_creation_input_tokens || 0)), cachedInput: sum((x) => x.usage?.cached_input_tokens ?? x.usage?.cache_read_input_tokens ?? x.usage?.cache_read_tokens), outputTokens: sum((x) => x.usage?.output_tokens), costUsd: sum((x) => x.usage?.cost_usd), byCat };
}
writeFileSync(RUN + 'stats.json', JSON.stringify({ stats, matrix, usage, files: files.size, wrongCount: wrongList.length }, null, 1));
writeFileSync(RUN + 'wrong-list.json', JSON.stringify(wrongList, null, 1));
console.log(JSON.stringify({ stats, files: files.size, wrong: wrongList.length }, null, 0));
