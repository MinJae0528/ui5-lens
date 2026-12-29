// 의미 검색 연구(평가 전용): 문서(클래스·멤버)와 질문 문장을 한곳에 내보낸다. 사용: node scripts/exp/sem/export-texts.mjs <출력 폴더>
// 질문은 tail-codex(긴 꼬리), holdout/dev-codex(기존)의 평가 질문이다. 학습·튜닝에는 쓰지 않는다.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expandMembers } from '../../../src/domain/memberIndex.ts';
import { holdoutAll, devCodex, tailAll, minor, short } from '../pools.mjs';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const gz = (p) => JSON.parse(gunzipSync(readFileSync(p)).toString('utf8'));
const corpus = gz(`public/data/v/${minor}/intent.json.gz`);
const rows = expandMembers(gz(`public/data/v/${minor}/members.json.gz`), gz(`public/data/v/${minor}/members-ko.json.gz`));
const sn = (n) => n.split('.').pop();
const cls = corpus.map((c) => ({ id: c.n, en: `${sn(c.n)}: ${(c.t ?? '').slice(0, 400)}`, ko: `${sn(c.n)}: ${c.k ?? ''}` }));
const seen = new Map();
for (const r of rows) {
  if (r.k !== 'm' && r.k !== 'e') continue;
  const id = `${r.c}#${r.n}`; if (seen.has(id)) continue;
  const d = r.t || (r.a ? `(${r.a})` : '');
  seen.set(id, { id, short: short(id), en: `${sn(r.c)}.${r.n}: ${d.slice(0, 300)}`, ko: `${sn(r.c)}.${r.n}: ${r.tk ?? ''}` });
}
const mem = [...seen.values()];
const q = (set, pool) => pool.map((x) => ({ q: x.q, kind: x.kind, exp: [...x.exp], set: set(x) }));
const queries = [...q((x) => 'tail', tailAll), ...q((x) => x.side, holdoutAll), ...q(() => 'dev', devCodex)];
writeFileSync(`${out}/docs.json`, JSON.stringify({ cls, mem }));
writeFileSync(`${out}/queries.json`, JSON.stringify(queries));
console.log('classes', cls.length, 'members', mem.length, 'queries', queries.length, queries.reduce((a, x) => (a[x.set] = (a[x.set] ?? 0) + 1, a), {}));
