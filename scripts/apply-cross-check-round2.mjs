// 2차 교차 검증 제안(docs/cross-check/round2/README.md 5절)을 데이터와 리뷰 파일에 반영한다.
// 다시 돌려도 같은 결과다(이미 반영했으면 건너뜀). 사용: node scripts/apply-cross-check-round2.mjs [--dry]
//
//  A. 교체 2건: ABAP insert-db notes[0], load-of-program-vs-initialization rows[0] → 공식 원문(help.sap.com)의 AI 번역.
//     Claude 가 영어 원문과 뜻을 대조했고(check.claude), Codex 뜻 검사는 한도 때문에 대기(round2/codex-pending.json).
//  B. 확인 필요 표시 5건: 리뷰 파일 상태를 needs-check 로 두고 2차 판정(round2)을 기록한다. 지우지 않는다.
//  C. 제거: proposal-removal-candidates.json 중 문장 하나가 독립 항목인 것만 화면 데이터에서 빼고 removed.json 에 보관한다.
//     필수 칸(summary·why)은 removal-kept.json 에 남기고 빼지 않는다(1차 scripts/remove-unsourced.mjs 와 같은 규칙).
//  D. 상향 후보는 배지를 올리지 않는다(이 스크립트는 건드리지 않음).
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { homedir } from 'node:os';

