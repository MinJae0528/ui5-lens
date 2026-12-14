// ABAP 설명 문장을 공식 원문(help.sap.com) 번역으로 교체. 주인 승인 2026-12-14.
// 입력: docs/cross-check/results/abap-official/translations.json (문장별 번역 + 원문 인용 + URL)
// Codex 가 "원문과 뜻이 같음(same)" 이고 "옛 문장의 내용이 빠지지 않음(kept)" 이라고 한 것만 반영한다.
// 검사 결과는 checks.json, 반영 기록(바꾸기 전 문장 포함)은 ledger.json 에 남는다. 다시 돌리면 끝난 것은 건너뛴다.
// 사용: node scripts/apply-abap-official.mjs [stage ...]   (예: demo a b. CODEX_MODEL 기본 gpt-6-astra)
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const R = 'docs/cross-check/results/';
const DIR = R + 'abap-official/';
const TODAY = new Date().toLocaleDateString('sv-SE');
const TRANSLATOR = 'claude-sonnet-5-5 (Claude Code, 작업자 세션)';
const MODEL = process.env.CODEX_MODEL || 'gpt-6-astra';
if (!/^[\w.-]+$/.test(MODEL)) throw new Error('CODEX_MODEL 형식 오류');
const sha = (s) => createHash('sha1').update(s, 'utf8').digest('hex').slice(0, 12);
const json = (p, d) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : d);

