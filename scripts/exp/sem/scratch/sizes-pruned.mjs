import { readFileSync, openSync, readSync } from 'node:fs';
import { brotliCompressSync, gzipSync, constants } from 'node:zlib';
for (const [name, key, dim] of [['potion', 'embeddings', 256], ['staticmrl', 'embedding.weight', 1024]]) {
  const used = JSON.parse(readFileSync(`emb/${name}.used.json`, 'utf8'));
  const fd = openSync(`models/${name}/model.safetensors`, 'r'); const b8 = Buffer.alloc(8); readSync(fd, b8, 0, 8, 0); const hl = Number(b8.readBigUInt64LE(0));
  const hb = Buffer.alloc(hl); readSync(fd, hb, 0, hl, 8); const hdr = JSON.parse(hb); const a = hdr[key].data_offsets[0];
  const q = new Int8Array(used.length * dim);
  used.forEach((id, i) => { const row = Buffer.alloc(dim * 4); readSync(fd, row, 0, dim * 4, 8 + hl + a + id * dim * 4); const f = new Float32Array(row.buffer, row.byteOffset, dim); let m = 0; for (const x of f) m = Math.max(m, Math.abs(x)); const s = m / 127 || 1; for (let d = 0; d < dim; d++) q[i * dim + d] = Math.round(f[d] / s); });
  const b = Buffer.from(q.buffer);
  for (const d2 of [dim, 256]) { if (d2 > dim) continue; const sub = d2 === dim ? b : Buffer.from(Int8Array.from({ length: used.length * d2 }, (_, k) => q[Math.floor(k / d2) * dim + (k % d2)]).buffer); console.log(JSON.stringify({ name, tokens: used.length, dim: d2, int8Raw: sub.length, gzip: gzipSync(sub).length, brotli9: brotliCompressSync(sub, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }).length })); }
}