const DRY = process.argv.includes('--dry');
const CODEX = process.argv.includes('--codex-check'); // Codex 한도가 풀린 뒤(2026-12-11 10:36 KST 이후) 새 번역문의 뜻을 검사해 기록한다
const R = 'docs/cross-check/results/';
const R2 = 'docs/cross-check/round2/';
const TODAY = '2026-12-11';
const MODEL_CLAUDE = 'claude-sonnet-5-5 (Claude Code, 작업자 세션)';
const sha = (s) => createHash('sha1').update(s, 'utf8').digest('hex').slice(0, 12);
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const indentOf = (p) => readFileSync(p, 'utf8').match(/^[{[]\r?\n( +)/)?.[1].length ?? 2;
const hasNl = (p) => /\n$/.test(readFileSync(p, 'utf8'));
const cache = new Map(); const load = (p) => cache.get(p) ?? cache.set(p, readJson(p)).get(p);
const dirty = new Set();
const log = [];

// ---------- 공식 근거 원문 대조(로컬 캐시가 있을 때만) ----------
const norm = (s) => String(s ?? '').normalize('NFKC').replace(/[‘’‛]/g, "'").replace(/[“”]/g, '"').replace(/[​-‍﻿]/g, '').replace(/[`]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
const CACHE = join(process.env.LOCALAPPDATA ?? join(homedir(), '.cache'), 'ui5-lens-cache');
const evidence = {};
for (const d of ['cross-check-run', 'recheck-run', 'cross-check-run2']) { const p = join(CACHE, d, 'evidence.json'); if (existsSync(p)) Object.assign(evidence, readJson(p)); }
function assertQuote(id, en) {
  if (!Object.keys(evidence).length) { log.push(`근거 캐시 없음: ${id} 인용 대조 건너뜀`); return; }
  const t = evidence[id]?.text;
  if (!t || !norm(t).includes(norm(en))) throw new Error(`공식 근거 ${id} 에 영어 원문이 없음: ${en.slice(0, 80)}`);
}

// ---------- A. 교체 ----------
const INSERT_DB = {
  cat: 'abap-basics', target: 'data/abap/basics.json', review: R + 'abap-basics/basics.review.json', id: 'insert-db', field: 'insert-db.notes[0]',
  evidenceId: 'page:782bbb4021',
  url: 'https://help.sap.com/docs/abap-cloud/abap-keyword/insert-writable-obj',
  source: 'https://help.sap.com/docs/abap-cloud/abap-keywords/insert-writable-obj?locale=en-US',
  en: '4 The row specified in the work area in wa was not inserted, since a row with the same primary key or a unique secondary index already exists in the writable database object.',
  ko: 'sy-subrc 4: 작업 영역 wa 에 지정한 줄이 삽입되지 않았습니다. 쓰기 가능한 데이터베이스 객체에 같은 기본 키 또는 유일한 보조 인덱스를 가진 줄이 이미 있기 때문입니다.',
  check: { verdict: 'same', note: '표의 sy-subrc 4 항목을 그대로 옮겼다. 작업 영역 wa 형식, 삽입되지 않음, 같은 기본 키 또는 유일한 보조 인덱스, 쓰기 가능한 데이터베이스 객체가 모두 원문과 같다. 원문에 없는 내용은 더하지 않았다.' },
};
const LOAD_OF_PROGRAM = {
  cat: 'abap-compare', target: 'data/abap/compare.json', review: R + 'abap-compare/compare.review.json', id: 'load-of-program-vs-initialization', row: 0, field: 'load-of-program-vs-initialization.rows[0]',
  evidenceId: 'rpage:63cf7f7935',
  url: 'https://help.sap.com/doc/saphelp_nw73ehp1/7.31.19/en-us/fc/eb2d67358411d1829f0000e829fbfe/content.htm',
  ens: [
    'Directly after an executable program, a module pool, a function group or a subroutine pool has been loaded, a special processing block can be executed exactly once. This processing block is defined as an event block using the event keyword LOAD-OF-PROGRAM.',
    'The runtime environment creates the INITIALIZATION event and calls the corresponding event block (if it has been defined in the ABAP program).',
  ],
  after: ['대상', '실행 프로그램·모듈 풀·함수 그룹·서브루틴 풀이 로드된 직후, 특별한 처리 블록을 정확히 한 번 실행할 수 있음', '실행 프로그램(리포트)을 실행할 때 런타임 환경이 이 이벤트를 만들고, 프로그램에 정의돼 있으면 해당 이벤트 블록을 호출함'],
  check: { verdict: 'same', note: '왼쪽 칸은 첫 문장(실행 프로그램·모듈 풀·함수 그룹·서브루틴 풀 로드 직후, 정확히 한 번)과 같고, 오른쪽 칸은 두 번째 문장(런타임 환경이 INITIALIZATION 이벤트를 만들고 정의돼 있으면 이벤트 블록 호출)과 같다. "모든 프로그램 타입"·"리포트 전용" 같은 원문에 없는 범위 표현은 쓰지 않았다.' },
};
const rowText = (row) => `${row[0]}: LOAD-OF-PROGRAM = ${row[1]} / INITIALIZATION = ${row[2]}`;
const claudeCheck = (c, en, ko) => ({ claude: { ...c, ranAt: TODAY, model: MODEL_CLAUDE, checkedKo: ko, checkedEn: en } });
const PENDING = []; // Codex 뜻 검사 대기 목록

function replaceSentence(rf, field, newText, officialFix, wrongBy) {
  const it = rf.items[field];
  if (it.status === 'ai-translation' && it.text === newText) return false;
  const { text, textHash, status, statusReason, reviews } = it;
  it.text = newText; it.textHash = sha(newText); it.reviews = {}; it.status = 'ai-translation';
  it.statusReason = `2차 교차 검증에서 틀림이 확인돼(${wrongBy}) 공식 원문의 AI 번역으로 교체함. 새 문장은 아직 교차 검증 전`;
  it.officialFix = officialFix;
  it.replacedFrom = { text, textHash, status, statusReason, reviews };
  return true;
}

// A1 insert-db notes[0]
{
  const f = INSERT_DB; assertQuote(f.evidenceId, f.en);
  const data = load(f.target); const e = data.entries.find((x) => x.id === f.id); const rf = load(f.review);
  const before = e.notes[0];
  if (before !== f.ko) {
    if (sha(before) !== rf.items[f.field].textHash) throw new Error('insert-db notes[0] 이 리뷰한 문장과 다름');
    const basis = { en: f.en, url: f.url, source: f.source, evidenceId: f.evidenceId, translatedBy: MODEL_CLAUDE, translatedAt: TODAY, check: claudeCheck(f.check, f.en, f.ko) };
    e.notes[0] = f.ko; (e.notesOfficial ??= {})[0] = { ...basis, kind: 'AI 번역(공식 원문)', replacedBecause: '2차 교차 검증: Claude 2차 틀림 + 1차 Codex 틀림(공식 원문 인용 확인). 원문 해당 변형은 작업 영역 wa 로 한 줄 삽입할 때의 sy-subrc 4 항목이다' };
    replaceSentence(rf, f.field, f.ko, basis, '1차 Codex 틀림 + 2차 Claude 틀림');
    dirty.add(f.target); dirty.add(f.review);
    const L = R + 'official-fixes.json'; const lg = load(L);
    lg.fixes = lg.fixes.filter((x) => !(x.target === f.target && x.field === 'insert-db.notes[0]'));
    lg.fixes.push({ cat: f.cat, target: f.target, field: 'insert-db.notes[0]', before, after: f.ko, beforeTextHash: sha(before), afterTextHash: sha(f.ko), en: f.en, url: f.url, source: f.source, wrongBy: ['codex', 'claude-round2'], translatedBy: MODEL_CLAUDE, translatedAt: TODAY, check: claudeCheck(f.check, f.en, f.ko), round: 2 });
    lg.fixes.sort((a, b) => `${a.target}#${a.field}`.localeCompare(`${b.target}#${b.field}`));
    dirty.add(L);
    log.push('A1 insert-db notes[0] 교체');
  }
  PENDING.push({ field: `${f.target}#${f.field}`, ko: f.ko, en: f.en, url: f.url, claudeCheck: f.check.note });
}
// A2 load-of-program rows[0]
{
  const f = LOAD_OF_PROGRAM; const en = f.ens.join(' '); f.ens.forEach((s) => assertQuote(f.evidenceId, s));
  const data = load(f.target); const e = data.entries.find((x) => x.id === f.id); const rf = load(f.review);
  const beforeRow = e.rows[f.row]; const newText = rowText(f.after);
  if (JSON.stringify(beforeRow) !== JSON.stringify(f.after)) {
    if (sha(rowText(beforeRow)) !== rf.items[f.field].textHash) throw new Error('load-of-program rows[0] 이 리뷰한 문장과 다름');
    e.rows[f.row] = f.after;
    const basis = { en, url: f.url, source: f.url, evidenceId: f.evidenceId, translatedBy: MODEL_CLAUDE, translatedAt: TODAY, check: claudeCheck(f.check, en, newText) };
    replaceSentence(rf, f.field, newText, basis, '1차 Codex 재확인 틀림 + 2차 Claude 틀림');
    dirty.add(f.target); dirty.add(f.review);
    const L = R + 'structured-fixes.json'; const lg = load(L);
    lg.fixes = lg.fixes.filter((x) => x.field !== f.field);
    lg.fixes.push({ cat: f.cat, target: f.target, field: f.field, before: beforeRow, after: f.after, en, url: f.url, appliedOn: TODAY, check: claudeCheck(f.check, en, newText), round: 2 });
    dirty.add(L);
    log.push('A2 load-of-program rows[0] 교체');
  }
  PENDING.push({ field: `${f.target}#${f.field}`, ko: f.after, en, url: f.url, claudeCheck: f.check.note });
}

// ---------- B. 확인 필요 표시 ----------
const ROUND2 = { ranOn: '2026-12-10~11', source: 'docs/cross-check/round2/results/new-errors.json' };
const B = [
  { cat: 'ko', target: 'data/ko/sap.ui.layout.form.Form.json', review: R + 'ko/sap.ui.layout.form.Form.review.json', field: 'members.aggregation:layout', model: 'codex', human: '일부 틀림·과장',
    quote: 'Cardinality: 0..1.', claim: 'layout 어그리게이션을 반드시 지정해야 한다(공식은 Cardinality 0..1, 즉 선택)', url: 'https://ui5.sap.com/1.154.0/#/api/sap.ui.layout.form.Form', evidenceId: 'api:sap.ui.layout.form.Form#aggregation:layout' },
  { cat: 'recipes', target: 'data/recipes.json', review: R + 'recipes/recipes.review.json', field: 'message-list.answers[0].why', model: 'codex', human: '일부 틀림·과장',
    quote: 'It renders as a dialog with a Close button in the header on phones, and as a popover on tablets and higher resolution devices.', claim: 'MessagePopover 가 항상 팝오버로 보인다(공식은 폰에서는 대화상자, 태블릿 이상에서 팝오버)', url: 'https://ui5.sap.com/1.154.0/#/api/sap.m.MessagePopover', evidenceId: 'api:sap.m.MessagePopover' },
  { cat: 'abap-basics', target: 'data/abap/basics.json', review: R + 'abap-basics/basics.review.json', field: 'parameter-passing.notes[0]', model: 'claude', human: '일부 틀림·과장',
    quote: 'all actual parameters that are passed by reference are set to the value of the assigned formal parameter that the parameter was at when the program was terminated.', claim: '"오류 없이 끝나야만 전달" 은 값 전달(pass by value)에만 해당한다(참조 전달은 종료 시점 값이 그대로 반영됨)', url: 'https://help.sap.com/docs/abap-cloud/abap-keyword/pass-by-reference', evidenceId: 'rpage:44da83187c' },
  { cat: 'abap-basics', target: 'data/abap/basics.json', review: R + 'abap-basics/basics.review.json', field: 'select-order-distinct.syntax', model: null, human: '불확실',
    claim: 'ORDER BY 에 쉼표 없이 열 이름을 나열했다(공식 설명은 쉼표로 구분한 목록)' },
  { cat: 'abap-compare', target: 'data/abap/compare.json', review: R + 'abap-compare/compare.review.json', field: 'primary-vs-secondary-index.rows[2]', model: null, human: '불확실',
    claim: '"변경 때마다 갱신 비용" (2차가 낸 인용은 내부 테이블의 보조 인덱스 이야기라 이 문장과 직접 맞지 않음)' },
];
for (const b of B) {
  const rf = load(b.review); const it = rf.items[b.field];
  if (!it) throw new Error(`리뷰 항목 없음 ${b.field}`);
  if (it.round2) continue; // 이미 반영
  const wasStatus = it.status;
  it.round2 = { ...ROUND2, human: b.human, claim: b.claim, ...(b.quote ? { quote: b.quote, model: b.model } : {}), previousStatus: wasStatus };
  if (b.model) { // 틀림 의견으로 기록: 1차 판정은 round1 에 보존
    const old = it.reviews?.[b.model] ?? null;
    it.reviews ??= {};
    it.reviews[b.model] = { verdict: 'wrong', evidenceId: b.evidenceId, url: b.url, source: b.url, quote: b.quote, evidenceFound: true, fix: null, ranAt: '2026-12-10', model: b.model === 'codex' ? 'codex exec (ChatGPT 로그인 기본 모델)' : 'claude-sonnet (claude -p --model sonnet)', note: '2차 교차 검증(블라인드·주장 분해) 판정. 사람이 공식 원문으로 확인함', ...(old ? { round1: old } : {}) };
  }
  it.status = 'needs-check';
  it.statusReason = b.model ? `2차 교차 검증에서 틀림 의견: ${b.model} (${b.claim})` : `${it.statusReason ?? '확인 필요'} / 2차 교차 검증에서 오류 의심(사람 확인: ${b.human}) — ${b.claim}`;
  dirty.add(b.review);
  log.push(`B 확인 필요 표시 ${b.target.split('/').pop()}#${b.field} (${wasStatus} → needs-check)`);
}

// ---------- C. 제거 ----------
const cands = readJson(R2 + 'results/proposal-removal-candidates.json');
const REMOVED = 'docs/cross-check/removed.json'; const KEPT = 'docs/cross-check/removal-kept.json';
const removed = load(REMOVED); const kept = load(KEPT);
const doneKey = new Set(removed.items.map((r) => r.target + '#' + r.field + '|' + r.text));
const keptKey = new Set(kept.items.map((r) => r.target + '#' + r.field + '|' + r.text));
const idx = (f) => Number(f.match(/\[(\d+)\]/)[1]);
const REASON = '2차 교차 검증(블라인드·주장 분해·짧은 인용): 1차 확인 필요였고 Claude·Codex 두 모델 모두 공식 원문에서 근거를 확인하지 못함(틀렸다는 뜻이 아니라 공식 문서에 없다는 뜻)';
const toRemove = [];
for (const c of cands) {
  const k = c.target + '#' + c.field + '|' + c.text;
  const m = c.field.match(/^overview\.whenToUse\[(\d+)\]\.text$/);
  if (c.cat === 'ko' && m) { if (!doneKey.has(k)) toRemove.push({ ...c, idx: Number(m[1]) }); continue; }
  if (keptKey.has(k)) continue;
  const why = c.cat === 'ko' ? '앱이 반드시 쓰는 필드(한 줄 설명·언제 쓰나·본문·차이)라 뺄 수 없음' : '앱이 반드시 쓰는 필드(한 줄 설명·언제 쓰나·본문·차이)라 뺄 수 없음';
  kept.items.push({ cat: c.cat, target: c.target, field: c.field, text: c.text, reason: why, round: 2 });
  log.push(`C 남김(필수 칸) ${c.target.split('/').pop()}#${c.field}`);
  dirty.add(KEPT);
}
const byTarget = new Map();
for (const c of toRemove) (byTarget.get(c.target) ?? byTarget.set(c.target, []).get(c.target)).push(c);
const fixLedgers = [R + 'official-fix-translations.json', R + 'official-fixes.json'];
for (const [target, list] of byTarget) {
  const data = load(target); const arr = data.overview.whenToUse;
  const name = target.split('/').pop().replace(/\.json$/, '');
  const rp = `${R}ko/${name}.review.json`; const rf = load(rp);
  const gone = list.map((c) => c.idx).sort((a, b) => a - b);
  for (const c of list) {
    const cur = arr[c.idx]; const it = rf.items[c.field];
    if (cur?.text !== c.text || !it || it.text !== c.text || it.status !== 'needs-check') throw new Error(`제거 조건 불일치 ${target}#${c.field}`);
    removed.items.push({ cat: c.cat, target, field: c.field, text: c.text, removedOn: TODAY, reason: REASON, round: 2, round2: { claude2: c.claude2, codex2: c.codex2, notStated: c.notStated }, reviews: it.reviews, statusReason: it.statusReason, restore: { file: target, path: `overview.whenToUse[${c.idx}]`, value: cur }, rekeyed: true });
  }
  for (const i of [...gone].reverse()) arr.splice(i, 1);
  const shift = (j) => j - gone.filter((x) => x < j).length;
  const next = {};
  for (const [k, v] of Object.entries(rf.items)) {
    const m = k.match(/^overview\.whenToUse\[(\d+)\]\.text$/);
    if (!m) { next[k] = v; continue; }
    const j = Number(m[1]); if (gone.includes(j)) continue;
    next[`overview.whenToUse[${shift(j)}].text`] = v;
  }
  rf.items = next;
  for (const L of fixLedgers) { // 번역·교체 기록의 번호도 당긴다
    const lg = load(L); const re = (f) => { const m = f.match(/^overview\.whenToUse\[(\d+)\]\.text$/); return m ? (gone.includes(Number(m[1])) ? null : `overview.whenToUse[${shift(Number(m[1]))}].text`) : f; };
    if (lg.items) { const n = {}; for (const [key, v] of Object.entries(lg.items)) { const [t, f] = key.split('#'); const nf = t === target ? re(f) : f; if (nf !== null) n[nf === f ? key : `${t}#${nf}`] = v; } lg.items = n; }
    if (lg.fixes) lg.fixes = lg.fixes.flatMap((x) => { if (x.target !== target) return [x]; const nf = re(x.field); return nf === null ? [] : [{ ...x, field: nf }]; });
    dirty.add(L);
  }
  dirty.add(target); dirty.add(rp); dirty.add(REMOVED);
  log.push(`C 제거 ${name}: ${list.length}건`);
}
if (toRemove.length) removed.note = '재확인(공식 문서만) 후에도 공식 근거가 없어 화면 데이터에서 뺀 문장. restore.file/path/value 로 되돌릴 수 있다. scripts/remove-unsourced.mjs (1차), scripts/apply-cross-check-round2.mjs (2차, round: 2)';
if (kept.items.some((x) => x.round === 2)) kept.note = '재확인 후에도 근거가 없지만 필수 필드·코드·표라 뺄 수 없어 남긴 문장(보고용). round: 2 는 2차 교차 검증 제안에서 남긴 것';

// ---------- 집계(stats.json) 다시 세기 ----------
{
  const statsPath = R + 'stats.json'; const stats = load(statsPath); const by = stats.stats ?? stats;
  for (const d of readdirSync(R, { withFileTypes: true }).filter((x) => x.isDirectory())) {
    const s = by[d.name]; if (!s) continue;
    for (const k of ['cross-checked', 'needs-check', 'draft', 'ai-translation']) s[k] = 0; s.items = 0;
    for (const f of readdirSync(R + d.name).filter((x) => x.endsWith('.review.json'))) {
      const p = R + d.name + '/' + f; for (const it of Object.values(load(p).items)) { s[it.status] = (s[it.status] ?? 0) + 1; s.items++; }
    }
  }
  dirty.add(statsPath);
}

// ---------- Codex 뜻 검사(--codex-check) ----------
const pendingPath = R2 + 'codex-pending.json';
const prevPending = existsSync(pendingPath) ? readJson(pendingPath) : { items: [] };
for (const p of PENDING) p.codex = prevPending.items.find((x) => x.field === p.field)?.codex ?? null;
if (CODEX) {
  const dir = mkdtempSync(join(tmpdir(), 'round2-codex-'));
  let failures = 0;
  try {
    for (const p of PENDING) {
      if (p.codex?.verdict && p.codex.verdict !== 'error') continue;
      if (failures >= 2) { console.log('검사 중단: 연속 응답 없음(한도) → 남은 문장은 대기'); break; }
      const prompt = [
        'You are checking a Korean translation of an official SAP documentation passage. Use only the two texts below; do not run commands or read files.',
        'Answer "same" only if the Korean says exactly what the English says: nothing added, nothing left out, no change in meaning. API names and code identifiers must stay unchanged.',
        ...(p.field.includes('insert-db') ? ['Context: the English is one row of the sy-subrc table of the ABAP statement INSERT; its first token (4) is the sy-subrc value.'] : []),
        ...(p.field.includes('load-of-program') ? ['Context: the Korean is two table cells (left cell about LOAD-OF-PROGRAM, right cell about INITIALIZATION) that together translate the two English sentences in order.'] : []),
        'Reply with one JSON object only: {"verdict":"same"|"different","note":"<short reason in Korean>"}',
        '', `English: ${p.en}`, `Korean: ${Array.isArray(p.ko) ? p.ko.slice(1).join(' | ') : p.ko}`,
      ].join('\n');
      const out = join(dir, 'out.txt'); let r = null;
      try {
        rmSync(out, { force: true });
        execSync(`codex exec --skip-git-repo-check --ephemeral -s read-only -o "${out}" -`, { input: prompt, cwd: dir, stdio: ['pipe', 'ignore', 'ignore'], timeout: 300000 });
        const m = readFileSync(out, 'utf8').match(/\{[\s\S]*\}/); r = m ? JSON.parse(m[0]) : null;
      } catch { r = null; }
      if (!r || !['same', 'different'].includes(r.verdict)) { failures++; console.log(`검사 실패 ${p.field}: Codex 응답 없음 → 대기`); continue; }
      failures = 0;
      const res = { verdict: r.verdict, note: r.note, ranAt: new Date().toLocaleDateString('sv-SE'), model: 'codex exec (ChatGPT 로그인 기본 모델)', checkedKo: Array.isArray(p.ko) ? p.ko.slice(1).join(' | ') : p.ko };
      p.codex = res;
      const [target, field] = p.field.split('#'); const cat = target.includes('compare') ? 'abap-compare' : 'abap-basics';
      const rp = cat === 'abap-compare' ? R + 'abap-compare/compare.review.json' : R + 'abap-basics/basics.review.json';
      const ofix = load(rp).items[field].officialFix; ofix.check = { ...ofix.check, codex: res }; dirty.add(rp);
      const ledgerPath = cat === 'abap-compare' ? R + 'structured-fixes.json' : R + 'official-fixes.json';
      const fx = load(ledgerPath).fixes.find((x) => x.field === field && x.target === target); if (fx) { fx.check = { ...fx.check, codex: res }; dirty.add(ledgerPath); }
      if (cat === 'abap-basics') { const e = load(target).entries.find((x) => x.id === field.split('.')[0]); const n = e.notesOfficial?.[0]; if (n) { n.check = { ...n.check, codex: res }; dirty.add(target); } }
      log.push(`Codex 검사 ${field}: ${r.verdict} ${r.note ?? ''}`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

// ---------- Codex 대기 목록 ----------
const pendingDoc = {
  note: '2차 반영(2026-12-11)에서 교체한 새 번역 문장의 Codex 뜻 검사 대기 목록. Claude 는 영어 원문과 대조해 뜻이 같음을 확인했고(claudeCheck), Codex 주간 한도가 풀리는 2026-12-11 10:36(KST) 이후 번역문과 영어 원문의 뜻이 같은지 Codex 로 검사한다(1차와 같은 방식). 검사 결과는 official-fixes.json·structured-fixes.json·basics.json notesOfficial 의 check.codex 와 이 파일의 codex 칸에 적는다.',
  items: PENDING,
};

// ---------- 쓰기 ----------
if (!DRY) {
  for (const p of dirty) {
    const o = load(p);
    const indent = p === REMOVED || p === KEPT ? 1 : indentOf(p);
    writeFileSync(p, JSON.stringify(o, null, indent) + (hasNl(p) ? '\n' : ''));
  }
  writeFileSync(pendingPath, JSON.stringify(pendingDoc, null, 1) + '\n');
}
console.log(log.join('\n') || '바뀐 것 없음(이미 반영됨)', DRY ? '\n(--dry: 파일 안 고침)' : '');
