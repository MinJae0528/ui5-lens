// 질문과 한국어 설명의 글자 2개 묶음(2-그램) 겹침. 형태소 분석기 없이 "드롭다운", "진행률" 같은 낱말을 잇는다.
import { prepare } from './recipeModel.ts';

/** 거의 모든 질문에 붙는 말투. 설명 쪽 낱말과 우연히 겹치지 않게 지운다. */
const TALK = /(하고\s*싶|싶어요|싶습니다|싶어|싶다|어떻게|어떤|무슨|해야|하려면|려면|할까요|할까|나요|주세요|해줘|알려|필요해요|필요합니다|필요|만들|하나요|써야|쓰나요|있나요|있어|없이)/g;

export function grams(text: string): Set<string> {
  const out = new Set<string>();
  // prepare 는 낱말을 붙여 버리므로 낱말마다 따로 부른다(낱말 경계를 넘는 2-그램은 소음).
  for (const w of text.replace(TALK, ' ').split(/[^0-9A-Za-z가-힣]+/)) {
    const f = prepare(w).flat.replace(/[0-9a-z]+/g, ' ');
    for (const part of f.split(' ')) for (let i = 0; i + 2 <= part.length; i++) out.add(part.slice(i, i + 2));
  }
  return out;
}

/** 합성 질문이 없는 항목의 공식 한국어 설명을 합성 문장 대신 쓸 조각으로 나눈다(mode 1: 통째, 2: 절 단위). 공식 설명에서 자동으로 만든다. */
export function autoPieces(text: string | undefined, mode: number): string[] {
  const t = (text ?? '').trim();
  if (!t || !mode) return [];
  if (mode === 1) return [t];
  return t.split(/[.。;,，]\s*|\s+(?:그리고|또는|및)\s+/).map((s) => s.trim()).filter((s) => s.length >= 4).slice(0, 6);
}

/** 한국어→영어 연관 사전(assoc.json): 질문의 2-그램마다 붙은 영어 낱말 가중치를 모아 낱말별 증거(0~1)로 만든다. 사전에 없는 말은 건너뛴다. */
export type Assoc = Record<string, [string, number][]>;
export function expandAssoc(assoc: Assoc | undefined, query: string, skip?: Map<string, number>): Map<string, number> {
  const acc = new Map<string, number>();
  if (!assoc) return acc;
  for (const g of grams(query)) for (const [e, w] of assoc[g] ?? []) if (!skip?.has(e)) acc.set(e, (acc.get(e) ?? 0) + w);
  for (const [e, v] of acc) acc.set(e, Math.min(1, v));
  return acc;
}

export interface GramIndex { post: Map<string, number[]>; len: number[]; N: number }
export function gramIndex(texts: string[]): GramIndex {
  const post = new Map<string, number[]>();
  const len = texts.map((t, i) => {
    const g = grams(t);
    for (const x of g) (post.get(x) ?? post.set(x, []).get(x)!).push(i);
    return g.size;
  });
  return { post, len, N: texts.length };
}

/** 문서 번호 → 점수(0~1). 질문 2-그램의 희귀도(idf) 합 중 설명에 나온 비율, 긴 설명은 조금 감점. */
export function gramScores(ix: GramIndex, query: string): Map<number, number> {
  const q = grams(query);
  const out = new Map<number, number>();
  if (!q.size) return out;
  let total = 0;
  for (const g of q) {
    const list = ix.post.get(g);
    const idf = Math.log(1 + ix.N / (1 + (list?.length ?? 0)));
    // 설명 어디에도 없는 묶음은 분모에 절반만 넣는다(말투·조사 조각이 많다).
    total += list ? idf : idf * 0.5;
    for (const i of list ?? []) out.set(i, (out.get(i) ?? 0) + idf);
  }
  for (const [i, v] of out) out.set(i, (v / total) * (1 / (1 + ix.len[i] / 200)));
  return out;
}
