import { readFileSync, writeFileSync } from 'node:fs';
const D = process.env.LOCALAPPDATA.split(String.fromCharCode(92)).join('/') + '/ui5-lens-cache/cross-check-run2/';
const rows = JSON.parse(readFileSync(D + 'rows.json')); const items = Object.fromEntries(JSON.parse(readFileSync(D + 'items.json')).map((i) => [i.id, i])); const ev = JSON.parse(readFileSync(D + 'evidence.json'));
function mul(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r = mul(1211); const pick = (a, n) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
const weak = rows.filter((x) => x.status1 === 'cross-checked' && (x.cat === 'ko' || x.cat === 'recipes') && x.claude2 && x.codex2 && !(x.claude2.verdict === 'ok' && x.codex2.verdict === 'ok') && x.claude2.verdict !== 'error' && x.codex2.verdict !== 'error');
const okok = rows.filter((x) => x.claude2?.verdict === 'ok' && x.codex2?.verdict === 'ok');
console.log('weak total', weak.length, 'okok', okok.length);
const w = pick(weak, 20), o = pick(okok, 10);
writeFileSync(D + 'sample-ids.json', JSON.stringify({ weak: w.map((x) => x.id), okok: o.map((x) => x.id) }));
const show = (x, k) => { console.log(`\n#${k} [${x.cat}] ${x.field} c2=${x.claude2.verdict} x2=${x.codex2.verdict}\n KO: ${x.text.slice(0, 200)}`); for (const m of ['claude2', 'codex2']) for (const c of x[m].claims) console.log(`  ${m} ${c.label}: ${c.claim.slice(0, 110)} | Q: ${(c.quote || '').slice(0, 110)}`); console.log('  EVID:', items[x.id].ev.map((e) => ev[e].text).join(' || ').slice(0, 450)); };
w.forEach((x, i) => show(x, 'W' + (i + 1)));
