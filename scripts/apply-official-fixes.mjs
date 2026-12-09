// 교차 검증에서 "틀림"이 확정된 문장을 공식 원문의 AI 번역으로 바꾼다. 다시 돌려도 같은 결과가 나온다.
//
// 사용:
//   node scripts/apply-official-fixes.mjs                 # 조건 맞는 항목을 고르고, 번역이 준비된 것만 교체
//   node scripts/apply-official-fixes.mjs --dry           # 파일을 고치지 않고 무엇을 할지만 출력
//   node scripts/apply-official-fixes.mjs --codex-check   # 번역문과 영어 원문의 뜻이 같은지 Codex 로 검사해 기록
//   ... --codex-check --gemini-fallback                   # Codex 가 막히면 Gemini(agy)로 검사. 둘 다 막힌 문장은 바꾸지 않고 대기
//
// 교체 조건 (모두 만족해야 함):
//   1. 리뷰 파일(docs/cross-check/results/**/*.review.json)에서 모델 2개 이상이 "wrong" 판정
//   2. 그 모델들의 인용이 모두 공식 근거 원문(cross-check-run/evidence.json)에 문자열로 있음 (merge.mjs 와 같은 정규화)
//   3. 근거 URL 이 공식 도메인(ui5.sap.com, sapui5.hana.ondemand.com, help.sap.com)
//   4. 데이터 파일의 지금 문장이 리뷰한 문장과 같음 (리뷰 뒤에 바뀌었으면 건너뜀)
//   5. 번역 파일(official-fix-translations.json)에 그 영어 원문 범위의 번역이 있음. 없으면 "번역 필요"로 출력만
// 한 모델만 틀림, 근거 없음, 코드 예시, 문장이 합쳐진 필드(tcode 요약 등)는 바꾸지 않는다.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir, homedir } from 'node:os';
import { execSync } from 'node:child_process';

const RESULTS = 'docs/cross-check/results/';
const LEDGER = RESULTS + 'official-fixes.json';
const TRANSLATIONS = RESULTS + 'official-fix-translations.json';
const RUN = process.env.CROSS_CHECK_RUN ?? join(process.env.LOCALAPPDATA ?? join(homedir(), '.cache'), 'ui5-lens-cache', 'cross-check-run');
const DRY = process.argv.includes('--dry');
const CODEX = process.argv.includes('--codex-check');
const GEMINI = process.argv.includes('--gemini-fallback');
// --scope recheck: 확인 필요 중 재확인(docs/cross-check/recheck)에서 근거를 찾은 문장만 번역 교체 후보로 삼는다
const RECHECK_ONLY = process.argv.includes('--scope=recheck');
const OFFICIAL = /^https:\/\/(ui5\.sap\.com|sapui5\.hana\.ondemand\.com|help\.sap\.com)\//;

