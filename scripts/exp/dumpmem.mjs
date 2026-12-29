import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expandMembers, FLAG } from '../../src/domain/memberIndex.ts';
const gz = (p) => JSON.parse(gunzipSync(readFileSync(p)).toString('utf8'));
const rows = expandMembers(gz('public/data/v/1.154/members.json.gz'));
const want = process.argv.slice(2).map((s) => 'sap.' + s);
for (const c of want) {
  const rs = rows.filter((r) => r.c === c && !(r.f & FLAG.deprecated) && !(r.f & FLAG.accessor));
  const by = { e: [], m: [], p: [], a: [] };
  for (const r of rs) (by[r.k] ?? []).push(r.n);
  console.log(`## ${c}\n e: ${by.e.join(' ')}\n m: ${by.m.join(' ')}\n p: ${by.p.join(' ')}\n a: ${by.a.join(' ')}`);
}
