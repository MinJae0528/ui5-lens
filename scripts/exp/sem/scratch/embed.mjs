// 사용: node embed.mjs <모델폴더> <pooling: mean|cls> <질문 접두어> <문서 접두어> <변형: en,ko> [--members]
import { pipeline, env } from '@huggingface/transformers';
import { readFileSync, writeFileSync } from 'node:fs';
const [name, pooling, qp, dp, variants] = process.argv.slice(2);
const withMembers = process.argv.includes('--members');
env.allowRemoteModels = false; env.localModelPath = new URL('./models/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const t0 = performance.now();
const ext = await pipeline('feature-extraction', name, { dtype: 'q8', device: 'cpu', session_options: { intraOpNumThreads: 12 } });
console.log('load ms', Math.round(performance.now() - t0));
const docs = JSON.parse(readFileSync('texts/docs.json', 'utf8')), queries = JSON.parse(readFileSync('texts/queries.json', 'utf8'));
async function emb(texts, prefix, tag) {
  const out = []; const B = 32; let dim = 0; const t = performance.now();
  for (let i = 0; i < texts.length; i += B) {
    const r = await ext(texts.slice(i, i + B).map((s) => prefix + s), { pooling, normalize: true });
    dim = r.dims[1]; out.push(r.data);
  }
  const all = new Float32Array(texts.length * dim); let o = 0; for (const a of out) { all.set(a, o); o += a.length; }
  writeFileSync(`emb/${name}.${tag}.f32`, Buffer.from(all.buffer));
  console.log(tag, texts.length, 'dim', dim, 'ms', Math.round(performance.now() - t), `(${Math.round((performance.now() - t) / texts.length * 10) / 10} ms/text)`);
}
import { mkdirSync } from 'node:fs'; mkdirSync('emb', { recursive: true });
await emb(queries.map((x) => x.q), qp, 'q');
for (const v of variants.split(',')) {
  await emb(docs.cls.map((x) => x[v]), dp, `cls-${v}`);
  if (withMembers) await emb(docs.mem.map((x) => x[v]), dp, `mem-${v}`);
}
