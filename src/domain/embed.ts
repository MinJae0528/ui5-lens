// 작은 정적 임베딩(순수 JS): 한국어 2-그램과 영어 낱말을 한 어휘로 두고, 어휘마다 학습된 짧은 벡터의 평균으로 질문·문서를 같은 공간에 놓는다.
// 학습은 오프라인(scripts/train-embed.mjs)이고 브라우저는 표 조회와 내적만 한다. wasm·외부 모델 없음.
import { grams } from './koMatch.ts';
import { tokens } from './recommend.ts';

export interface EmbedModel { K: number; V: number; vi: Map<string, number>; E: Float32Array }

/** 특징 이름: 한국어 2-그램은 k, 영어 낱말은 e 를 앞에 붙인다(학습과 같은 규칙). */
export function embedFeats(ko: string, en: string): string[] {
  const out: string[] = [];
  if (ko) for (const g of grams(ko)) out.push('k' + g);
  if (en) for (const t of tokens(en)) out.push('e' + t);
  return out;
}

/** 파일 형식: [헤더 길이 u32][헤더 JSON {v,K,V,vocab}][int8 V×K][행별 배율 f32 V]. 벡터에는 idf 가 이미 곱해져 있다. */
export function packEmbed(vocab: string[], rows: Float32Array, K: number): Uint8Array {
  const V = vocab.length;
  const head = new TextEncoder().encode(JSON.stringify({ v: 1, K, V, vocab: vocab.join('\n') }));
  const q = new Int8Array(V * K), scale = new Float32Array(V);
  for (let i = 0; i < V; i++) {
    let m = 0; for (let k = 0; k < K; k++) m = Math.max(m, Math.abs(rows[i * K + k]));
    const s = m / 127 || 1; scale[i] = s;
    for (let k = 0; k < K; k++) q[i * K + k] = Math.round(rows[i * K + k] / s);
  }
  const out = new Uint8Array(4 + head.length + q.length + scale.length * 4);
  new DataView(out.buffer).setUint32(0, head.length, true);
  out.set(head, 4); out.set(new Uint8Array(q.buffer), 4 + head.length); out.set(new Uint8Array(scale.buffer), 4 + head.length + q.length);
  return out;
}

export function parseEmbed(buf: ArrayBuffer): EmbedModel {
  const hl = new DataView(buf).getUint32(0, true);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))) as { v: number; K: number; V: number; vocab: string };
  if (h.v !== 1) throw new Error('임베딩 파일 형식 오류');
  const { K, V } = h, q = new Int8Array(buf, 4 + hl, V * K);
  const scale = new Float32Array(buf.slice(4 + hl + V * K, 4 + hl + V * K + V * 4));
  const E = new Float32Array(V * K);
  for (let i = 0; i < V; i++) for (let k = 0; k < K; k++) E[i * K + k] = q[i * K + k] * scale[i];
  const vi = new Map<string, number>(); h.vocab.split('\n').forEach((w, i) => vi.set(w, i));
  return { K, V, vi, E };
}

/** 특징 → 정규화된 평균 벡터를 out 의 at 번째 자리에 쓴다. 어휘에 하나도 없으면 0 벡터(false). */
export function embedInto(m: EmbedModel, feats: string[], out: Float32Array, at: number): boolean {
  const { K, vi, E } = m, base = at * K; let any = false;
  const seen = new Set<number>();
  for (const f of feats) {
    const i = vi.get(f);
    if (i === undefined || seen.has(i)) continue;
    seen.add(i); any = true;
    for (let k = 0; k < K; k++) out[base + k] += E[i * K + k];
  }
  if (!any) return false;
  let n = 0; for (let k = 0; k < K; k++) n += out[base + k] * out[base + k];
  n = Math.sqrt(n) || 1;
  for (let k = 0; k < K; k++) out[base + k] /= n;
  return true;
}
export const embedQuery = (m: EmbedModel, q: string): Float32Array | null => { const v = new Float32Array(m.K); return embedInto(m, embedFeats(q, q), v, 0) ? v : null; };
/** 문서 글(영어 설명)들을 한꺼번에 임베딩한다. */
export function embedDocs(m: EmbedModel, texts: string[]): Float32Array {
  const out = new Float32Array(texts.length * m.K);
  texts.forEach((t, i) => embedInto(m, embedFeats('', t), out, i));
  return out;
}
export function dot(docs: Float32Array, i: number, q: Float32Array, K: number): number {
  let s = 0; const b = i * K; for (let k = 0; k < K; k++) s += docs[b + k] * q[k]; return s;
}
