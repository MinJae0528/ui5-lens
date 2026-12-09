// 재확인 묶음을 Codex 로 판정한다. 사용: node docs/cross-check/recheck/run.mjs [동시실행수] [범주쉼표목록]
// 판정 규칙·출력 모양은 1단계(docs/cross-check/runner/runner.mjs)와 같다. out/codex/<묶음>.json 이 있으면 건너뛰어 이어 돌릴 수 있다.
// Gemini 는 한도 소진이라 쓰지 않는다.
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync, unlinkSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { RUN, readJson } from './common.mjs';
const CONC = Number(process.argv[2] ?? 3); const CAT = process.argv[3];
const items = new Map(readJson(join(RUN, 'items.json')).map((i) => [i.id, i]));
const evidence = readJson(join(RUN, 'evidence.json'));
let batches = readJson(join(RUN, 'batches.json'));
if (CAT) batches = batches.filter((b) => CAT.split(',').includes(b.cat));
const OUT = join(RUN, 'out', 'codex'); mkdirSync(OUT, { recursive: true }); mkdirSync(join(RUN, 'tmp'), { recursive: true });
const LOG = join(RUN, 'usage-codex.jsonl');
const SCHEMA = { type: 'object', additionalProperties: false, required: ['items'], properties: { items: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'verdict', 'evidence_id', 'quote', 'fix'], properties: {
  id: { type: 'string' }, verdict: { type: 'string', enum: ['correct', 'wrong', 'no_evidence'] }, evidence_id: { type: ['string', 'null'] }, quote: { type: ['string', 'null'] }, fix: { type: ['string', 'null'] } } } } } };
writeFileSync(join(RUN, 'schema.json'), JSON.stringify(SCHEMA));
const CODEX_JS = process.env.CODEX_JS ?? 'C:/Users/yangm/AppData/Roaming/npm/node_modules/@openai/codex/bin/codex.js';

function prompt(b) {
  const head = `You are an independent fact-checker. Other reviewers check the same items separately; you will not see their answers.
Check each Korean statement below ONLY against the OFFICIAL SAP evidence texts given here (excerpts of ui5.sap.com API reference / documentation topics and help.sap.com pages, including pages linked from them).
Rules:
- Do NOT use your own memory or any other source. Do NOT run commands, read files or browse. Everything you may use is in this message.
- verdict "correct": the evidence explicitly supports the statement (for code: the evidence shows that syntax/usage is valid).
- verdict "wrong": the evidence contradicts the statement (or a clear part of it).
- verdict "no_evidence": the evidence neither supports nor contradicts it (e.g. usage tips, opinions, classroom details not in the evidence). Search ALL evidence texts before answering no_evidence.
- evidence_id: the [E..] id you relied on (null for no_evidence).
- quote: copy an EXACT contiguous English passage (10-300 characters) from that evidence text that supports or contradicts the statement. It is checked by string matching, so copy it character-for-character. null for no_evidence.
- fix: for "wrong" only, a corrected Korean sentence; otherwise null.
- Return one result per item id, in JSON: {"items":[{"id","verdict","evidence_id","quote","fix"}]}. Output JSON only.
`;
  const ev = b.ev.map((id, n) => `[E${n + 1}] (${evidence[id].url})\n${evidence[id].text}`).join('\n\n');
  const evNo = new Map(b.ev.map((id, n) => [id, 'E' + (n + 1)]));
  const its = b.items.map((id, n) => { const it = items.get(id); return `[I${n + 1}] (${it.context ?? it.group}; related evidence: ${it.ev.map((e) => evNo.get(e)).filter(Boolean).join(', ')})${it.kind === 'code' ? ' [code]' : ''}\n${it.text}`; }).join('\n\n');
  return `${head}\n=== OFFICIAL EVIDENCE ===\n${ev}\n\n=== ITEMS TO CHECK (use ids I1, I2, ...) ===\n${its}\n`;
}
function run(cmd, args, input, timeoutMs) {
  return new Promise((res) => {
    const p = spawn(cmd, args, { shell: false, windowsHide: true, cwd: join(RUN, 'tmp') });
    let out = '', err = ''; const t = setTimeout(() => { p.kill(); err += '\nTIMEOUT'; }, timeoutMs);
    p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => { clearTimeout(t); res({ code, out, err }); });
    p.on('error', (e) => { clearTimeout(t); res({ code: -1, out, err: String(e) }); });
    p.stdin.end(input);
  });
}
let i = 0, ok = 0, fail = 0, delay = 0;
const todo = batches.filter((b) => !existsSync(join(OUT, b.id + '.json')));
console.log('codex todo', todo.length, 'of', batches.length);
async function worker() {
  while (i < todo.length) {
    const b = todo[i++]; const text = prompt(b);
    for (let attempt = 1; attempt <= 3; attempt++) {
      if (delay) await new Promise((r) => setTimeout(r, delay));
      const t0 = Date.now(); const outF = join(RUN, 'tmp', b.id + '.codex.json');
      const r = await run(process.execPath, [CODEX_JS, 'exec', '--skip-git-repo-check', '--ephemeral', '-s', 'read-only', '-C', join(RUN, 'tmp'), '--output-schema', join(RUN, 'schema.json'), '-o', outF, '--json', '-'], text, 20 * 60e3);
      let parsed = null; if (existsSync(outF)) { try { parsed = JSON.parse(readFileSync(outF, 'utf8')); } catch {} unlinkSync(outF); }
      const m = [...r.out.matchAll(/"usage":(\{[^}]*\})/g)].pop(); const usage = m ? JSON.parse(m[1]) : null;
      const good = parsed && Array.isArray(parsed.items) && parsed.items.length > 0;
      appendFileSync(LOG, JSON.stringify({ batch: b.id, attempt, ms: Date.now() - t0, code: r.code, good, items: b.items.length, promptChars: text.length, usage, err: good ? undefined : (r.err || '').slice(-300) + ' | ' + (r.out || '').slice(-300) }) + '\n');
      if (good) {
        const res = parsed.items.map((x) => ({ ...x, itemId: b.items[Number(String(x.id).replace(/\D/g, '')) - 1] ?? null, evidenceKey: x.evidence_id ? (b.ev[Number(String(x.evidence_id).replace(/\D/g, '')) - 1] ?? null) : null }));
        writeFileSync(join(OUT, b.id + '.json'), JSON.stringify({ batch: b.id, model: 'codex', ranAt: new Date().toISOString(), ms: Date.now() - t0, usage, results: res }));
        ok++; process.stdout.write(`+${b.id} `); break;
      }
      if (/usage limit|rate.?limit|quota|429/i.test(r.err + String(r.out).slice(0, 3000))) { delay = Math.min((delay || 30e3) * 2, 10 * 60e3); appendFileSync(LOG, JSON.stringify({ note: 'rate-limit suspected', delay }) + '\n'); }
      if (attempt === 3) { fail++; process.stdout.write(`!${b.id} `); }
    }
  }
}
await Promise.all(Array.from({ length: CONC }, worker));
console.log(`\ncodex done ok=${ok} fail=${fail}`);
