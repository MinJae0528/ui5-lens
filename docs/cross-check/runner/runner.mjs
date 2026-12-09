// 사용: node runner.mjs <codex|claude|gemini> [동시실행수] [범주필터]
// 묶음마다 프롬프트를 만들어 모델을 독립 호출, out/<model>/<batch>.json 에 저장. 이미 있으면 건너뜀(이어 돌리기).
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync, unlinkSync } from 'node:fs';
import { spawn } from 'node:child_process';
const RUN = new URL('.', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
const model = process.argv[2]; const CONC = Number(process.argv[3] ?? 3); const CAT = process.argv[4];
const items = new Map(JSON.parse(readFileSync(RUN + 'items.json', 'utf8')).map((i) => [i.id, i]));
const evidence = JSON.parse(readFileSync(RUN + 'evidence.json', 'utf8'));
let batches = JSON.parse(readFileSync(RUN + 'batches.json', 'utf8'));
if (CAT) batches = batches.filter((b) => CAT.split(',').includes(b.cat));
const OUT = RUN + 'out/' + model + '/'; mkdirSync(OUT, { recursive: true }); mkdirSync(RUN + 'tmp', { recursive: true });
const LOG = RUN + 'usage-' + model + '.jsonl';
const SCHEMA = { type: 'object', additionalProperties: false, required: ['items'], properties: { items: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'verdict', 'evidence_id', 'quote', 'fix'], properties: {
  id: { type: 'string' }, verdict: { type: 'string', enum: ['correct', 'wrong', 'no_evidence'] }, evidence_id: { type: ['string', 'null'] }, quote: { type: ['string', 'null'] }, fix: { type: ['string', 'null'] } } } } } };
writeFileSync(RUN + 'schema.json', JSON.stringify(SCHEMA));

function prompt(b) {
  const isMt = b.cat === 'mt-sample';
  const head = `You are an independent fact-checker. Other reviewers check the same items separately; you will not see their answers.
Check each Korean statement below ONLY against the OFFICIAL SAP evidence texts given here (excerpts of ui5.sap.com API reference / documentation and help.sap.com pages).
Rules:
- Do NOT use your own memory or any other source. Do NOT run commands, read files or browse. Everything you may use is in this message.
- verdict "correct": the evidence explicitly supports the statement (for code: the evidence shows that syntax/usage is valid).
- verdict "wrong": the evidence contradicts the statement (or a clear part of it).
- verdict "no_evidence": the evidence neither supports nor contradicts it (e.g. usage tips, opinions, classroom details not in the evidence).
- evidence_id: the [E..] id you relied on (null for no_evidence).
- quote: copy an EXACT contiguous English passage (10-300 characters) from that evidence text that supports or contradicts the statement. It is checked by string matching, so copy it character-for-character. null for no_evidence.
- fix: for "wrong" only, a corrected Korean sentence; otherwise null.
${isMt ? '- These items are Korean TRANSLATIONS of the given English official sentence. "correct" = the Korean faithfully conveys the English meaning (minor wording differences are fine); "wrong" = meaning is changed, missing a key part, or mistranslated; quote = the English sentence (or the relevant part).\n' : ''}- Return one result per item id, in JSON: {"items":[{"id","verdict","evidence_id","quote","fix"}]}. Output JSON only.
`;
  const ev = b.ev.map((id, n) => `[E${n + 1}] (${evidence[id].url})\n${evidence[id].text}`).join('\n\n');
  const evNo = new Map(b.ev.map((id, n) => [id, 'E' + (n + 1)]));
  const its = b.items.map((id, n) => { const it = items.get(id); return `[I${n + 1}] (${it.context ?? it.group}; related evidence: ${it.ev.map((e) => evNo.get(e)).join(', ')})${it.kind === 'code' ? ' [code]' : ''}\n${it.text}`; }).join('\n\n');
  return `${head}\n=== OFFICIAL EVIDENCE ===\n${ev}\n\n=== ITEMS TO CHECK (use ids I1, I2, ...) ===\n${its}\n`;
}

function run(cmd, args, input, timeoutMs) {
  return new Promise((res) => {
    const p = spawn(cmd, args, { shell: false, windowsHide: true, cwd: RUN + 'tmp' });
    let out = '', err = ''; const t = setTimeout(() => { p.kill(); err += '\nTIMEOUT'; }, timeoutMs);
    p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => { clearTimeout(t); res({ code, out, err }); });
    p.on('error', (e) => { clearTimeout(t); res({ code: -1, out, err: String(e) }); });
    if (input != null) p.stdin.end(input); else p.stdin.end();
  });
}
const exe = (n) => process.platform === 'win32' ? n + '.cmd' : n;

