import { readFileSync } from 'node:fs';
import { brotliCompressSync, gzipSync, constants } from 'node:zlib';
for (const spec of process.argv.slice(2)) {
  const [model, v] = spec.split(':'); const parts = ['cls', 'mem'].map((k) => { const b = readFileSync(`emb/${model}.${k}-${v}.f32`); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); });
  const all = new Float32Array(parts[0].length + parts[1].length); all.set(parts[0]); all.set(parts[1], parts[0].length);
  const dim = all.length / (1038 + 20066);
  const q = new Int8Array(all.length); for (let i = 0; i < all.length / dim; i++) { let m = 0; for (let d = 0; d < dim; d++) m = Math.max(m, Math.abs(all[i * dim + d])); const s = m / 127 || 1; for (let d = 0; d < dim; d++) q[i * dim + d] = Math.round(all[i * dim + d] / s); }
  const b = Buffer.from(q.buffer);
  console.log(JSON.stringify({ spec, dim, docs: 1038 + 20066, int8Raw: b.length, gzip: gzipSync(b).length, brotli9: brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 9, [constants.BROTLI_PARAM_SIZE_HINT]: b.length } }).length }));
}
