// 정적 임베딩(토큰 벡터 평균): 사용: node embed-static.mjs <potion|staticmrl> <safetensors 키> <차원> en,ko
import { PreTrainedTokenizer } from '@huggingface/transformers';
import { readFileSync, writeFileSync, mkdirSync, openSync, readSync } from 'node:fs';
const [name, key, dimS, variants] = process.argv.slice(2); const dim = +dimS;
const tj = JSON.parse(readFileSync(`models/${name}/tokenizer.json`, 'utf8'));
const tok = new PreTrainedTokenizer(tj, { model_max_length: 1e6 });
const fd = openSync(`models/${name}/model.safetensors`, 'r'); const b8 = Buffer.alloc(8); readSync(fd, b8, 0, 8, 0); const hl = Number(b8.readBigUInt64LE(0));
const hb = Buffer.alloc(hl); readSync(fd, hb, 0, hl, 8); const hdr = JSON.parse(hb); const [a, b] = hdr[key].data_offsets; const V = hdr[key].shape[0];
const raw = Buffer.alloc(b - a); readSync(fd, raw, 0, b - a, 8 + hl); const E = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
const docs = JSON.parse(readFileSync('texts/docs.json', 'utf8')), queries = JSON.parse(readFileSync('texts/queries.json', 'utf8'));
mkdirSync('emb', { recursive: true });
const used = new Set();
// PRUNE=1: 문서(영어·한국어 설명)와 합성 질문에 나온 토큰만 남긴 어휘로 질문을 임베딩한다(배포용 어휘 축소 모사).
const PRUNE = process.env.PRUNE === '1'; const keep = new Set(); let tagSuffix = '';
if (PRUNE) { tagSuffix = 'p'; const syn = JSON.parse(readFileSync('texts/rec-syn.json', 'utf8')); const all = [...docs.cls.flatMap((x) => [x.en, x.ko]), ...docs.mem.flatMap((x) => [x.en, x.ko]), ...Object.values(syn.c).flat(), ...syn.m.flatMap((x) => x[2])]; for (const s of all) for (const id of tok.encode(s, { add_special_tokens: false })) keep.add(id); console.log('kept tokens', keep.size); }
function emb(texts, tag) {
  const out = new Float32Array(texts.length * dim), t = performance.now();
  texts.forEach((s, i) => {
    const ids = tok.encode(s, { add_special_tokens: false }); let n = 0;
    for (const id of ids) { if (id >= V || (PRUNE && !keep.has(id))) continue; used.add(id); n++; for (let d = 0; d < dim; d++) out[i * dim + d] += E[id * dim + d]; }
    let nn = 0; for (let d = 0; d < dim; d++) nn += out[i * dim + d] ** 2; nn = Math.sqrt(nn) || 1; for (let d = 0; d < dim; d++) out[i * dim + d] /= nn;
  });
  writeFileSync(`emb/${name}${tagSuffix}.${tag}.f32`, Buffer.from(out.buffer)); console.log(tag, texts.length, 'ms', Math.round(performance.now() - t));
}
emb(queries.map((x) => x.q), 'q');
for (const v of variants.split(',')) { emb(docs.cls.map((x) => x[v]), `cls-${v}`); emb(docs.mem.map((x) => x[v]), `mem-${v}`); }
console.log('used tokens', used.size, 'of', V);
writeFileSync(`emb/${name}.used.json`, JSON.stringify([...used].sort((x, y) => x - y)));
