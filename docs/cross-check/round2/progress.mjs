import { readFileSync, readdirSync } from 'node:fs';
const D = process.env.LOCALAPPDATA.split(String.fromCharCode(92)).join('/') + '/ui5-lens-cache/cross-check-run2/';
const b = JSON.parse(readFileSync(D + 'batches.json')); const m = new Map(b.map((x) => [x.id, x]));
const t = {}; for (const x of b) t[x.cat] = (t[x.cat] || 0) + x.items.length;
for (const mod of ['codex', 'claude']) { const c = {}; for (const f of readdirSync(D + 'out/' + mod)) { const x = m.get(f.replace('.json', '')); c[x.cat] = (c[x.cat] || 0) + x.items.length; } console.log(mod, JSON.stringify(c)); }
console.log('total', JSON.stringify(t));
