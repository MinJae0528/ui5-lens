// 사용: node runner2.mjs <codex|claude> [동시실행수] [범주,범주]
// 2차 방식: 블라인드(1차 판정 안 보여 줌) + 주장 분해 + 짧은 원문 인용(≤240자) 필수 + "오류를 찾아라" 관점.
// 묶음마다 out/<model>/<batch>.json 저장. 이미 있으면 건너뜀(이어하기). 한도에 걸리면 즉시 멈추고 stopped.txt 를 남긴다.
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync, unlinkSync } from 'node:fs';
import { spawn } from 'node:child_process';
const RUN = (process.env.LOCALAPPDATA.split('\\').join('/')) + '/ui5-lens-cache/cross-check-run2/';
const model = process.argv[2]; const CONC = Number(process.argv[3] ?? 3); const CAT = process.argv[4];
const items = new Map(JSON.parse(readFileSync(RUN + 'items.json', 'utf8')).map((i) => [i.id, i]));
const evidence = JSON.parse(readFileSync(RUN + 'evidence.json', 'utf8'));
let batches = JSON.parse(readFileSync(RUN + 'batches.json', 'utf8'));
if (CAT) { const order = CAT.split(','); batches = batches.filter((b) => order.includes(b.cat)).sort((a, b) => order.indexOf(a.cat) - order.indexOf(b.cat)); }
const OUT = RUN + 'out/' + model + '/'; mkdirSync(OUT, { recursive: true }); mkdirSync(RUN + 'tmp', { recursive: true });
const LOG = RUN + 'usage-' + model + '.jsonl';
const S = (extra) => ({ type: 'object', additionalProperties: false, ...extra });
const SCHEMA = S({ required: ['items'], properties: { items: { type: 'array', items: S({ required: ['id', 'claims', 'overall', 'note'], properties: {
  id: { type: 'string' },
  claims: { type: 'array', items: S({ required: ['claim', 'label', 'evidence_id', 'quote'], properties: {
    claim: { type: 'string' }, label: { type: 'string', enum: ['supported', 'contradicted', 'not_stated'] }, evidence_id: { type: ['string', 'null'] }, quote: { type: ['string', 'null'] } } }) },
  overall: { type: 'string', enum: ['ok', 'error', 'unverifiable'] }, note: { type: ['string', 'null'] } } }) } } });
writeFileSync(RUN + 'schema.json', JSON.stringify(SCHEMA));

