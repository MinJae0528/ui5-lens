// 작은 정적 임베딩 학습(오프라인, 결정적): 공식 영어 설명 ↔ 번역된 한국어 설명 정렬 쌍과 합성 질문(질문 ↔ 대상의 영어 이름·설명)을
// "문서"로 삼아 한국어 2-그램·영어 낱말(2회 이상)의 PPMI 공출현 → 무작위 대칭 고유분해(K차원). 결과: data/embed-model.bin (int8, idf 포함).
// 평가·보류·긴 꼬리 질문은 학습에 쓰지 않는다. 먼저 `node scripts/build-data.mjs 1.154` 로 기준 버전 자료를 만든 뒤 실행한다(약 5분).
// 사용: node scripts/train-embed.mjs [--K 64] [--min 4] [--out data/embed-model.bin]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expandMembers } from '../src/domain/memberIndex.ts';
import { embedFeats, packEmbed } from '../src/domain/embed.ts';
import { parseSynText } from '../src/domain/recSyn.ts';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const K = +arg('--K', 64), MIN = +arg('--min', 4), OUT = arg('--out', 'data/embed-model.bin');
const gz = (p) => JSON.parse(gunzipSync(readFileSync(p)).toString('utf8'));
const base = 'public/data/v/1.154';
const corpus = gz(`${base}/intent.json.gz`), rows = expandMembers(gz(`${base}/members.json.gz`), gz(`${base}/members-ko.json.gz`));
const sn = (n) => n.split('.').pop();
const docsTrain = [];
for (const c of corpus) docsTrain.push(embedFeats(c.k ?? '', `${sn(c.n)} ${c.t ?? ''}`));
for (const r of rows) if (r.k === 'm' || r.k === 'e') docsTrain.push(embedFeats(r.tk ?? '', `${sn(r.c)} ${r.n} ${r.t}`));
const rd = (p) => readFileSync(p, 'utf8');
const syn = parseSynText([
  ...readdirSync('data/synthetic').filter((f) => /^class-questions.*\.txt$/.test(f)).sort().map((f) => ({ text: rd(`data/synthetic/${f}`), kind: 'class' })),
  ...readdirSync('data/synthetic').filter((f) => /^member-questions.*\.txt$/.test(f)).sort().map((f) => ({ text: rd(`data/synthetic/${f}`), kind: 'member' })),
]);
const byName = new Map(corpus.map((c) => [c.n, c])), mr = new Map(rows.map((r) => [`${r.c}#${r.n}`, r]));
for (const [cn, qs] of Object.entries(syn.c)) { const c = byName.get(cn); if (c) for (const q of qs) docsTrain.push(embedFeats(q, `${sn(cn)} ${c.t ?? ''}`)); }
for (const [cls, names, qs] of syn.m) for (const n of names) { const r = mr.get(`${cls}#${n}`); if (r) for (const q of qs) docsTrain.push(embedFeats(q, `${sn(cls)} ${r.n} ${r.t}`)); }
const cnt = new Map(); for (const d of docsTrain) for (const f of new Set(d)) cnt.set(f, (cnt.get(f) ?? 0) + 1);
const vocab = [...cnt].filter(([, c]) => c >= MIN).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([f]) => f), vi = new Map(vocab.map((f, i) => [f, i])), V = vocab.length;
const df = vocab.map((f) => cnt.get(f)), N = docsTrain.length;
console.log('train docs', N, 'vocab', V, 'K', K);
const co = Array.from({ length: V }, () => new Map()); const tot = new Float64Array(V); let T = 0;
for (const d of docsTrain) {
  const ids = [...new Set(d.map((f) => vi.get(f)).filter((x) => x !== undefined))]; if (ids.length > 80) ids.length = 80;
  for (const a of ids) for (const b of ids) if (a !== b) { co[a].set(b, (co[a].get(b) ?? 0) + 1); tot[a]++; T++; }
}
const cs = new Float64Array(V); let cst = 0; for (let i = 0; i < V; i++) { cs[i] = tot[i] ** 0.75; cst += cs[i]; }
const rowsI = [], rowsV = [];
for (let a = 0; a < V; a++) { const idx = [], val = []; for (const [b, c] of co[a]) { const p = Math.log((c / T) / ((tot[a] / T) * (cs[b] / cst))); if (p > 0) { idx.push(b); val.push(p); } } rowsI.push(Int32Array.from(idx)); rowsV.push(Float32Array.from(val)); }
const P = K + 16; let seed = 12345; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296 - 0.5; };
const mul = (X) => { const Y = Array.from({ length: P }, () => new Float32Array(V)); for (let a = 0; a < V; a++) { const idx = rowsI[a], val = rowsV[a]; for (let c = 0; c < P; c++) { let s = 0; const xc = X[c]; for (let j = 0; j < idx.length; j++) s += val[j] * xc[idx[j]]; Y[c][a] = s; } } return Y; };
const orth = (Y) => { for (let c = 0; c < P; c++) { for (let p = 0; p < c; p++) { let d = 0; for (let i = 0; i < V; i++) d += Y[c][i] * Y[p][i]; for (let i = 0; i < V; i++) Y[c][i] -= d * Y[p][i]; } let n = 0; for (let i = 0; i < V; i++) n += Y[c][i] ** 2; n = Math.sqrt(n) || 1; for (let i = 0; i < V; i++) Y[c][i] /= n; } return Y; };
let Q = orth(Array.from({ length: P }, () => Float32Array.from({ length: V }, rnd)));
for (let it = 0; it < 3; it++) Q = orth(mul(Q));
const MQ = mul(Q); const Tm = Array.from({ length: P }, (_, i) => Float64Array.from({ length: P }, (_, j) => { let s = 0; for (let k = 0; k < V; k++) s += Q[i][k] * MQ[j][k]; return s; }));
const A = Tm.map((r) => Float64Array.from(r)), Vv = Array.from({ length: P }, (_, i) => Float64Array.from({ length: P }, (_, j) => (i === j ? 1 : 0)));
for (let sweep = 0; sweep < 30; sweep++) { let off = 0; for (let p = 0; p < P; p++) for (let q = p + 1; q < P; q++) { const apq = A[p][q]; off += apq * apq; if (Math.abs(apq) < 1e-12) continue; const th = (A[q][q] - A[p][p]) / (2 * apq), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c; for (let k = 0; k < P; k++) { const akp = A[k][p], akq = A[k][q]; A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq; } for (let k = 0; k < P; k++) { const apk = A[p][k], aqk = A[q][k]; A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk; } for (let k = 0; k < P; k++) { const vkp = Vv[k][p], vkq = Vv[k][q]; Vv[k][p] = c * vkp - s * vkq; Vv[k][q] = s * vkp + c * vkq; } } if (off < 1e-9) break; }
const order = [...Array(P).keys()].sort((a, b) => A[b][b] - A[a][a]).slice(0, K);
const E = new Float32Array(V * K);
order.forEach((o, kk) => { const lam = Math.sqrt(Math.max(A[o][o], 0)); for (let i = 0; i < V; i++) { let s = 0; for (let j = 0; j < P; j++) s += Q[j][i] * Vv[j][o]; E[i * K + kk] = s * lam; } });
// idf 를 미리 곱해 둔다(실행 때는 합과 정규화만).
for (let i = 0; i < V; i++) { const w = Math.log(1 + N / df[i]); for (let k = 0; k < K; k++) E[i * K + k] *= w; }
const bin = packEmbed(vocab, E, K);
writeFileSync(OUT, bin);
console.log('wrote', OUT, bin.length, 'bytes');