const sha = (s, n = 12) => createHash('sha1').update(s).digest('hex').slice(0, n);
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
// 원래 파일의 들여쓰기(1칸·2칸)를 그대로 써야 diff 가 바뀐 줄만 남는다
const indentOf = (p) => (existsSync(p) ? readFileSync(p, 'utf8').match(/^[{[]\r?\n( +)/)?.[1].length : null) ?? 2;
const endsWithNewline = (p) => !existsSync(p) || /\n$/.test(readFileSync(p, 'utf8'));
const writeJson = (p, o) => writeFileSync(p, JSON.stringify(o, null, indentOf(p)) + (endsWithNewline(p) ? '\n' : ''));
const today = () => new Date().toLocaleDateString('sv-SE'); // 로컬 날짜 YYYY-MM-DD
// merge.mjs 의 인용 대조 정규화와 같아야 한다
const norm = (s) => String(s ?? '').normalize('NFKC').replace(/[‘’‛]/g, "'").replace(/[“”]/g, '"').replace(/[​-‍﻿]/g, '').replace(/[`]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
/** 표시용: api.json 의 태그를 벗길 때 생긴 "value ." 같은 공백만 정리한다 */
export const tidy = (s) => s.replace(/\s+([.,;:)])/g, '$1').replace(/\(\s+/g, '(');

if (!existsSync(join(RUN, 'evidence.json'))) {
  console.error(`공식 근거 원문(${join(RUN, 'evidence.json')})이 없어 인용을 대조할 수 없습니다. CROSS_CHECK_RUN 으로 위치를 지정하세요.`);
  process.exit(1);
}
const evidence = readJson(join(RUN, 'evidence.json'));
// 근거를 넓혀 다시 찾은 결과(docs/cross-check/recheck)의 근거 원문. 아이디가 rpage:/rfull: 로 시작해 1단계와 겹치지 않는다
const RECHECK_RUN = process.env.RECHECK_RUN ?? join(process.env.LOCALAPPDATA ?? join(homedir(), '.cache'), 'ui5-lens-cache', 'recheck-run');
if (existsSync(join(RECHECK_RUN, 'evidence.json'))) Object.assign(evidence, readJson(join(RECHECK_RUN, 'evidence.json')));

// ---------- 필드 주소 → 데이터 위치 ----------
// 지원하는 범주와 "문장 하나가 그대로 들어 있는" 필드만. 나머지는 교체하지 않는다.
const ENTRY_FIELDS = {
  'abap-basics': /^(summary|whenToUse|notes\[\d+\])$/,
  'abap-tcodes': /^(does\[\d+\]|notes\[\d+\])$/,
  'abap-compare': /^(diff)$/,
  concepts: /^(summary|whenToUse|notes\[\d+\])$/,
};
/** 리뷰 항목 → { holder, key, sideKey, reviewText(newValue) } 또는 이유 문자열 */
function locate(cat, data, field) {
  const steps = (path) => path.split('.').flatMap((p) => { const m = p.match(/^([^[]+)((?:\[\d+\])*)$/); return [m[1], ...[...m[2].matchAll(/\[(\d+)\]/g)].map((x) => Number(x[1]))]; });
  const walk = (root, path) => {
    const s = steps(path); let holder = root;
    for (const k of s.slice(0, -1)) { holder = holder?.[k]; if (holder == null) return null; }
    const key = s.at(-1);
    if (typeof holder?.[key] !== 'string') return null;
    // 근거 필드 자리: 문자열 필드 옆에 <필드>Official, 배열 원소면 배열 옆에 <배열>Official[번호]
    const arrName = typeof key === 'number' ? s.at(-2) : null;
    return { holder, key, arrName, parent: arrName ? s.slice(0, -2).reduce((h, k) => h[k], root) : holder };
  };
  if (cat === 'ko') {
    const path = field.startsWith('members.') ? ['members', field.slice('members.'.length), 'text'] : null;
    const loc = path ? (typeof data.members?.[path[1]]?.text === 'string' ? { holder: data.members[path[1]], key: 'text', arrName: null, parent: data.members[path[1]] } : null) : walk(data, field);
    return loc ? { ...loc, reviewText: (v) => v } : '데이터에서 필드를 찾지 못함';
  }
  if (cat === 'recipes') {
    const m = field.match(/^(.+)\.answers\[(\d+)\]\.why$/);
    const r = m && data.recipes.find((x) => x.id === m[1]);
    const a = r?.answers[Number(m[2])];
    if (!a) return '데이터에서 필드를 찾지 못함';
    return { holder: a, key: 'why', arrName: null, parent: a, reviewText: (v) => `질문 "${r.ko[0]}" 에 대한 답 ${a.ref}: ${v}` };
  }
  if (ENTRY_FIELDS[cat]) {
    const i = field.indexOf('.'); const id = field.slice(0, i); const rest = field.slice(i + 1);
    if (!ENTRY_FIELDS[cat].test(rest)) return `이 필드(${rest})는 문장 그대로가 아니거나 코드라 자동 교체 대상이 아님`;
    const e = data.entries?.find((x) => x.id === id);
    const loc = e && walk(e, rest);
    return loc ? { ...loc, reviewText: (v) => v } : '데이터에서 필드를 찾지 못함';
  }
  return `범주 ${cat} 는 자동 교체를 지원하지 않음`;
}

// ---------- 인용 → 번역할 영어 원문 범위 ----------
const API_PREFIX = /^(property|aggregation|association|event|method|class|namespace|interface|enum|typedef|function|datatype) "?[^ "]+"? (of [^ ]+\. )?/;
function sentenceEnd(text, from) {
  const re = /[.!?](?=\s|$)/g; re.lastIndex = from;
  for (let m; (m = re.exec(text));) { if (!/\b(e\.g|i\.e|etc|vs)$/i.test(text.slice(Math.max(0, m.index - 4), m.index))) return m.index + 1; }
  return text.length;
}
function sentenceStart(text, at) {
  for (let i = at - 1; i > 0; i--) if (/[.!?]/.test(text[i - 1]) && /\s/.test(text[i]) && !/\b(e\.g|i\.e|etc|vs)\.$/i.test(text.slice(Math.max(0, i - 5), i))) return i + 1;
  return 0;
}
/** api.json 근거는 멤버 설명 처음부터 인용이 끝나는 문장까지(첫 문장이 보통 "무엇인가"의 정의라서), 그 밖은 인용을 문장 경계까지 넓힌 범위 */
function sourceSpan(evId, quote) {
  const text = evidence[evId].text;
  const pos = text.toLowerCase().indexOf(quote.toLowerCase());
  if (pos < 0) return null; // 정규화해야만 찾아지는 인용은 범위를 정할 수 없어 보수적으로 건너뜀
  const end = sentenceEnd(text, pos + quote.length - 1);
  const start = evId.startsWith('api:') ? (text.match(API_PREFIX)?.[0].length ?? 0) : sentenceStart(text, pos);
  return text.slice(start, end).trim();
}

// ---------- 후보 고르기 ----------
const reviewFiles = readdirSync(RESULTS, { withFileTypes: true }).filter((d) => d.isDirectory())
  .flatMap((d) => readdirSync(RESULTS + d.name).filter((f) => f.endsWith('.review.json')).map((f) => ({ cat: d.name, path: `${RESULTS}${d.name}/${f}` })));
const ledger = existsSync(LEDGER) ? readJson(LEDGER) : { rule: '', fixes: [] };
const ledgerByKey = new Map(ledger.fixes.map((f) => [`${f.target}#${f.field}`, f]));
const translations = existsSync(TRANSLATIONS) ? readJson(TRANSLATIONS) : { note: '', items: {} };

const plan = []; const skipped = []; const pending = [];
const dataCache = new Map();
const loadData = (p) => dataCache.get(p) ?? dataCache.set(p, readJson(p)).get(p);
const reviewCache = new Map();

const verifiedQuote = (r) => r.evidenceId && evidence[r.evidenceId] && r.quote && r.quote.length >= 10 && norm(evidence[r.evidenceId].text).includes(norm(r.quote)) && OFFICIAL.test(evidence[r.evidenceId].url);
/** 확인 필요 항목의 기본 번역 범위: 확인된 인용들이 모두 들어가는 문장 범위 (api 근거는 멤버 설명 처음부터) */
function unionSpan(evId, quotes) {
  const text = evidence[evId].text; const low = text.toLowerCase();
  const pos = quotes.map((q) => [low.indexOf(q.toLowerCase()), q.length]);
  if (pos.some(([p]) => p < 0)) return null;
  const end = sentenceEnd(text, Math.max(...pos.map(([p, n]) => p + n)) - 1);
  const start = evId.startsWith('api:') ? (text.match(API_PREFIX)?.[0].length ?? 0) : sentenceStart(text, Math.min(...pos.map(([p]) => p)));
  return text.slice(start, end).trim();
}
/**
 * 상태가 "확인 필요"인 문장 중, 모델 하나 이상이 공식 원문 인용을 찾았고 그 인용이 근거 원문에 문자열로 있는 것.
 * 번역 파일의 en 은 기본 범위와 같거나, 같은 근거 원문의 일부이면서 확인된 인용을 모두 담아야 한다(앞 문장이 있어야 뜻이 통할 때 넓힌 경우).
 * 번역 파일 항목에 skip 이 있으면 사람이 보고 이 칸에 맞지 않는 근거라고 정한 것이라 바꾸지 않는다.
 */
function considerNeedsCheck(cat, rf, path, field, it) {
  const key = `${rf.target}#${field}`;
  const good = Object.entries(it.reviews || {}).filter(([, r]) => verifiedQuote(r));
  if (RECHECK_ONLY && !it.reviews?.['codex-recheck']) return;
  if (!good.length) return; // 공식 근거 없음: 기존 결정대로 근거 보강 재시도 후 숨김 후보. 여기서는 손대지 않는다
  const by = good.map(([m, r]) => `${m}:${r.verdict}`);
  const short = { cat, target: rf.target, field, text: it.text, wrongBy: by, mode: 'needs-check' };
  const evIds = [...new Set(good.map(([, r]) => r.evidenceId))];
  if (evIds.length !== 1) { skipped.push({ ...short, reason: '모델마다 다른 근거를 인용함' }); return; }
  const quotes = good.map(([, r]) => r.quote);
  const en = unionSpan(evIds[0], quotes);
  if (!en) { skipped.push({ ...short, reason: '인용 위치를 원문에서 정확히 찾지 못함' }); return; }
  if (!(cat === 'ko' || cat === 'recipes' || ENTRY_FIELDS[cat])) { skipped.push({ ...short, reason: `범주 ${cat} 는 자동 교체를 지원하지 않음` }); return; }
  const data = loadData(rf.target);
  const loc = locate(cat, data, field);
  if (typeof loc === 'string') { skipped.push({ ...short, reason: loc }); return; }
  const tr = translations.items[key];
  if (tr?.skip) { skipped.push({ ...short, reason: tr.skip }); return; }
  // merge.mjs 가 리뷰 파일을 옛 문장으로 되돌린 경우: 데이터는 이미 교체돼 있으니 표시만 다시 붙인다
  const done = ledgerByKey.get(key);
  if (done && tr && loc.holder[loc.key] === done.after && loc.reviewText(done.before) === it.text) {
    plan.push({ key, cat, rf, path, field, it, loc, en: tr.en, tr, ev: evidence[evIds[0]], evId: evIds[0], wrongBy: by, mode: 'needs-check', annotateOnly: true });
    return;
  }
  if (loc.reviewText(loc.holder[loc.key]) !== it.text) { skipped.push({ ...short, reason: '리뷰 뒤에 데이터 문장이 바뀜 → 다시 검토 필요' }); return; }
  const evText = norm(evidence[evIds[0]].text);
  const okEn = tr && (tidy(tr.en) === tidy(en) || (evText.includes(norm(tr.en)) && quotes.every((q) => norm(tr.en).includes(norm(q)))));
  if (!okEn) { pending.push({ key, cat, en, before: loc.holder[loc.key], url: evidence[evIds[0]].url }); return; }
  plan.push({ key, cat, rf, path, field, it, loc, en: tr.en, tr, ev: evidence[evIds[0]], evId: evIds[0], wrongBy: by, mode: 'needs-check' });
}

for (const { cat, path } of reviewFiles) {
  const rf = readJson(path); reviewCache.set(path, rf);
  for (const [field, it] of Object.entries(rf.items)) {
    const key = `${rf.target}#${field}`;
    if (it.status === 'ai-translation') continue;
    const wrong = Object.entries(it.reviews || {}).filter(([, r]) => r.verdict === 'wrong');
    if (it.status === 'needs-check' && wrong.length < 2) { considerNeedsCheck(cat, rf, path, field, it); continue; }
    if (!wrong.length) continue;
    const short = { cat, target: rf.target, field, text: it.text, wrongBy: wrong.map(([m]) => m) };
    if (wrong.length < 2) { skipped.push({ ...short, reason: '한 모델만 틀림' }); continue; }
    const bad = wrong.filter(([, r]) => !(r.evidenceId && evidence[r.evidenceId] && r.quote && r.quote.length >= 10 && norm(evidence[r.evidenceId].text).includes(norm(r.quote)) && OFFICIAL.test(evidence[r.evidenceId].url)));
    if (bad.length) { skipped.push({ ...short, reason: `인용이 공식 원문에서 확인 안 됨: ${bad.map(([m]) => m).join(', ')}` }); continue; }
    const evIds = [...new Set(wrong.map(([, r]) => r.evidenceId))];
    if (evIds.length !== 1) { skipped.push({ ...short, reason: '모델마다 다른 근거를 인용함' }); continue; }
    const quotes = wrong.map(([, r]) => r.quote).sort((a, b) => b.length - a.length);
    if (!quotes.every((q) => norm(quotes[0]).includes(norm(q)))) { skipped.push({ ...short, reason: '모델마다 다른 문장을 인용함' }); continue; }
    const en = sourceSpan(evIds[0], quotes[0]);
    if (!en) { skipped.push({ ...short, reason: '인용 위치를 원문에서 정확히 찾지 못함' }); continue; }
    if (!(cat === 'ko' || cat === 'recipes' || ENTRY_FIELDS[cat])) { skipped.push({ ...short, reason: `범주 ${cat} 는 자동 교체를 지원하지 않음` }); continue; }
    const data = loadData(rf.target);
    const loc = locate(cat, data, field);
    if (typeof loc === 'string') { skipped.push({ ...short, reason: loc }); continue; }
    // merge.mjs 를 예전 items.json 으로 다시 돌려 리뷰 파일이 옛 문장으로 돌아간 경우: 데이터는 이미 교체돼 있으니 표시만 다시 붙인다
    const done = ledgerByKey.get(key);
    const tr0 = translations.items[key];
    if (done && tr0 && loc.holder[loc.key] === done.after && loc.reviewText(done.before) === it.text) {
      plan.push({ key, cat, rf, path, field, it, loc, en, tr: tr0, ev: evidence[evIds[0]], evId: evIds[0], wrongBy: short.wrongBy, annotateOnly: true });
      continue;
    }
    if (loc.reviewText(loc.holder[loc.key]) !== it.text) { skipped.push({ ...short, reason: '리뷰 뒤에 데이터 문장이 바뀜 → 다시 검토 필요' }); continue; }
    const tr = translations.items[key];
    if (!tr || tidy(tr.en) !== tidy(en)) { pending.push({ key, cat, en, before: loc.holder[loc.key], url: evidence[evIds[0]].url }); continue; }
    plan.push({ key, cat, rf, path, field, it, loc, en, tr, ev: evidence[evIds[0]], evId: evIds[0], wrongBy: short.wrongBy });
  }
}

// ---------- Codex 로 번역 뜻 검사 ----------
if (CODEX) {
  const dir = mkdtempSync(join(tmpdir(), 'official-fix-'));
  let failures = 0;
  try {
    for (const [key, tr] of Object.entries(translations.items)) {
      if (tr.skip || !tr.ko) continue;
      // 연속 3번 응답이 없으면 한도에 걸린 것으로 보고 멈춘다(남은 문장은 그대로 대기, 다시 돌리면 이어서 검사)
      if (failures >= 3) { console.log(`검사 중단: 연속 ${failures}번 응답 없음 → 남은 문장은 대기`); break; }
      // 이미 같은 번역문을 검사했으면 다시 하지 않는다. 번역을 고치면 checkedKo 가 달라져 다시 검사한다
      const prev = Object.values(tr.check ?? {}).find((c) => c.verdict !== 'error');
      if (prev && (prev.checkedKo ?? tr.ko) === tr.ko) continue;
      const prompt = [
        'You are checking a Korean translation of an official SAP documentation passage. Use only the two texts below; do not run commands or read files.',
        'Answer "same" only if the Korean says exactly what the English says: nothing added, nothing left out, no change in meaning. API names and code identifiers must stay unchanged.',
        'Reply with one JSON object only: {"verdict":"same"|"different","note":"<short reason in Korean>"}',
        '', `English: ${tidy(tr.en)}`, `Korean: ${tr.ko}`,
      ].join('\n');
      const out = join(dir, 'out.txt');
      let r = null; let by = 'codex';
      try {
        rmSync(out, { force: true });
        // 명령에 들어가는 값은 고정 인자와 임시 폴더 경로뿐이다 (Windows 에서 codex.cmd 를 찾으려고 셸로 실행)
        execSync(`codex exec --skip-git-repo-check --ephemeral -s read-only -o "${out}" -`, { input: prompt, cwd: dir, stdio: ['pipe', 'ignore', 'ignore'], timeout: 300000 });
        const m = readFileSync(out, 'utf8').match(/\{[\s\S]*\}/);
        r = m ? JSON.parse(m[0]) : null;
      } catch { r = null; }
      if (!r && GEMINI) {
        // Codex 가 막히면(한도 등) Gemini 로. 프롬프트는 표준 입력으로만 넘긴다
        by = 'gemini';
        try {
          const raw = execSync('agy -p "Follow the instructions given on standard input." --model gemini-4-hydrogen-high --output-format json', { input: prompt, cwd: dir, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'], timeout: 300000 });
          const body = (() => { try { const j = JSON.parse(raw); return j.response ?? j.text ?? raw; } catch { return raw; } })();
          const m = String(body).match(/\{[^{}]*"verdict"[^{}]*\}/);
          r = m ? JSON.parse(m[0]) : null;
        } catch { r = null; }
      }
      if (!r || !['same', 'different'].includes(r.verdict)) { failures++; console.log(`검사 실패 ${key}: Codex${GEMINI ? '·Gemini' : ''} 응답 없음 → 대기`); continue; }
      failures = 0;
      tr.check = { ...tr.check, [by]: { verdict: r.verdict, note: r.note, ranAt: today(), model: by === 'codex' ? 'codex exec (ChatGPT 로그인 기본 모델)' : 'agy gemini-4-hydrogen-high', checkedKo: tr.ko } };
      console.log(`${by} 검사 ${key}: ${r.verdict} ${r.note ?? ''}`);
      if (!DRY) writeJson(TRANSLATIONS, translations); // 중간에 끊겨도 받은 결과는 남긴다
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  if (!DRY) writeJson(TRANSLATIONS, translations);
}

// ---------- 적용 ----------
const touchedData = new Set(); const touchedReview = new Set();
let applied = 0; let reannotated = 0;
for (const p of plan) {
  const checks = Object.fromEntries(Object.entries(p.tr.check || {}).filter(([, c]) => (c.checkedKo ?? p.tr.ko) === p.tr.ko && c.verdict !== 'error'));
  const usable = Object.values(checks).some((c) => c.verdict === 'same') && !Object.values(checks).some((c) => c.verdict === 'different');
  if (!usable) { skipped.push({ cat: p.cat, target: p.rf.target, field: p.field, text: p.it.text, wrongBy: p.wrongBy, reason: '번역문 뜻 검사가 통과하지 않음(검사 없음 또는 "different")' }); continue; }
  const before = p.annotateOnly ? ledgerByKey.get(p.key).before : p.loc.holder[p.loc.key];
  const after = p.tr.ko;
  const basis = { en: tidy(p.en), url: p.ev.url, source: p.ev.source, evidenceId: p.evId, kind: 'AI 번역(공식 원문)', translatedBy: p.tr.translatedBy, translatedAt: p.tr.translatedAt, check: checks, replacedBecause: p.mode === 'needs-check' ? `교차 검증 결과가 확인 필요(${p.wrongBy.join(', ')})였고, 그 인용이 공식 원문에 있음을 확인` : `교차 검증에서 ${p.wrongBy.join('·')} 가 틀림으로 판정` };
  if (!p.annotateOnly) {
    p.loc.holder[p.loc.key] = after;
    if (p.loc.arrName) ((p.loc.parent[`${p.loc.arrName}Official`] ??= {})[p.loc.key] = basis);
    else p.loc.parent[`${p.loc.key}Official`] = basis;
    touchedData.add(p.rf.target);
  }

  const newText = p.loc.reviewText(after);
  const { text, textHash, status, statusReason, reviews, ...rest } = p.it;
  p.rf.items[p.field] = {
    text: newText, textHash: sha(newText), ...rest, reviews: {},
    status: 'ai-translation', statusReason: p.mode === 'needs-check' ? '확인 필요였던 문장을 공식 원문의 AI 번역으로 교체함 (모델 인용이 공식 원문에 있음을 확인). 새 문장은 아직 교차 검증 전' : '공식 원문을 AI 가 번역해 교체함 (틀림 2개 이상 + 인용 원문 확인). 새 문장은 아직 교차 검증 전',
    officialFix: { en: basis.en, url: basis.url, source: basis.source, evidenceId: basis.evidenceId, translatedBy: basis.translatedBy, translatedAt: basis.translatedAt, check: checks },
    replacedFrom: { text, textHash, status, statusReason, reviews },
  };
  touchedReview.add(p.path);
  if (p.annotateOnly) reannotated++; else applied++;
  ledgerByKey.set(p.key, { cat: p.cat, target: p.rf.target, field: p.field, before, after, beforeTextHash: textHash, afterTextHash: sha(newText), en: basis.en, url: basis.url, source: basis.source, wrongBy: p.wrongBy, ...(p.mode ? { mode: p.mode } : {}), translatedBy: basis.translatedBy, translatedAt: basis.translatedAt, check: checks });
}

const fixes = [...ledgerByKey.values()].sort((a, b) => `${a.target}#${a.field}`.localeCompare(`${b.target}#${b.field}`));
const pendingSorted = pending.sort((a, b) => a.key.localeCompare(b.key));
const skippedSorted = skipped.sort((a, b) => `${a.target}#${a.field}`.localeCompare(`${b.target}#${b.field}`));

if (!DRY) {
  for (const t of touchedData) writeJson(t, loadData(t));
  for (const p of touchedReview) writeJson(p, reviewCache.get(p));
  writeJson(LEDGER, {
    rule: '(1) 모델 2개 이상 틀림, 또는 (2) 상태가 확인 필요이고 모델 하나 이상의 인용이 확인됨(mode: needs-check) + 인용이 공식 원문(evidence.json)에 문자열로 있음 + 공식 도메인 + 데이터 문장이 리뷰한 문장과 같음 + 번역 뜻 검사 통과 → 공식 원문의 AI 번역으로 교체. scripts/apply-official-fixes.mjs',
    fixes,
    notReplaced: skippedSorted.map(({ cat, target, field, text, wrongBy, reason, mode }) => ({ cat, target, field, text, wrongBy, ...(mode ? { mode } : {}), reason })),
    needsTranslation: pendingSorted.map(({ key, en }) => ({ key, en: tidy(en) })),
  });
  // 범주별 상태 수를 리뷰 파일에서 다시 센다 (merge.mjs 의 집계에 ai-translation 을 더함)
  const statsPath = RESULTS + 'stats.json';
  if (existsSync(statsPath)) {
    const stats = readJson(statsPath); const byCat = stats.stats ?? stats;
    for (const { cat, path } of reviewFiles) {
      const s = byCat[cat]; if (!s) continue;
      if (!s.__reset) { for (const k of ['cross-checked', 'needs-check', 'draft', 'ai-translation']) s[k] = 0; s.__reset = true; }
      for (const it of Object.values(reviewCache.get(path).items)) s[it.status] = (s[it.status] ?? 0) + 1;
    }
    for (const s of Object.values(byCat)) if (s && typeof s === 'object') delete s.__reset;
    writeJson(statsPath, stats);
  }
}

console.log(`이번에 교체 ${applied}건${reannotated ? `, 리뷰 표시만 다시 붙임 ${reannotated}건` : ''} (누적 ${fixes.length}건) · 번역 필요 ${pending.length}건 · 교체 안 함 ${skipped.length}건${DRY ? ' (--dry: 파일 안 고침)' : ''}`);
for (const p of pendingSorted) console.log(`번역 필요 ${p.key}\n  EN: ${tidy(p.en)}`);
for (const s of skippedSorted) console.log(`교체 안 함 ${s.target}#${s.field} (${s.wrongBy.join(',')}): ${s.reason}`);