const files = new Map();
const load = (p) => {
  if (!files.has(p)) { const raw = readFileSync(p, 'utf8'); files.set(p, { raw, data: JSON.parse(raw), dirty: false }); }
  return files.get(p).data;
};
const save = () => {
  for (const [p, f] of files) {
    if (!f.dirty) continue;
    const indent = f.raw.match(/^[{[]\r?\n( +)/)?.[1].length ?? 2;
    const out = JSON.stringify(f.data, null, indent) + (/\n$/.test(f.raw) ? '\n' : '');
    writeFileSync(p, f.raw.includes('\r\n') ? out.replace(/\n/g, '\r\n') : out);
    f.dirty = false;
  }
};

// 항목 field("select.notes[0]", "into-vs-appending.rows[1]") 가 가리키는 자리
function slot(t) {
  const [, id, prop, idx] = t.field.match(/^([^.]+)\.(\w+)(?:\[(\d+)\])?$/);
  const data = load(t.target);
  const e = data.entries.find((x) => x.id === id);
  const i = idx === undefined ? undefined : Number(idx);
  const get = () => (i === undefined ? e[prop] : e[prop][i]);
  const next = prop === 'rows' ? [get()[0], ...t.ko] : t.ko + (t.suffix ?? '');
  const flat = (v) => (Array.isArray(v) ? `${v[0]}: ${v.slice(1).join(' / ')}` : v);
  return { e, prop, i, before: get(), next, flat, set: () => { if (i === undefined) e[prop] = next; else e[prop][i] = next; files.get(t.target).dirty = true; } };
}

const list = json(DIR + 'translations.json', []);
const stages = process.argv.slice(2);
const checks = json(DIR + 'checks.json', {});
const ledger = json(DIR + 'ledger.json', []);
const key = (t) => `${t.cat}|${t.field}`;
const done = new Set(ledger.map((x) => `${x.cat}|${x.field}`));
const todo = list.filter((t) => !done.has(key(t)) && (!stages.length || stages.includes(t.stage)));

const dir = mkdtempSync(join(tmpdir(), 'abap-official-'));
function codex(batch) {
  const prompt = [
    'You check Korean translations of official SAP documentation. Use only the texts below; do not run commands or read files.',
    'For each item give two judgements:',
    '1) "verdict": "same" only if every statement in NEW Korean is stated by the English quotes, with no added facts and no change of meaning or scope. A short connecting word is fine; leaving out unrelated parts of a quote is fine. API names and code identifiers must stay unchanged. Otherwise "different".',
    '2) "kept": true only if NEW Korean still tells the reader the information that OLD Korean told (wording and examples of phrasing may differ). Information in OLD that the English quotes contradict does not count. If a fact, condition, number or warning of OLD is missing, false.',
    'Text after "SUFFIX (not to be judged)" is kept from the old text (a code form or cross reference); count it as part of NEW for "kept" only.',
    'Reply with one JSON array only: [{"n":1,"verdict":"same"|"different","kept":true|false,"note":"<short reason in Korean>"}]',
    '',
    ...batch.map((b, k) => [`### ${k + 1}`, `English quotes: ${b.t.quotes.map((q) => q.en).join(' || ')}`, `OLD Korean: ${b.old}`, `NEW Korean: ${b.neu}`, b.t.suffix ? `SUFFIX (not to be judged): ${b.t.suffix}` : ''].join('\n')),
  ].join('\n');
  const out = join(dir, 'out.txt');
  rmSync(out, { force: true });
  try {
    execSync(`codex exec -m ${MODEL} --skip-git-repo-check --ephemeral -s read-only -o "${out}" -`, { input: prompt, cwd: dir, stdio: ['pipe', 'ignore', 'ignore'], timeout: 600000 });
    return JSON.parse(readFileSync(out, 'utf8').match(/\[[\s\S]*\]/)[0]);
  } catch { return null; }
}

// ---------- 뜻 검사 (문장이 바뀌지 않았으면 다시 묻지 않는다) ----------
const pending = todo.map((t) => {
  const s = slot(t);
  return { t, old: s.flat(s.before), neu: s.flat(s.next).slice(0, s.flat(s.next).length - (t.suffix?.length ?? 0)) };
}).filter((b) => checks[key(b.t)]?.hash !== sha(b.old + '\n' + b.neu + JSON.stringify(b.t.quotes)));
for (let i = 0; i < pending.length; i += 10) {
  const batch = pending.slice(i, i + 10);
  const res = codex(batch);
  if (!res) { console.log('Codex 응답 없음(한도 등). 검사 못 한 문장은 반영하지 않는다.'); process.exitCode = 1; break; }
  batch.forEach((b, k) => {
    const r = res.find((x) => x.n === k + 1);
    if (!r || !['same', 'different'].includes(r.verdict)) return;
    checks[key(b.t)] = { hash: sha(b.old + '\n' + b.neu + JSON.stringify(b.t.quotes)), verdict: r.verdict, kept: r.kept === true, note: r.note, ranAt: TODAY, model: `codex exec -m ${MODEL}`, checkedKo: b.neu };
  });
  writeFileSync(DIR + 'checks.json', JSON.stringify(checks, null, 1) + '\n');
  console.log(`검사 ${Math.min(i + 10, pending.length)}/${pending.length}`);
}
rmSync(dir, { recursive: true, force: true });

// ---------- 반영 ----------
const REVIEW = { 'abap-basics': 'basics', 'abap-compare': 'compare', 'abap-tcodes': 'tcodes' };
let applied = 0;
for (const t of todo) {
  const c = checks[key(t)];
  const s = slot(t);
  if (!c || c.verdict !== 'same' || !c.kept) continue;
  const en = t.quotes.map((q) => q.en).join(' ');
  const urls = [...new Set(t.quotes.map((q) => q.url))];
  const { hash, checkedKo, ...verdict } = c;
  if (hash !== sha(s.flat(s.before) + '\n' + checkedKo + JSON.stringify(t.quotes))) continue;
  const basis = { en, url: urls[0], quotes: t.quotes, kind: 'AI 번역(공식 원문)', translatedBy: TRANSLATOR, translatedAt: TODAY, check: { codex: { ...verdict, checkedKo } }, before: s.before };
  s.set();
  const name = `${s.prop}Official`;
  if (s.i === undefined) s.e[name] = basis; else (s.e[name] ??= {})[s.i] = basis;
  ledger.push({ cat: t.cat, target: t.target, field: t.field, stage: t.stage, before: s.before, after: s.next, quotes: t.quotes, translatedBy: TRANSLATOR, translatedAt: TODAY, check: { codex: { ...verdict, checkedKo } } });

  const rp = `${R}${t.cat}/${REVIEW[t.cat]}.review.json`;
  const it = load(rp).items[t.field];
  if (it) {
    const text = s.flat(s.next);
    const { replacedFrom, ...prev } = it;
    load(rp).items[t.field] = { ...prev, text, textHash: sha(text), reviews: {}, status: 'ai-translation', statusReason: '공식 원문의 AI 번역으로 교체함(2026-12-14 승인). Codex 뜻 검사 같음. 새 문장은 아직 교차 검증 전', officialFix: { en, url: urls[0], translatedBy: TRANSLATOR, translatedAt: TODAY, check: { codex: { ...verdict, checkedKo } } }, replacedFrom: prev };
    files.get(rp).dirty = true;
  }
  applied++;
}

// ---------- 집계 다시 세기 ----------
{
  const p = R + 'stats.json'; const stats = load(p); const by = stats.stats ?? stats;
  for (const [cat, base] of Object.entries(REVIEW)) {
    const s = by[cat]; if (!s) continue;
    const items = Object.values(load(`${R}${cat}/${base}.review.json`).items);
    const before = JSON.stringify(s);
    for (const k of ['cross-checked', 'needs-check', 'draft', 'ai-translation']) s[k] = 0;
    s.items = 0;
    for (const it of items) { s[it.status] = (s[it.status] ?? 0) + 1; s.items++; }
    if (JSON.stringify(s) !== before) files.get(p).dirty = true;
  }
}
save();
writeFileSync(DIR + 'ledger.json', JSON.stringify(ledger, null, 1) + '\n');
console.log(`반영 ${applied}, 누적 ${ledger.length}, 남은 번역 ${list.length - ledger.length}`);
for (const t of list) {
  const c = checks[key(t)];
  if (c && !ledger.some((x) => `${x.cat}|${x.field}` === key(t))) console.log(`미반영 ${t.field}: ${c.verdict}${c.kept ? '' : ', 옛 내용 빠짐'} - ${c.note}`);
}
