// 한국어→영어 용어 연관 사전(오프라인 학습): 공식 영어 설명과 번역된 한국어 설명의 정렬 쌍에서
// 한국어 2-그램과 영어 낱말(설명 + 클래스·멤버 이름)의 동시 출현을 세어 PMI 형태 점수로 상위 몇 개만 남긴다.
// 빌드(scripts/build-data.mjs)가 public/data/assoc.json 으로 내보내고, 브라우저는 질문을 영어 낱말로 넓히는 데 쓴다.
import { expandMembers, type RawMembers } from './memberIndex.ts';
import { grams, type Assoc } from './koMatch.ts';
import { tokens, type CorpusEntry } from './recommend.ts';

const STOP = new Set(['the', 'of', 'to', 'is', 'in', 'be', 'if', 'this', 'that', 'for', 'and', 'or', 'an', 'as', 'it', 'on', 'by', 'with', 'are', 'can', 'will', 'which', 'when', 'used', 'sap', 'ui5', 'ui', 'set', 'not', 'from', 'has', 'have', 'its', 'at', 'was', 'all', 'any', 'one', 'no', 'these', 'such', 'than', 'then', 'also', 'only', 'new']);

/** 정렬 쌍: [한국어 설명, 영어 낱말들]. 클래스(설명+클래스 이름)와 멤버(설명+멤버 이름, 같은 영어 설명은 한 번만). */
export function assocPairs(corpus: CorpusEntry[], members: RawMembers, membersKo: string[]): [string, string[]][] {
  const pairs: [string, string[]][] = [];
  for (const c of corpus) if (c.t && c.k) pairs.push([c.k, [...tokens(c.t), ...tokens(c.n.split('.').pop() as string)]]);
  const seen = new Set<string>();
  for (const r of expandMembers(members, membersKo)) if (r.t && r.tk && !seen.has(r.t)) { seen.add(r.t); pairs.push([r.tk, [...tokens(r.t), ...tokens(r.n)]]); }
  return pairs;
}

export interface AssocOpts { min: number; top: number; minP: number }
export const ASSOC_OPTS: AssocOpts = { min: 3, top: 4, minP: 0.2 };

export function learnAssoc(pairs: [string, string[]][], o: AssocOpts = ASSOC_OPTS): Assoc {
  const cg = new Map<string, number>(), ce = new Map<string, number>(), cge = new Map<string, Map<string, number>>();
  for (const [ko, en] of pairs) {
    const G = [...grams(ko)], E = [...new Set(en.filter((t) => !STOP.has(t)))];
    for (const g of G) cg.set(g, (cg.get(g) ?? 0) + 1);
    for (const e of E) ce.set(e, (ce.get(e) ?? 0) + 1);
    for (const g of G) { let m = cge.get(g); if (!m) cge.set(g, (m = new Map())); for (const e of E) m.set(e, (m.get(e) ?? 0) + 1); }
  }
  const N = pairs.length, dict: Assoc = {};
  for (const [g, m] of cge) {
    const n = cg.get(g) as number;
    if (n < o.min) continue;
    const cand: [string, number][] = [];
    for (const [e, c] of m) {
      if (c < o.min) continue;
      const p = c / n;
      if (p < o.minP) continue;
      const lift = Math.log((c * N) / (n * (ce.get(e) as number)));
      if (lift <= 1) continue;
      cand.push([e, (p * Math.min(lift, 4)) / 4]);
    }
    cand.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    if (cand.length) dict[g] = cand.slice(0, o.top).map(([e, w]) => [e, Math.round(w * 100) / 100] as [string, number]);
  }
  return dict;
}