async function callModel(b, text) {
  const t0 = Date.now(); let r, parsed = null, usage = null;
  if (model === 'codex') {
    const outF = RUN + 'tmp/' + b.id + '.codex.json';
    r = await run(process.execPath, ['C:/Users/yangm/AppData/Roaming/npm/node_modules/@openai/codex/bin/codex.js', 'exec', '--skip-git-repo-check', '--ephemeral', '-s', 'read-only', '-C', RUN + 'tmp', '--output-schema', RUN + 'schema.json', '-o', outF, '--json', '-'], text, 20 * 60e3);
    if (existsSync(outF)) { try { parsed = JSON.parse(readFileSync(outF, 'utf8')); } catch {} unlinkSync(outF); }
    const m = [...r.out.matchAll(/"usage":(\{[^}]*\})/g)].pop(); if (m) usage = JSON.parse(m[1]);
  } else if (model === 'claude') {
    r = await run('claude', ['-p', '--model', 'sonnet', '--output-format', 'json', '--tools', '', '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence',
      '--system-prompt', 'You are a strict, independent fact-checker. Output only JSON.', '--json-schema', JSON.stringify(SCHEMA)], text, 20 * 60e3);
    try { const j = JSON.parse(r.out); usage = { ...j.usage, cost_usd: j.total_cost_usd, model: Object.keys(j.modelUsage || {}).join(',') }; parsed = j.structured_output ?? JSON.parse(String(j.result).replace(/^```json\s*|\s*```$/g, '')); } catch {}
  } else if (model === 'gemini') {
    const pf = RUN + 'tmp/' + b.id + '.prompt.md'; writeFileSync(pf, text);
    const short = `Read the file ${pf.replace(/\//g, '\\')} (it contains the full task: official evidence and items). Follow its instructions exactly. Do not read any other file and do not browse. Output only the JSON object.`;
    r = await run('agy', ['-p', short, '--model', 'gemini-4-hydrogen-high', '--output-format', 'json', '--json-schema', RUN + 'schema.json', '--print-timeout', '1200s', '--settings', JSON.stringify({ permissions: { allow: ['view_file(*)'] } })], null, 22 * 60e3);
    try { const j = JSON.parse(r.out); usage = { ...j.usage, duration: j.duration_seconds, turns: j.num_turns }; const resp = String(j.response).trim().replace(/^```json\s*|\s*```$/g, ''); parsed = JSON.parse(resp.slice(resp.indexOf('{'), resp.lastIndexOf('}') + 1)); } catch {}
  }
  return { r, parsed, usage, ms: Date.now() - t0 };
}

let i = 0, ok = 0, fail = 0;
const todo = batches.filter((b) => !existsSync(OUT + b.id + '.json'));
console.log(model, 'todo', todo.length, 'of', batches.length);
let delay = 0;
async function worker() {
  while (i < todo.length) {
    const b = todo[i++]; const text = prompt(b);
    for (let attempt = 1; attempt <= 3; attempt++) {
      if (delay) await new Promise((r) => setTimeout(r, delay));
      const { r, parsed, usage, ms } = await callModel(b, text);
      const good = parsed && Array.isArray(parsed.items) && parsed.items.length > 0;
      appendFileSync(LOG, JSON.stringify({ batch: b.id, attempt, ms, code: r.code, good, items: b.items.length, promptChars: text.length, usage, err: good ? undefined : (r.err || '').slice(-400) + ' | ' + (r.out || '').slice(-300) }) + '\n');
      if (good) {
        const map = b.items; // I<n> -> item id
        const res = parsed.items.map((x) => ({ ...x, itemId: map[Number(String(x.id).replace(/\D/g, '')) - 1] ?? null }));
        const evMap = b.ev; // E<n> -> evidence id
        for (const x of res) x.evidenceKey = x.evidence_id ? (evMap[Number(String(x.evidence_id).replace(/\D/g, '')) - 1] ?? null) : null;
        writeFileSync(OUT + b.id + '.json', JSON.stringify({ batch: b.id, model, ranAt: new Date().toISOString(), ms, usage, results: res }));
        ok++; process.stdout.write(`+${b.id}(${Math.round(ms / 1000)}s) `); break;
      }
      const limited = /rate.?limit|quota|429|resource.?exhausted|usage limit/i.test(r.err) || /rate.?limit|quota exceeded|429|RESOURCE_EXHAUSTED|usage limit/i.test(String(r.out).slice(0, 2000));
      writeFileSync(RUN + 'tmp/' + b.id + '.' + model + '.raw.txt', r.out + '\n---ERR---\n' + r.err);
      if (limited) { delay = Math.min((delay || 30e3) * 2, 10 * 60e3); appendFileSync(LOG, JSON.stringify({ note: 'rate-limit suspected, delay ms', delay }) + '\n'); }
      if (attempt === 3) { fail++; process.stdout.write(`!${b.id} `); }
    }
  }
}
await Promise.all(Array.from({ length: CONC }, worker));
console.log(`\n${model} done ok=${ok} fail=${fail}`);
