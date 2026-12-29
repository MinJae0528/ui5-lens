// 긴 꼬리 평가 세트 준비: 합성 질문이 달리지 않은 클래스·멤버 후보를 공식 설명과 함께 뽑는다(정답은 쓰지 않는다).
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expandMembers, FLAG } from '../../src/domain/memberIndex.ts';
import { isSapui5Only } from '../sapui5-only.mjs';
const gz = (p) => JSON.parse(gunzipSync(readFileSync(p)).toString('utf8'));
const corpus = gz('public/data/v/1.154/intent.json.gz'), rows = expandMembers(gz('public/data/v/1.154/members.json.gz'));
const syn = JSON.parse(readFileSync('public/data/rec-syn.json', 'utf8'));
const covC = new Set(Object.keys(syn.c));
const covM = new Set(); for (const [cls, names] of syn.m) for (const n of names) covM.add(`${cls}#${n.split('#').pop()}`);
const seen = new Set();
for (const f of ['holdout-codex', 'dev-codex', 'train-codex']) { try { for (const q of JSON.parse(readFileSync(`data/external/${f}.json`, 'utf8')).questions ?? []) for (const a of q.answers ?? []) seen.add(a); } catch {} }
console.log('corpus', corpus.length, 'covC', covC.size, 'covM', covM.size, 'seen', seen.size, 'keys', Object.keys(corpus[0]), corpus.filter((c) => c.c).length);
const cls = corpus.filter((c) => c.c !== 3 && !c.dp && !covC.has(c.n) && !seen.has(c.n) && !isSapui5Only(c.n) && (c.t || '').length > 40);
const mem = rows.filter((r) => (r.k === 'm' || r.k === 'e') && !(r.f & (FLAG.deprecated | FLAG.accessor)) && r.t.length > 30 && !/^(extend|getMetadata|destroy|attach|detach)/.test(r.n) && !covM.has(`${r.c}#${r.n}`) && !seen.has(`${r.c}#${r.n}`) && !isSapui5Only(r.c));
console.log('class pool', cls.length, 'member pool', mem.length);
writeFileSync('scripts/exp/.tail-pool.json', JSON.stringify({ cls: cls.map((c) => ({ n: c.n, t: c.t })), mem: mem.map((r) => ({ n: `${r.c}#${r.n}`, k: r.k, t: r.t })) }));
// 결정적 표본: 이름 해시 순으로 정렬해 앞에서 고른다. 멤버는 클래스당 최대 2개.
const h = (s) => { let x = 2166136261; for (const ch of s) x = Math.imul(x ^ ch.charCodeAt(0), 16777619) >>> 0; return x; };
const pc = cls.map((c) => ({ n: c.n, t: c.t })).sort((a, b) => h(a.n) - h(b.n)).slice(0, 110);
const per = new Map(); const pm = [];
for (const r of mem.map((r) => ({ n: `${r.c}#${r.n}`, c: r.c, k: r.k === 'e' ? 'event' : 'method', t: r.t })).sort((a, b) => h(a.n) - h(b.n))) { if ((per.get(r.c) ?? 0) >= 2) continue; per.set(r.c, (per.get(r.c) ?? 0) + 1); pm.push({ n: r.n, k: r.k, t: r.t }); if (pm.length >= 130) break; }
writeFileSync('scripts/exp/.tail-sample.json', JSON.stringify({ cls: pc, mem: pm }, null, 1));
console.log('sample', pc.length, pm.length);
