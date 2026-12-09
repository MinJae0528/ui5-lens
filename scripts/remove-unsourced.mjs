// 재확인 후에도 공식 근거가 없는 문장을 화면 데이터에서 뺀다. 뺀 문장은 docs/cross-check/removed.json 에 남긴다(복구 가능).
// 다시 돌려도 같은 결과다(이미 뺀 문장은 데이터에 없으므로 건너뜀).
//
// 사용: node scripts/remove-unsourced.mjs [--dry]
//
// 뺄 수 있는 문장 = 재확인 결과(results/recheck.json)가 none + 리뷰 상태가 확인 필요 + 데이터 문장이 리뷰한 문장과 같음
//   + 문장 하나가 독립된 항목인 필드 (ko 의 언제 쓰나 목록·멤버 설명, ABAP·개념의 notes[], tcode 의 does[]).
// 안 빼고 목록으로만 보고: 앱이 필수로 쓰는 필드(summary, whenToUse 문자열, text, diff, why), 코드·표 필드(syntax, code, routes, rows).
// 복구: removed.json 의 항목마다 restore 위치(파일·경로·번호)와 원래 값이 있다.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';

const DRY = process.argv.includes('--dry');
const RESULTS = 'docs/cross-check/results/';
const REMOVED = 'docs/cross-check/removed.json';
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const indentOf = (p) => readFileSync(p, 'utf8').match(/^[{[]\r?\n( +)/)?.[1].length ?? 2;
const writeJson = (p, o) => writeFileSync(p, JSON.stringify(o, null, indentOf(p)) + (/\n$/.test(readFileSync(p, 'utf8')) ? '\n' : ''));
const today = new Date().toLocaleDateString('sv-SE');

const recheck = readJson(RESULTS + 'recheck.json');
const removed = existsSync(REMOVED) ? readJson(REMOVED) : { note: '', items: [] };
const loaded = new Map(); const load = (p) => loaded.get(p) ?? loaded.set(p, readJson(p)).get(p);

/** 필드 주소 → 제거 방법. 지원하지 않으면 { keep: 이유 } */
function plan(cat, field) {
  if (cat === 'ko') {
    let m = field.match(/^overview\.whenToUse\[(\d+)\]\.text$/); if (m) return { kind: 'array', arrPath: ['overview', 'whenToUse'], idx: Number(m[1]), reviewPrefix: 'overview.whenToUse', suffix: '.text' };
    m = field.match(/^members\.(.+)$/); if (m) return { kind: 'member', key: m[1] };
    return { keep: '이 화면 칸(개요 한 줄 설명 등)은 앱이 반드시 쓰는 필드라 뺄 수 없음' };
  }
  const i = field.indexOf('.'); const id = field.slice(0, i); const rest = field.slice(i + 1);
  if (cat === 'abap-basics' || cat === 'concepts') { const m = rest.match(/^notes\[(\d+)\]$/); if (m) return { kind: 'entry-array', id, arr: 'notes', idx: Number(m[1]) }; }
  if (cat === 'abap-tcodes') { const m = rest.match(/^(does|notes)\[(\d+)\]$/); if (m) return { kind: 'entry-array', id, arr: m[1], idx: Number(m[2]) }; }
  if (/^(summary|whenToUse|text|diff)$/.test(rest) || /\.why$/.test(field)) return { keep: '앱이 반드시 쓰는 필드(한 줄 설명·언제 쓰나·본문·차이)라 뺄 수 없음' };
  return { keep: '코드 예시·표·여러 칸이 합쳐진 필드라 문장 단위로 뺄 수 없음' };
}

const todo = []; const kept = [];
for (const d of readdirSync(RESULTS, { withFileTypes: true }).filter((x) => x.isDirectory()))
  for (const f of readdirSync(RESULTS + d.name).filter((x) => x.endsWith('.review.json'))) {
    const path = `${RESULTS}${d.name}/${f}`; const rf = load(path);
    for (const [field, it] of Object.entries(rf.items)) {
      const r = recheck.items[`${d.name}|${rf.target}|${field}`];
      if (!r || r.result !== 'none' || r.text !== it.text || it.status !== 'needs-check') continue;
      const p = plan(d.name, field);
      const base = { cat: d.name, target: rf.target, field, text: it.text, reviewPath: path };
      if (p.keep) { kept.push({ ...base, reason: p.keep }); continue; }
      const data = load(rf.target);
      let cur;
      if (p.kind === 'array') cur = p.arrPath.reduce((h, k) => h?.[k], data)?.[p.idx]?.text;
      else if (p.kind === 'member') cur = data.members?.[p.key]?.text;
      else cur = data.entries?.find((e) => e.id === p.id)?.[p.arr]?.[p.idx];
      if (cur !== it.text) { kept.push({ ...base, reason: '데이터 문장이 리뷰한 문장과 다름(이미 바뀜)' }); continue; }
      todo.push({ ...base, p, it, rf, r });
    }
  }

// 점검 규칙이 비우지 못하게 하는 목록(개념의 notes: scripts/check-ui5-concepts.mjs, tcode 의 does: test/tcode.test.ts)은
// 한 항목의 것을 전부 빼야 하면 번호가 가장 앞선 하나는 남긴다
const MIN_ONE = (t) => (t.cat === 'concepts' && t.p.arr === 'notes') || (t.cat === 'abap-tcodes' && t.p.arr === 'does');
for (const t of [...todo]) {
  if (!MIN_ONE(t)) continue;
  const e = load(t.target).entries.find((x) => x.id === t.p.id);
  const same = todo.filter((u) => u.cat === t.cat && u.p.id === t.p.id && u.p.arr === t.p.arr);
  if (same.length >= e[t.p.arr].length && t === same.sort((x, y) => x.p.idx - y.p.idx)[0]) {
    todo.splice(todo.indexOf(t), 1);
    kept.push({ cat: t.cat, target: t.target, field: t.field, text: t.text, reason: '점검 규칙상 비울 수 없는 목록이라 마지막 하나는 남김' });
  }
}
const dirty = new Set(); const arrays = new Map(); // 배열별 제거 번호 모으기
for (const t of todo) {
  const data = load(t.target); const when = new Date().toISOString();
  const rec = { cat: t.cat, target: t.target, field: t.field, text: t.text, removedOn: today, reason: '재확인(공식 문서만) 후에도 공식 근거를 못 찾음. 1단계 판정이 확인 필요였고 어떤 검토자도 공식 원문 인용을 대지 못했으며, 근거 묶음을 넓힌 재확인에서도 같은 결과', recheck: { model: t.r.model, ranAt: t.r.ranAt, verdict: t.r.verdict, evidenceCount: t.r.evidenceCount }, reviews: t.it.reviews, statusReason: t.it.statusReason };
  if (t.p.kind === 'member') {
    rec.restore = { file: t.target, path: `members["${t.p.key}"]`, value: data.members[t.p.key] };
    delete data.members[t.p.key]; dirty.add(t.target);
  } else {
    const arrKey = t.p.kind === 'array' ? t.target + '|' + t.p.arrPath.join('.') : t.target + '|' + t.p.id + '.' + t.p.arr;
    const arr = t.p.kind === 'array' ? t.p.arrPath.reduce((h, k) => h[k], data) : data.entries.find((e) => e.id === t.p.id)[t.p.arr];
    rec.restore = { file: t.target, path: t.p.kind === 'array' ? t.p.arrPath.join('.') + `[${t.p.idx}]` : `entries[id=${t.p.id}].${t.p.arr}[${t.p.idx}]`, value: arr[t.p.idx] };
    const g = arrays.get(arrKey) ?? { arr, owner: t.p.kind === 'array' ? null : data.entries.find((e) => e.id === t.p.id), name: t.p.arr, items: [], target: t.target, reviewPrefix: t.p.kind === 'array' ? t.p.reviewPrefix : `${t.p.id}.${t.p.arr}`, suffix: t.p.suffix ?? '', rfs: new Set() };
    g.items.push(t); arrays.set(arrKey, g);
  }
  removed.items.push(rec);
}
// 배열은 뒤 번호부터 지우고, 리뷰 파일의 번호(필드 주소)와 근거 필드(<배열>Official)의 번호를 당긴다
for (const g of arrays.values()) {
  const gone = g.items.map((t) => t.p.idx).sort((a, b) => a - b);
  for (const idx of [...gone].reverse()) g.arr.splice(idx, 1);
  const shift = (j) => j - gone.filter((x) => x < j).length;
  if (g.owner?.[g.name + 'Official']) {
    const o = g.owner[g.name + 'Official']; const n = {};
    for (const [k, v] of Object.entries(o)) { const j = Number(k); if (!gone.includes(j)) n[shift(j)] = v; }
    g.owner[g.name + 'Official'] = n;
  }
  dirty.add(g.target);
}
// 리뷰 파일 갱신: 뺀 문장 항목 삭제 + 같은 배열의 나머지 번호 당기기
const goneByReview = new Map();
for (const t of todo) { (goneByReview.get(t.reviewPath) ?? goneByReview.set(t.reviewPath, []).get(t.reviewPath)).push(t); }
for (const [path, list] of goneByReview) {
  const rf = load(path);
  for (const t of list) delete rf.items[t.field];
  for (const g of arrays.values()) {
    if (!g.items.some((t) => t.reviewPath === path)) continue;
    const gone = g.items.map((t) => t.p.idx);
    const re = new RegExp('^' + g.reviewPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\[(\\d+)\\]');
    const next = {};
    for (const [k, v] of Object.entries(rf.items)) { const m = k.match(re); next[m ? k.replace(re, `${g.reviewPrefix}[${Number(m[1]) - gone.filter((x) => x < Number(m[1])).length}]`) : k] = v; }
    rf.items = next;
  }
  dirty.add(path);
}

removed.note = '재확인(공식 문서만) 후에도 공식 근거가 없어 화면 데이터에서 뺀 문장. restore.file/path/value 로 되돌릴 수 있다. scripts/remove-unsourced.mjs';
const stat = {};
for (const t of todo) stat[t.cat] = (stat[t.cat] ?? 0) + 1;
const keptStat = {}; for (const k of kept) keptStat[`${k.cat}: ${k.reason}`] = (keptStat[`${k.cat}: ${k.reason}`] ?? 0) + 1;
if (!DRY) {
  for (const p of dirty) writeJson(p, load(p));
  writeFileSync(REMOVED, JSON.stringify(removed, null, 1) + '\n');
  writeFileSync('docs/cross-check/removal-kept.json', JSON.stringify({ note: '재확인 후에도 근거가 없지만 필수 필드·코드·표라 뺄 수 없어 남긴 문장(보고용)', items: kept.map(({ reviewPath, ...k }) => k) }, null, 1) + '\n');
}
// 번역 파일·교체 기록의 키(대상#필드)에 든 번호도 같은 만큼 당긴다. 뺀 문장의 항목은 지운다. removed.json 항목마다 rekeyed 표시로 한 번만 한다
const arrKey = (field) => field.replace(/\[(\d+)\](\.text)?$/, '');
const idxOf = (field) => { const m = field.match(/\[(\d+)\](\.text)?$/); return m ? Number(m[1]) : null; };
const fresh = removed.items.filter((r) => !r.rekeyed && idxOf(r.field) !== null);
const gone = new Map();
for (const r of fresh) { const k = r.target + '#' + arrKey(r.field); (gone.get(k) ?? gone.set(k, []).get(k)).push(idxOf(r.field)); }
const reKey = (target, field) => { const k = target + '#' + arrKey(field); const g = gone.get(k); const j = idxOf(field); if (!g || j === null) return field; if (g.includes(j)) return null; return field.replace(/\[(\d+)\](\.text)?$/, (m, n, t) => `[${j - g.filter((x) => x < j).length}]${t ?? ''}`); };
if (fresh.length && !DRY) {
  const TR = RESULTS + 'official-fix-translations.json'; const LG = RESULTS + 'official-fixes.json';
  const tr = readJson(TR); const nitems = {};
  for (const [key, v] of Object.entries(tr.items)) { const [target, field] = key.split('#'); const nf = reKey(target, field); if (nf !== null) nitems[nf === field ? key : `${target}#${nf}`] = v; }
  tr.items = nitems; writeJson(TR, tr);
  const lg = readJson(LG);
  lg.fixes = lg.fixes.flatMap((f) => { const nf = reKey(f.target, f.field); return nf === null ? [] : [{ ...f, field: nf }]; });
  writeJson(LG, lg);
  for (const r of fresh) r.rekeyed = true;
  writeFileSync(REMOVED, JSON.stringify(removed, null, 1) + '\n');
}
console.log(`이번에 뺌 ${todo.length}건`, stat, `\n남김(뺄 수 없음) ${kept.length}건`, keptStat, DRY ? '(--dry)' : '');
