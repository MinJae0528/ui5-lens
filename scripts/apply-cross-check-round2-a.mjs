// 2차 교차 검증 최종 제안(2026-12-14 갱신) 반영. 운영자 승인 12-14.
//  A. 교체 3건: ABAP insert-db notes[0], load-of-program-vs-initialization rows[0], parameter-passing notes[0]
//     → 공식 원문(help.sap.com) 문장의 AI 번역. Codex 가 "same" 이라고 한 문장만 반영한다.
//  B. 새로 남은 1건(자동 번역 6a68aa9eb135299f)을 리뷰 파일에 확인 필요로 기록한다(나머지 4건은 1차 반영에서 표시됨).
// 사용: node scripts/apply-cross-check-round2-a.mjs  (CODEX_MODEL 로 검사 모델 지정, 기본 gpt-6-astra)
// 다시 돌리면 이미 반영한 항목은 건너뛴다.
import { readFileSync, writeFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const R = 'docs/cross-check/results/';
const TODAY = '2026-12-14';
const TRANSLATOR = 'claude-sonnet-5-5 (Claude Code, 작업자 세션)';
const CODEX_MODEL = process.env.CODEX_MODEL || 'gpt-6-astra';
if (!/^[\w.-]+$/.test(CODEX_MODEL)) throw new Error('CODEX_MODEL 형식 오류');
const sha = (s) => createHash('sha1').update(s, 'utf8').digest('hex').slice(0, 12);
const files = new Map();
const load = (p) => {
  if (!files.has(p)) { const raw = readFileSync(p, 'utf8'); files.set(p, { raw, data: JSON.parse(raw), dirty: false }); }
  return files.get(p).data;
};
const touch = (p) => { files.get(p).dirty = true; };

const INSERT_URL = 'https://help.sap.com/docs/abap-cloud/abap-keyword/insert-writable-obj';
const PARAM_URL = 'https://help.sap.com/docs/abap-cloud/abap-keywords/parameter-interface-of-procedures?locale=en-US&state=PRODUCTION&version=latest';
const LOAD_URL = 'https://help.sap.com/doc/saphelp_nw73ehp1/7.31.19/en-us/fc/eb2d67358411d1829f0000e829fbfe/content.htm';

const rowText = (row) => `${row[0]}: LOAD-OF-PROGRAM = ${row[1]} / INITIALIZATION = ${row[2]}`;
const FIXES = [
  {
    cat: 'abap-basics', target: 'data/abap/basics.json', review: R + 'abap-basics/basics.review.json', field: 'insert-db.notes[0]',
    url: INSERT_URL, evidenceId: 'page:782bbb4021', ledger: 'official-fixes.json',
    context: 'The English sentences are from the page about the ABAP statement INSERT. In the sy-subrc tables the leading number (4) is the sy-subrc value. The Korean may add only a short label saying which syntax variant each part is about.',
    en: [
      'These two variants insert a single row contained in a work area wa.',
      '4 The row specified in the work area in wa was not inserted, since a row with the same primary key or a unique secondary index already exists in the writable database object.',
      'This variant inserts the rows contained in an internal table itab.',
      'This variant of the statement INSERT can raise exceptions if an attempt is made to insert rows from the internal table for which there are already rows with the same key in the writable database object. If no exception is raised, the value of the system field sy-subrc is set as follows:',
      '4 The addition ACCEPTING DUPLICATE KEYS is specified and not all rows of the internal table were inserted, since a row with the same primary key or a unique secondary index already exists in the writable database object.',
    ],
    ko: '① 작업 영역 wa 에 담긴 한 줄을 삽입하는 두 가지 형식: sy-subrc 4 는 wa 에 지정한 줄이 삽입되지 않았다는 뜻입니다. 쓰기 가능한 데이터베이스 객체에 같은 기본 키 또는 유일한 보조 인덱스를 가진 줄이 이미 있기 때문입니다. ② 내부 테이블 itab 의 줄들을 삽입하는 형식(FROM TABLE): 쓰기 가능한 데이터베이스 객체에 같은 키를 가진 줄이 이미 있는 줄을 내부 테이블에서 삽입하려 하면 예외가 발생할 수 있습니다. 예외가 발생하지 않은 경우, sy-subrc 4 는 ACCEPTING DUPLICATE KEYS 추가 구문을 지정했고, 같은 기본 키 또는 유일한 보조 인덱스를 가진 줄이 이미 있어서 내부 테이블의 모든 줄이 삽입되지는 않았다는 뜻입니다.',
    wrongBy: ['codex', 'claude-round2', 'codex-round2'],
  },
  {
    cat: 'abap-compare', target: 'data/abap/compare.json', review: R + 'abap-compare/compare.review.json', field: 'load-of-program-vs-initialization.rows[0]',
    url: LOAD_URL, evidenceId: 'rpage:63cf7f7935', ledger: 'structured-fixes.json', row: 0,
    context: 'The Korean is two table cells that translate the English sentences in order: the first cell (LOAD-OF-PROGRAM) covers the first two sentences, the second cell (INITIALIZATION) covers the last two. "대상:" is only the table row label.',
    en: [
      'Directly after an executable program, a module pool, a function group or a subroutine pool has been loaded, a special processing block can be executed exactly once. This processing block is defined as an event block using the event keyword LOAD-OF-PROGRAM.',
      'When you run an executable program, it is controlled by a predefined process in the runtime environment.',
      'The runtime environment creates the INITIALIZATION event and calls the corresponding event block (if it has been defined in the ABAP program).',
    ],
    ko: ['대상',
      '실행 프로그램·모듈 풀·함수 그룹·서브루틴 풀이 로드된 직후, 특별한 처리 블록을 정확히 한 번 실행할 수 있습니다. 이 처리 블록은 이벤트 키워드 LOAD-OF-PROGRAM 을 사용해 이벤트 블록으로 정의합니다.',
      '실행 프로그램을 실행하면, 런타임 환경의 미리 정의된 절차가 그 프로그램을 제어합니다. 런타임 환경이 INITIALIZATION 이벤트를 만들고 해당 이벤트 블록을 호출합니다(ABAP 프로그램에 정의돼 있는 경우).'],
    wrongBy: ['codex', 'claude-round2', 'codex-round2'],
  },
  {
    cat: 'abap-basics', target: 'data/abap/basics.json', review: R + 'abap-basics/basics.review.json', field: 'parameter-passing.notes[0]',
    url: PARAM_URL, evidenceId: 'rpage:44da83187c', ledger: 'official-fixes.json',
    context: 'The first two sentences are from the "Pass by value" paragraph, the third is from the notes on "pass by reference" of the same page about ABAP procedure parameters.',
    en: [
      'In the case of pass by value, a type-compliant local data object is created as a copy of the actual parameter for the formal parameter.',
      'A changed formal parameter is only passed to the actual parameter if the procedure is completed without errors.',
      'If a procedure is terminated because of an error, that is, if it is terminated for a reason other than reaching its last statement or RETURN, EXIT, or CHECK, all actual parameters that are passed by reference are set to the value of the assigned formal parameter that the parameter was at when the program was terminated.',
    ],
    ko: '값 전달(pass by value)에서는 실제 파라미터의 복사본인, 타입이 호환되는 로컬 데이터 객체가 형식 파라미터용으로 만들어집니다. 바뀐 형식 파라미터는 프로시저가 오류 없이 끝나야만 실제 파라미터에 전달됩니다. 프로시저가 오류 때문에 종료되면, 즉 마지막 문장에 도달하거나 RETURN, EXIT, CHECK 에 의한 것이 아닌 다른 이유로 종료되면, 참조로 전달(pass by reference)된 모든 실제 파라미터는 배정된 형식 파라미터가 프로그램 종료 시점에 가지고 있던 값으로 설정됩니다.',
    wrongBy: ['claude-round2', 'codex-round2'],
  },
];

// ---------- Codex 뜻 검사 ----------
const dir = mkdtempSync(join(tmpdir(), 'round2a-codex-'));
function codexCheck(f, ko) {
  const prompt = [
    'You are checking a Korean translation of official SAP documentation. Use only the texts below; do not run commands or read files.',
    'Answer "same" only if the Korean says exactly what the English says: nothing added, nothing left out, no change in meaning or scope. API names and code identifiers must stay unchanged.',
    `Context: ${f.context}`,
    'Reply with one JSON object only: {"verdict":"same"|"different","note":"<short reason in Korean>"}',
    '', `English: ${f.en.join(' ')}`, `Korean: ${ko}`,
  ].join('\n');
  const out = join(dir, 'out.txt');
  rmSync(out, { force: true });
  try {
    execSync(`codex exec -m ${CODEX_MODEL} --skip-git-repo-check --ephemeral -s read-only -o "${out}" -`, { input: prompt, cwd: dir, stdio: ['pipe', 'ignore', 'ignore'], timeout: 300000 });
    const r = JSON.parse(readFileSync(out, 'utf8').match(/\{[\s\S]*\}/)[0]);
    return ['same', 'different'].includes(r.verdict) ? { verdict: r.verdict, note: r.note, ranAt: TODAY, model: `codex exec -m ${CODEX_MODEL}`, checkedKo: ko, checkedEn: f.en.join(' ') } : null;
  } catch { return null; }
}

// ---------- A. 교체 ----------
let failed = 0;
for (const f of FIXES) {
  const data = load(f.target); const rf = load(f.review);
  const [entryId] = f.field.split('.');
  const e = data.entries.find((x) => x.id === entryId); const it = rf.items[f.field];
  const isRow = f.row !== undefined;
  const newText = isRow ? rowText(f.ko) : f.ko;
  if (it.text === newText) { console.log(`건너뜀(이미 반영) ${f.field}`); continue; }
  const before = isRow ? e.rows[f.row] : e.notes[0];
  if (sha(isRow ? rowText(before) : before) !== it.textHash) throw new Error(`${f.field}: 데이터가 리뷰한 문장과 다름`);
  const codex = codexCheck(f, isRow ? f.ko.slice(1).join(' | ') : f.ko);
  if (codex?.verdict !== 'same') { failed++; console.log(`반영 안 함 ${f.field}: Codex ${codex ? `${codex.verdict} ${codex.note}` : '응답 없음'}`); continue; }

  const en = f.en.join(' ');
  const basis = { en, url: f.url, source: f.url, evidenceId: f.evidenceId, translatedBy: TRANSLATOR, translatedAt: TODAY, check: { codex } };
  const { text, textHash, status, statusReason, reviews, officialFix, replacedFrom, round2 } = it;
  rf.items[f.field] = {
    ...it, text: newText, textHash: sha(newText), reviews: {}, status: 'ai-translation',
    statusReason: '2차 교차 검증 최종 결과에 따라 공식 원문의 AI 번역으로 교체함. Codex 뜻 검사 같음. 새 문장은 아직 교차 검증 전',
    officialFix: basis, replacedFrom: { text, textHash, status, statusReason, reviews, officialFix, replacedFrom, round2 },
  };
  delete rf.items[f.field].round2;
  touch(f.review);
  if (isRow) e.rows[f.row] = f.ko;
  else {
    e.notes[0] = f.ko;
    e.notesOfficial[0] = { ...basis, kind: 'AI 번역(공식 원문)', replacedBecause: '2차 교차 검증 최종 결과(2026-12-14): 두 모델 틀림 + 공식 원문 확인' };
  }
  touch(f.target);
  const L = R + f.ledger; const lg = load(L);
  lg.fixes.push({ cat: f.cat, target: f.target, field: f.field, before, after: f.ko, beforeTextHash: sha(isRow ? rowText(before) : before), afterTextHash: sha(newText), en, url: f.url, source: f.url, wrongBy: f.wrongBy, translatedBy: TRANSLATOR, translatedAt: TODAY, appliedOn: TODAY, check: { codex }, round: 3 });
  touch(L);
  console.log(`교체 ${f.field}: Codex same`);
}
rmSync(dir, { recursive: true, force: true });

// ---------- B. 자동 번역 1건 확인 필요 ----------
{
  const p = R + 'mt-sample/ko.review.json'; const it = load(p).items['6a68aa9eb135299f'];
  if (!it.round2) {
    const claim = '"Destroys all the items" 를 "모든 항목을 제거합니다"로 옮김. UI5 에서 destroy 는 객체까지 없앤다';
    it.round2 = { ranOn: '2026-12-10~14', source: 'docs/cross-check/round2/README.md 5절 B', claim, previousStatus: it.status };
    it.status = 'needs-check';
    it.statusReason = `2차 교차 검증에서 틀림 의견: ${claim}`;
    touch(p);
    console.log('확인 필요 표시 mt-sample 6a68aa9eb135299f');
  }
}

// ---------- 집계 다시 세기 ----------
{
  const p = R + 'stats.json'; const stats = load(p); const by = stats.stats ?? stats;
  for (const d of readdirSync(R, { withFileTypes: true }).filter((x) => x.isDirectory())) {
    const s = by[d.name]; if (!s) continue;
    const before = JSON.stringify(s);
    for (const k of ['cross-checked', 'needs-check', 'draft', 'ai-translation']) s[k] = 0; s.items = 0;
    for (const f of readdirSync(R + d.name).filter((x) => x.endsWith('.review.json'))) {
      for (const it of Object.values(load(R + d.name + '/' + f).items)) { s[it.status] = (s[it.status] ?? 0) + 1; s.items++; }
    }
    if (JSON.stringify(s) !== before) { touch(p); console.log(`stats ${d.name}: ${before} → ${JSON.stringify(s)}`); }
  }
}

for (const [p, { raw, data, dirty }] of files) {
  if (!dirty) continue;
  const indent = raw.match(/^[{[]\r?\n( +)/)?.[1].length ?? 2;
  const out = JSON.stringify(data, null, indent) + (/\n$/.test(raw) ? '\n' : '');
  writeFileSync(p, raw.includes('\r\n') ? out.replace(/\n/g, '\r\n') : out);
}
if (failed) process.exitCode = 1;