function prompt(b) {
  const isMt = b.cat === 'mt-sample';
  const head = `You are a skeptical red-team reviewer. The Korean statements below were written by an AI and MAY contain errors. Your job is to find errors, using ONLY the OFFICIAL SAP texts in this message (ui5.sap.com API reference/docs, help.sap.com). Do not use memory, tools, files or the web.
For EACH item:
1. Split the Korean statement into 1-4 atomic factual claims (write each claim in English).
2. For each claim give a label and a quote:
   - "supported": an official text says the same thing. quote = an EXACT contiguous passage copied character-for-character from one evidence text, 8-240 characters (short; the single sentence or clause that carries the fact, never a whole paragraph). evidence_id = its [E..] id.
   - "contradicted": an official text says something different. quote = the exact official passage that conflicts.
   - "not_stated": the official texts do not say it (usage advice, extra detail, wider or narrower than the source). quote = null, evidence_id = null.
   Be strict about scope words (only/always/all/one/first/default), numbers, names and direction (left/right, before/after).
3. overall: "ok" = every claim supported; "error" = at least one claim contradicted; "unverifiable" = no contradiction but at least one claim not_stated.
${isMt ? 'These items are Korean TRANSLATIONS of an official English sentence. Claims = the meaning parts of the ENGLISH sentence. supported = the Korean conveys that part faithfully; contradicted = the Korean changes the meaning of that part; not_stated = the Korean omits that part or adds something not in the English. quote = the English fragment.\n' : ''}Quotes are checked by exact string matching against the evidence, so copy exactly. note: for "error" give a one-line corrected Korean sentence; otherwise null.
Return JSON only: {"items":[{"id","claims":[{"claim","label","evidence_id","quote"}],"overall","note"}]}.
`;
  const ev = b.ev.map((id, n) => `[E${n + 1}] (${evidence[id].url})\n${evidence[id].text}`).join('\n\n');
  const evNo = new Map(b.ev.map((id, n) => [id, 'E' + (n + 1)]));
  const its = b.items.map((id, n) => { const it = items.get(id); return `[I${n + 1}] (${it.context ?? it.group}; may rely on: ${it.ev.map((e) => evNo.get(e)).filter(Boolean).join(', ')})${it.kind === 'code' ? ' [code]' : ''}\n${it.text}`; }).join('\n\n');
  return `${head}\n=== OFFICIAL EVIDENCE ===\n${ev}\n\n=== ITEMS (ids I1, I2, ...) ===\n${its}\n`;
}
function run(cmd, args, input, timeoutMs) {
  return new Promise((res) => {
    const p = spawn(cmd, args, { shell: false, windowsHide: true, cwd: RUN + 'tmp' });
    let out = '', err = ''; const t = setTimeout(() => { p.kill(); err += '\nTIMEOUT'; }, timeoutMs);
    p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => { clearTimeout(t); res({ code, out, err }); });
    p.on('error', (e) => { clearTimeout(t); res({ code: -1, out, err: String(e) }); });
    p.stdin.end(input ?? '');
  });
}
async function callModel(b, text) {
  const t0 = Date.now(); let r, parsed = null, usage = null;
  if (model === 'codex') {
    const outF = RUN + 'tmp/' + b.id + '.codex.json';
    r = await run(process.execPath, ['C:/Users/yangm/AppData/Roaming/npm/node_modules/@openai/codex/bin/codex.js', 'exec', '--skip-git-repo-check', '--ephemeral', '-s', 'read-only', '-C', RUN + 'tmp', '--output-schema', RUN + 'schema.json', '-o', outF, '--json', '-'], text, 25 * 60e3);
    if (existsSync(outF)) { try { parsed = JSON.parse(readFileSync(outF, 'utf8')); } catch {} unlinkSync(outF); }
    const m = [...r.out.matchAll(/"usage":(\{[^}]*\})/g)].pop(); if (m) usage = JSON.parse(m[1]);
  } else {
    r = await run('claude', ['-p', '--model', 'sonnet', '--output-format', 'json', '--tools', '', '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence',
      '--system-prompt', 'You are a skeptical, independent fact-checker. Output only JSON.', '--json-schema', JSON.stringify(SCHEMA)], text, 25 * 60e3);
    try { const j = JSON.parse(r.out); usage = { ...j.usage, cost_usd: j.total_cost_usd }; parsed = j.structured_output ?? JSON.parse(String(j.result).replace(/^```json\s*|\s*```$/g, '')); } catch {}
  }
  return { r, parsed, usage, ms: Date.now() - t0 };
}
let i = 0, ok = 0, fail = 0, stop = false;
const todo = batches.filter((b) => !existsSync(OUT + b.id + '.json'));
console.log(model, 'todo', todo.length, 'of', batches.length);
async function worker() {
  while (i < todo.length && !stop) {
    const b = todo[i++]; const text = prompt(b);
    for (let attempt = 1; attempt <= 2 && !stop; attempt++) {
      const { r, parsed, usage, ms } = await callModel(b, text);
      const good = parsed && Array.isArray(parsed.items) && parsed.items.length > 0;
      appendFileSync(LOG, JSON.stringify({ batch: b.id, attempt, ms, code: r.code, good, items: b.items.length, promptChars: text.length, usage, err: good ? undefined : (r.err || '').slice(-400) + ' | ' + (r.out || '').slice(-300) }) + '\n');
      if (good) {
        const res = parsed.items.map((x) => ({ ...x, itemId: b.items[Number(String(x.id).replace(/\D/g, '')) - 1] ?? null }));
        for (const x of res) for (const c of x.claims ?? []) c.evidenceKey = c.evidence_id ? (b.ev[Number(String(c.evidence_id).replace(/\D/g, '')) - 1] ?? null) : null;
        writeFileSync(OUT + b.id + '.json', JSON.stringify({ batch: b.id, model, ranAt: new Date().toISOString(), ms, usage, results: res }));
        ok++; process.stdout.write(`+${b.id}(${Math.round(ms / 1000)}s) `); break;
      }
      writeFileSync(RUN + 'tmp/' + b.id + '.' + model + '.raw.txt', r.out + '\n---ERR---\n' + r.err);
      const all = (r.err + '\n' + r.out).slice(0, 4000);
      if (/usage limit|rate.?limit|quota|429|resource.?exhausted|try again at|hit your limit/i.test(all)) { stop = true; writeFileSync(RUN + 'stopped-' + model + '.txt', `한도 의심으로 중단 ${new Date().toISOString()} at ${b.id}\n${all.slice(0, 600)}`); process.stdout.write(`\nSTOP(limit) at ${b.id}\n`); break; }
      if (attempt === 2) { fail++; process.stdout.write(`!${b.id} `); }
    }
  }
}
await Promise.all(Array.from({ length: CONC }, worker));
console.log(`\n${model} done ok=${ok} fail=${fail} stopped=${stop}`);
