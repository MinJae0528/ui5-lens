// (C) 우리 말뭉치만으로 학습한 작은 정적 임베딩: 한국어 2-그램·영어 낱말을 한 어휘로 두고, 정렬 쌍(설명 한국어+영어)과
// 합성 질문(질문 + 그 클래스·멤버 영어 이름·설명)을 "문서"로 삼아 PPMI 공출현 → 무작위 대칭 고유분해(차원 K).
// 평가·보류·긴 꼬리 질문은 학습에 쓰지 않는다. 사용: SEMDIR=<임베딩 폴더> node scripts/exp/sem/own-embed.mjs [K=128] [--noSyn]
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expandMembers } from '../../../src/domain/memberIndex.ts';
import { grams } from '../../../src/domain/koMatch.ts';
import { tokens } from '../../../src/domain/recommend.ts';
const dir = process.env.SEMDIR, K = +(process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 128), noSyn = process.argv.includes('--noSyn');
const gz = (p) => JSON.parse(gunzipSync(readFileSync(p)).toString('utf8'));
const base = 'public/data/v/1.154';
const corpus = gz(`${base}/intent.json.gz`), mraw = gz(`${base}/members.json.gz`), mko = gz(`${base}/members-ko.json.gz`);
const rows = expandMembers(mraw, mko);
const sn = (n) => n.split('.').pop();
const feats = (ko, en) => [...grams(ko).values()].map((g) => 'k' + g).concat(tokens(en).map((t) => 'e' + t));
// 학습 문서
const docsTrain = [];
for (const c of corpus) { docsTrain.push(feats(c.k ?? '', `${sn(c.n)} ${c.t ?? ''}`)); }
const seen = new Set();
for (const r of rows) { if (r.k !== 'm' && r.k !== 'e') continue; docsTrain.push(feats(r.tk ?? '', `${sn(r.c)} ${r.n} ${r.t}`)); }
if (!noSyn) {
  const syn = JSON.parse(readFileSync('public/data/rec-syn.json', 'utf8'));
  const byName = new Map(corpus.map((c) => [c.n, c])), mr = new Map(rows.map((r) => [`${r.c}#${r.n}`, r]));
  for (const [cn, qs] of Object.entries(syn.c)) { const c = byName.get(cn); if (c) for (const q of qs) docsTrain.push(feats(q, `${sn(cn)} ${c.t ?? ''}`)); }
  for (const [cls, names, qs] of syn.m) for (const n of names) { const r = mr.get(`${cls}#${n}`); if (r) for (const q of qs) docsTrain.push(feats(q, `${sn(cls)} ${r.n} ${r.t}`)); }
}
// 어휘(2회 이상)
const cnt = new Map(); for (const d of docsTrain) for (const f of new Set(d)) cnt.set(f, (cnt.get(f) ?? 0) + 1);
const vocab = [...cnt].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).map(([f]) => f), vi = new Map(vocab.map((f, i) => [f, i])), V = vocab.length;
const df = vocab.map((f) => cnt.get(f)), N = docsTrain.length;
console.log('train docs', N, 'vocab', V);
// 공출현(문서 안 모든 쌍)
const co = Array.from({ length: V }, () => new Map()); const tot = new Float64Array(V); let T = 0;
for (const d of docsTrain) {
  const ids = [...new Set(d.map((f) => vi.get(f)).filter((x) => x !== undefined))]; if (ids.length > 80) ids.length = 80;
  for (const a of ids) for (const b of ids) if (a !== b) { co[a].set(b, (co[a].get(b) ?? 0) + 1); tot[a]++; T++; }
}
// PPMI (문맥 분포 평활 0.75)
const cs = new Float64Array(V); let cst = 0; for (let i = 0; i < V; i++) { cs[i] = tot[i] ** 0.75; cst += cs[i]; }
const rowsI = [], rowsV = [];
for (let a = 0; a < V; a++) { const idx = [], val = []; for (const [b, c] of co[a]) { const p = Math.log((c / T) / ((tot[a] / T) * (cs[b] / cst))); if (p > 0) { idx.push(b); val.push(p); } } rowsI.push(Int32Array.from(idx)); rowsV.push(Float32Array.from(val)); }
// 무작위 대칭 고유분해
const P = K + 16; let seed = 12345; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296 - 0.5; };
const mul = (X) => { const Y = Array.from({ length: P }, () => new Float32Array(V)); for (let a = 0; a < V; a++) { const idx = rowsI[a], val = rowsV[a]; for (let c = 0; c < P; c++) { let s = 0; const xc = X[c]; for (let j = 0; j < idx.length; j++) s += val[j] * xc[idx[j]]; Y[c][a] = s; } } return Y; };
const orth = (Y) => { for (let c = 0; c < P; c++) { for (let p = 0; p < c; p++) { let d = 0; for (let i = 0; i < V; i++) d += Y[c][i] * Y[p][i]; for (let i = 0; i < V; i++) Y[c][i] -= d * Y[p][i]; } let n = 0; for (let i = 0; i < V; i++) n += Y[c][i] ** 2; n = Math.sqrt(n) || 1; for (let i = 0; i < V; i++) Y[c][i] /= n; } return Y; };
let Q = orth(Array.from({ length: P }, () => Float32Array.from({ length: V }, rnd)));
for (let it = 0; it < 3; it++) Q = orth(mul(Q));
const MQ = mul(Q); const Tm = Array.from({ length: P }, (_, i) => Float64Array.from({ length: P }, (_, j) => { let s = 0; for (let k = 0; k < V; k++) s += Q[i][k] * MQ[j][k]; return s; }));
// Jacobi 고유분해
const A = Tm.map((r) => Float64Array.from(r)), Vv = Array.from({ length: P }, (_, i) => Float64Array.from({ length: P }, (_, j) => (i === j ? 1 : 0)));
for (let sweep = 0; sweep < 30; sweep++) { let off = 0; for (let p = 0; p < P; p++) for (let q = p + 1; q < P; q++) { const apq = A[p][q]; off += apq * apq; if (Math.abs(apq) < 1e-12) continue; const th = (A[q][q] - A[p][p]) / (2 * apq), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c; for (let k = 0; k < P; k++) { const akp = A[k][p], akq = A[k][q]; A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq; } for (let k = 0; k < P; k++) { const apk = A[p][k], aqk = A[q][k]; A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk; } for (let k = 0; k < P; k++) { const vkp = Vv[k][p], vkq = Vv[k][q]; Vv[k][p] = c * vkp - s * vkq; Vv[k][q] = s * vkp + c * vkq; } } if (off < 1e-9) break; }
const order = [...Array(P).keys()].sort((a, b) => A[b][b] - A[a][a]).slice(0, K);
const E = new Float32Array(V * K);
order.forEach((o, kk) => { const lam = Math.sqrt(Math.max(A[o][o], 0)); for (let i = 0; i < V; i++) { let s = 0; for (let j = 0; j < P; j++) s += Q[j][i] * Vv[j][o]; E[i * K + kk] = s * lam; } });
// 문서·질문 임베딩: idf 가중 평균 → 정규화
const idf = df.map((d) => Math.log(1 + N / d));
const embed = (ko, en) => { const out = new Float32Array(K); let any = false; for (const f of new Set(feats(ko, en))) { const i = vi.get(f); if (i === undefined) continue; any = true; for (let k = 0; k < K; k++) out[k] += idf[i] * E[i * K + k]; } let n = 0; for (let k = 0; k < K; k++) n += out[k] ** 2; n = Math.sqrt(n) || 1; for (let k = 0; k < K; k++) out[k] /= n; return out; };
const docs = JSON.parse(readFileSync(`${dir}/texts/docs.json`, 'utf8')), queries = JSON.parse(readFileSync(`${dir}/texts/queries.json`, 'utf8'));
const tag = `own${K}${noSyn ? 'ns' : ''}`;
const save = (name, list) => { const o = new Float32Array(list.length * K); list.forEach((v, i) => o.set(v, i * K)); writeFileSync(`${dir}/emb/${tag}.${name}.f32`, Buffer.from(o.buffer)); };
save('q', queries.map((x) => embed(x.q, x.q)));
// 문서 변형: en = 영어 설명(+이름), ko = 한국어 설명(+이름) 그대로 (질문은 한국어+영어 낱말 모두 쓸 수 있음)
const idToRow = new Map(rows.map((r) => [`${r.c}#${r.n}`, r])), idToCls = new Map(corpus.map((c) => [c.n, c]));
for (const v of ['en', 'ko']) {
  save(`cls-${v}`, docs.cls.map((d) => { const c = idToCls.get(d.id); return v === 'en' ? embed('', d.en) : embed(d.ko, ''); }));
  save(`mem-${v}`, docs.mem.map((d) => v === 'en' ? embed('', d.en) : embed(d.ko, '')));
}
// 둘 다 쓰는 변형 both: 한국어+영어 텍스트를 한 문서로
save('cls-both', docs.cls.map((d) => embed(d.ko, d.en))); save('mem-both', docs.mem.map((d) => embed(d.ko, d.en)));
// 크기 추정: int8 벡터표 + 어휘
const q8 = new Int8Array(V * K); const scale = new Float32Array(V);
for (let i = 0; i < V; i++) { let m = 0; for (let k = 0; k < K; k++) m = Math.max(m, Math.abs(E[i * K + k])); scale[i] = m / 127 || 1; for (let k = 0; k < K; k++) q8[i * K + k] = Math.round(E[i * K + k] / scale[i]); }
import { brotliCompressSync, gzipSync } from 'node:zlib';
const blob = Buffer.concat([Buffer.from(q8.buffer), Buffer.from(new Float16Array ? new Uint16Array(0).buffer : new ArrayBuffer(0))]);
const vocabBlob = Buffer.from(vocab.join('\n'), 'utf8');
console.log(JSON.stringify({ tag, V, K, int8Raw: blob.length, int8Gzip: gzipSync(blob).length, int8Brotli: brotliCompressSync(blob).length, vocabRaw: vocabBlob.length, vocabBrotli: brotliCompressSync(vocabBlob).length }));
