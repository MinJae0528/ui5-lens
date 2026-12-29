// LaBSE: CLS 토큰 → Dense(768→768, tanh) → 정규화 (sentence-transformers 구성). 사용: node embed-labse.mjs en,ko
import { pipeline, env } from '@huggingface/transformers';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
env.allowRemoteModels = false; env.localModelPath = new URL('./models/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const buf = readFileSync('models/labse/dense.safetensors'); const hl = Number(buf.readBigUInt64LE(0)); const hdr = JSON.parse(buf.slice(8, 8 + hl).toString());
const get = (k) => { const [a, b] = hdr[k].data_offsets; const s = buf.slice(8 + hl + a, 8 + hl + b); return new Float32Array(s.buffer.slice(s.byteOffset, s.byteOffset + s.length)); };
const keys = Object.keys(hdr).filter((k) => k !== '__metadata__'); console.log(keys, keys.map((k) => hdr[k].shape));
const W = get(keys.find((k) => /weight/.test(k))), Bv = get(keys.find((k) => /bias/.test(k))); const D = 768;
const ext = await pipeline('feature-extraction', 'labse', { dtype: 'q8', device: 'cpu', session_options: { intraOpNumThreads: 12 } });
const docs = JSON.parse(readFileSync('texts/docs.json', 'utf8')), queries = JSON.parse(readFileSync('texts/queries.json', 'utf8'));
mkdirSync('emb', { recursive: true });
async function emb(texts, tag) {
  const out = new Float32Array(texts.length * D), t = performance.now();
  for (let i = 0; i < texts.length; i += 32) {
    const r = await ext(texts.slice(i, i + 32), { pooling: 'cls', normalize: false }); const n = r.dims[0];
    for (let b = 0; b < n; b++) { const x = r.data.subarray(b * D, (b + 1) * D); let nn = 0; const y = new Float32Array(D);
      for (let o = 0; o < D; o++) { let s = Bv[o]; for (let k = 0; k < D; k++) s += W[o * D + k] * x[k]; y[o] = Math.tanh(s); nn += y[o] * y[o]; }
      nn = Math.sqrt(nn) || 1; for (let o = 0; o < D; o++) out[(i + b) * D + o] = y[o] / nn; }
  }
  writeFileSync(`emb/labse.${tag}.f32`, Buffer.from(out.buffer)); console.log(tag, texts.length, 'ms', Math.round(performance.now() - t), `(${Math.round((performance.now() - t) / texts.length * 10) / 10} ms/text)`);
}
await emb(queries.map((x) => x.q), 'q');
for (const v of process.argv[2].split(',')) { await emb(docs.cls.map((x) => x[v]), `cls-${v}`); await emb(docs.mem.map((x) => x[v]), `mem-${v}`); }
