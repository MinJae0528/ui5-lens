// 기능 설명 → 추천 API. 외부 AI 없이, 선택한 버전의 "공식" 이름·설명·멤버 이름과의 일치로 점수를 매긴다.
// 한국어 질문은 data/intents.json(한국어→영어 용어 사전)으로 영어 용어에 연결한다.
import { dot, embedDocs, embedQuery, type EmbedModel } from './embed.ts';
import { autoPieces, expandAssoc, gramIndex, gramScores, type Assoc, type GramIndex } from './koMatch.ts';
// 순수 함수(브라우저·네트워크 비의존)라 앱, Node 평가 스크립트, 단위 테스트가 같은 코드를 쓴다.

/** m: 메서드·이벤트 추천에서만 쓰는 동작 낱말(추가→add 등). */
export interface IntentEntry { ko: string[]; en: string[]; m?: boolean }
/** c: 0 class / 1 control / 2 element / 3 namespace(함수 모음). dp: deprecated 표시(버전 또는 1). t: 설명 앞부분. m: 멤버 이름들. */
export interface CorpusEntry { n: string; c: 0 | 1 | 2 | 3; dp?: string | number; t: string; m: string; k?: string; x?: string }
export interface Rec { c: CorpusEntry; score: number; why: { name: string[]; desc: string[]; mem: string[] }; matched: number; ko?: boolean; task?: boolean }
export interface UsedIntent { ko: string; en: string[] }
export interface RecResult { results: Rec[]; used: UsedIntent[]; terms: Map<string, number>; unknown: boolean; hasKorean: boolean }
interface Doc { c: CorpusEntry; base: string; name: Set<string>; desc: string[]; mem: Set<string> }
export interface RecIndex { docs: Doc[]; df: Map<string, number>; N: number; ko: GramIndex; ext: Map<string, string | undefined>; syn: GramIndex; synOf: number[]; auto: GramIndex; autoOf: number[]; assoc?: Assoc; emb?: { m: EmbedModel; docs: Float32Array } }

const STOP = new Set(['a', 'an', 'the', 'to', 'of', 'in', 'on', 'for', 'and', 'or', 'with', 'how', 'do', 'i', 'want', 'add', 'make', 'create', 'show', 'use', 'can', 'is', 'it', 'my', 'that', 'this', 'when', 'user', 'users', 'which', 'what', 'need', 'api', 'ui5', 'not', 'no', 'be', 'are', 'was', 'you', 'your', 'from', 'but', 'if', 'as', 'at', 'by', 'so', 'any', 'all', 'will', 'should', 'would', 'has', 'have', 'had', 'get', 'put', 'out', 'up', 'one']);

export const stem = (w: string): string => (w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
export function tokens(text: string): string[] {
  return (text || '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1)
    .map(stem);
}
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '');
// 한 글자 낱말(표, 창, 탭…)은 다른 낱말의 일부("표시", "창고")에 걸리지 않게, 낱말 전체이거나 조사만 붙은 경우만 인정한다.
const SHORT_TAIL = '(?:을|를|이|가|은|는|에|에서|로|으로|의|도|만|과|와|처럼|마다|별)?(?![가-힣])';

/** 사전 낱말 중 질문에 있는 것. 더 긴 낱말 안에 완전히 들어가는 짧은 낱말("대화상자" 안의 "대화")은 버린다. */
function matches(query: string, intents: IntentEntry[]): { it: IntentEntry; hit: string }[] {
  const q = norm(query), raw = query.toLowerCase();
  const found: { it: IntentEntry; hit: string; from: number; to: number }[] = [];
  for (const it of intents) {
    for (const k of it.ko) {
      const key = norm(k);
      if (key.length === 1 && !new RegExp(`(?<![가-힣])${key}${SHORT_TAIL}`).test(raw)) continue;
      const from = q.indexOf(key);
      if (from >= 0) found.push({ it, hit: k, from, to: from + key.length });
    }
  }
  const out: { it: IntentEntry; hit: string }[] = [];
  for (const f of found) {
    if (out.some((o) => o.it === f.it)) continue;
    if (found.some((g) => g.from <= f.from && g.to >= f.to && g.to - g.from > f.to - f.from)) continue;
    out.push({ it: f.it, hit: f.hit });
  }
  return out;
}

/** 질문 → 검색 용어(가중치) + 해석 설명 */
export function interpret(query: string, intents: IntentEntry[], verbs = false): { terms: Map<string, number>; used: UsedIntent[]; hasKorean: boolean } {
  const terms = new Map<string, number>();
  const used: UsedIntent[] = [];
  const add = (t: string, w: number) => terms.set(t, Math.max(terms.get(t) ?? 0, w));
  for (const { it, hit } of matches(query, verbs ? intents : intents.filter((i) => !i.m))) {
    used.push({ ko: hit, en: it.en });
    for (const w of it.en) for (const t of tokens(w)) add(t, 1);
  }
  // 질문에 직접 쓴 영어 단어
  const eng = query.match(/[A-Za-z][A-Za-z0-9]+/g) || [];
  for (const w of eng) for (const t of tokens(w)) if (!STOP.has(t)) add(t, 1.2);
  return { terms, used, hasKorean: /[가-힣]/.test(query) };
}

// 입문자가 먼저 쓰는 기본 라이브러리를 우선한다(특수 라이브러리는 감점). 점수 설명에도 이 사실을 밝힌다.
export const CORE_PREFIXES = ['sap.m.', 'sap.f.', 'sap.ui.core.', 'sap.ui.table.', 'sap.ui.layout.', 'sap.ui.unified.', 'sap.uxap.', 'sap.tnt.', 'sap.ui.model.', 'sap.ui.codeeditor.', 'sap.ui.integration.', 'sap.viz.', 'sap.chart.', 'sap.suite.ui.microchart.'];
export const isCore = (name: string): boolean => CORE_PREFIXES.some((p) => name.startsWith(p));

/** 합성 질문(recSyn.ts)이 한국어 설명 겹침 점수를 대신할 때 곱하는 값. 개선용 질문의 점수가 가장 높았던 값(1.5)이다. */
export const SYN_WEIGHT = 1.5;

/** syn: 클래스 전체 이름 → 합성 질문들. 없으면 이전과 똑같이 동작한다. */
/** 합성 질문이 없는 클래스는 공식 한국어 설명을 절 단위로 잘라(AUTO_MODE 2) 합성 질문과 같은 방식으로 겹침을 잰다. 합성 질문이 있는 클래스만 유리해지는 쏠림을 줄이되 정답이 이미 합성된 흔한 질문을 밀어내지 않도록 0.8 배로 센다. */
/** 연관 사전(assoc.json)으로 넓힌 영어 낱말 점수의 크기. 사전이 없으면 0 점이라 이전과 같다. */
export const EXP_WEIGHT = 1;
/** 정적 임베딩 코사인 결합 가중(컨트롤). 튜닝 풀(improve+dev) top-3 가 최고에서 1문항 이내인 가장 큰 값을 골랐다. 임베딩 파일이 없으면 0 점이라 이전과 같다. */
export const EMB_WEIGHT = 2;
export const AUTO_MODE = 2, AUTO_WEIGHT = 1, AUTO_TAU = 0.25;
export function buildIndex(corpus: CorpusEntry[], syn?: Record<string, string[]>, auto = AUTO_MODE, assoc?: Assoc, embed?: EmbedModel): RecIndex {
  const docs: Doc[] = corpus.map((c) => {
    const base = c.n.split('.').pop() as string;
    return { c, base: base.toLowerCase(), name: new Set([...tokens(base), base.toLowerCase()]), desc: tokens(c.t), mem: new Set(tokens(c.m)) };
  });
  const df = new Map<string, number>();
  for (const d of docs) for (const t of new Set([...d.name, ...d.desc, ...d.mem])) df.set(t, (df.get(t) ?? 0) + 1);
  const synText: string[] = [], synOf: number[] = [];
  corpus.forEach((c, i) => { for (const q of syn?.[c.n] ?? []) { synText.push(q); synOf.push(i); } });
  const autoText: string[] = [], autoOf: number[] = [];
  if (auto) corpus.forEach((c, i) => { if (!syn?.[c.n]?.length) for (const q of autoPieces(c.k, auto)) { autoText.push(q); autoOf.push(i); } });
  return { docs, df, N: docs.length, ko: gramIndex(corpus.map((c) => c.k ?? '')), ext: new Map(corpus.map((c) => [c.n, c.x])), syn: gramIndex(synText), synOf, auto: gramIndex(autoText), autoOf, ...(assoc ? { assoc } : {}), ...(embed ? { emb: { m: embed, docs: embedDocs(embed, corpus.map((c) => `${c.n.split('.').pop()}: ${(c.t ?? '').slice(0, 400)}`)) } } : {}) };
}

/** 질문이 길수록(공백 뺀 글자 수 LONG_FROM → LONG_TO) 한국어 설명 겹침 가중치를 KO_WEIGHT 에서 KO_WEIGHT_LONG 로 올린다. 서술형 질문은 설명 문장과 겹치는 낱말이 많아 믿을 만하다. */
export const LONG_FROM = 10, LONG_TO = 16;
export function koWeight(query: string): number {
  const n = query.replace(/\s+/g, '').length;
  return P.ko + (P.koLong - P.ko) * Math.min(1, Math.max(0, (n - LONG_FROM) / (LONG_TO - LONG_FROM)));
}

/** 한국어 설명 겹침과 작업 분류기(prior: 클래스 → 0~1)가 점수에 더하는 크기. 개발 질문(dev-codex.json)으로 정했다. */
export const KO_WEIGHT = 30, KO_WEIGHT_LONG = 90, PRIOR_WEIGHT = 25, SAPM = 1.15;
/** 점수 계수 모음. 기본값은 위 상수와 같고, 실험 스크립트(scripts/exp)만 값을 바꾼다. 화면은 기본값을 쓴다. */
export const P = {
  ko: KO_WEIGHT, koLong: KO_WEIGHT_LONG, prior: PRIOR_WEIGHT, sapm: SAPM,
  name: 3, base: 3, desc: 0.8, mem: 0.6, matchedMix: 0.5, nameMix: 0.6,
  control: 1.25, other: 1, cls: 0.7, dep: 0.35, nonCore: 0.7, syn: SYN_WEIGHT, autoW: AUTO_WEIGHT, autoTau: AUTO_TAU, exp: EXP_WEIGHT, expMin: 0, emb: EMB_WEIGHT, embNew: 30,
};

/** 사전 낱말이 없는 질문에서 한국어 설명 겹침 점수가 이 값 이상인 후보만 인정한다. */
export const KO_ONLY_MIN = 0.12;
function koOnly(query: string, index: RecIndex, ko: Map<number, number>, used: UsedIntent[], terms: Map<string, number>, hasKorean: boolean, limit: number): RecResult {
  const out: Rec[] = [];
  for (const [i, k] of ko) {
    const d = index.docs[i];
    if (k < KO_ONLY_MIN) continue;
    let score = koWeight(query) * k;
    if (d.c.n.startsWith('sap.m.')) score *= P.sapm;
    score *= d.c.c === 1 ? P.control : d.c.c === 2 || d.c.c === 3 ? P.other : P.cls;
    if (d.c.dp) score *= P.dep;
    if (!isCore(d.c.n)) score *= P.nonCore;
    out.push({ c: d.c, score, why: { name: [], desc: [], mem: [] }, matched: 0, ko: true });
  }
  out.sort((a, b) => b.score - a.score || a.c.n.localeCompare(b.c.n));
  return { results: out.slice(0, limit), used, terms, unknown: out.length === 0, hasKorean };
}

/** 임베딩 결합: 점수/최고점 + 가중 × 코사인. 후보에 없던 문서도 코사인이 높은 상위 몇 개는 후보로 올린다(표시는 "한국어 설명의 비슷한 표현"). */
function blendEmbedding(index: RecIndex, query: string, out: Rec[]): void {
  const e = index.emb!, qv = embedQuery(e.m, query);
  if (!qv) return;
  let top = 0; for (const r of out) if (r.score > top) top = r.score;
  const have = new Map<string, Rec>(out.map((r) => [r.c.n, r]));
  const extra: [number, number][] = [];
  index.docs.forEach((d, i) => {
    const cs = dot(e.docs, i, qv, e.m.K), r = have.get(d.c.n);
    if (r) { r.score = (top ? r.score / top : 0) + P.emb * cs; } else extra.push([i, cs]);
  });
  extra.sort((a, b) => b[1] - a[1]);
  for (const [i, cs] of extra.slice(0, P.embNew)) out.push({ c: index.docs[i].c, score: P.emb * cs, why: { name: [], desc: [], mem: [] }, matched: 0, ko: true });
}

export function recommend(index: RecIndex, query: string, intents: IntentEntry[], limit = 8, prior?: Map<string, number>, noAuto = false): RecResult {
  const { terms, used, hasKorean } = interpret(query, intents);
  // 사전 낱말도 영어 낱말도 없으면 모르는 질문으로 본다(한국어 설명의 우연한 겹침만으로는 지어내지 않는다).
  const ko = gramScores(index.ko, query);
  if (P.syn && index.synOf.length) {
    let top = 0;
    for (const [j, v] of gramScores(index.syn, query)) { if (v > top) top = v; const i = index.synOf[j]; const x = v * P.syn; if (x > (ko.get(i) ?? 0)) ko.set(i, x); }
    // 합성 질문이 이미 잘 맞는 질문(top >= AUTO_TAU)에는 자동 파생을 쓰지 않는다. 정답이 합성된 흔한 질문을 밀어내지 않기 위해서다.
    if (!noAuto && index.autoOf.length && top < P.autoTau) for (const [j, v] of gramScores(index.auto, query)) { const i = index.autoOf[j]; const x = v * P.syn * P.autoW; if (x > (ko.get(i) ?? 0)) ko.set(i, x); }
  }
  // 사전·영어 낱말이 없어도, 공식 설명의 한국어 번역과 충분히 겹치면 그것만으로 후보를 낸다(KO_ONLY_MIN 미만이면 모르는 질문).
  const ex = expandAssoc(index.assoc, query, terms);
  for (const [e, v] of ex) if (v < P.expMin) ex.delete(e);
  if (terms.size === 0 && !(P.exp && ex.size)) return koOnly(query, index, ko, used, terms, hasKorean, limit);
  const out: Rec[] = [];
  for (const [i, d] of index.docs.entries()) {
    let score = 0, matched = 0, nameHits = 0;
    const why = { name: [] as string[], desc: [] as string[], mem: [] as string[] };
    let es = 0;
    if (P.exp) for (const [t, w] of ex) {
      const idf = Math.log(1 + index.N / (1 + (index.df.get(t) ?? 0)));
      let s = 0;
      if (d.name.has(t)) s += P.name;
      const tf = d.desc.filter((x) => x === t).length;
      if (tf) s += P.desc * Math.min(tf, 2);
      if (d.mem.has(t)) s += P.mem;
      es += idf * w * s;
    }
    for (const [t, w] of terms) {
      const idf = Math.log(1 + index.N / (1 + (index.df.get(t) ?? 0)));
      let s = 0;
      if (d.name.has(t)) { nameHits++; s += P.name; why.name.push(t); if (t === d.base) s += P.base; }
      const tf = d.desc.filter((x) => x === t).length;
      if (tf) { s += P.desc * Math.min(tf, 2); why.desc.push(t); }
      if (d.mem.has(t)) { s += P.mem; why.mem.push(t); }
      if (s) { matched++; score += idf * w * s; }
    }
    // 사전이 붙인 용어는 서로 대체 가능한 동의어라 하나만 겹쳐도 된다. 사전 해석이 없는 자유 영어 입력(3단어 이상)만 최소 2개 겹침을 요구한다.
    const k = ko.get(i) ?? 0, p = prior?.get(d.c.n) ?? 0;
    if (used.length === 0 && terms.size >= 3 && matched < 2 && !p) continue;
    if (!matched && !p && k < 0.25 && !es) continue;
    if (matched) {
      score *= (1 - P.matchedMix) + P.matchedMix * (matched / terms.size);
      score *= 1 + P.nameMix * (nameHits / terms.size);
    }
    score += koWeight(query) * k + P.prior * p + P.exp * es;
    if (d.c.n.startsWith('sap.m.')) score *= P.sapm;
    score *= d.c.c === 1 ? P.control : d.c.c === 2 || d.c.c === 3 ? P.other : P.cls;
    if (d.c.dp) score *= P.dep;
    if (!isCore(d.c.n)) score *= P.nonCore;
    out.push({ c: d.c, score, why, matched, ...(k >= 0.1 ? { ko: true } : {}), ...(p ? { task: true } : {}) });
  }
  if (!noAuto && P.emb && index.emb && out.length) blendEmbedding(index, query, out); // 낱말 후보가 하나도 없는 질문은 그대로 "모름"으로 둔다
  out.sort((a, b) => b.score - a.score || a.c.n.localeCompare(b.c.n));
  return { results: out.slice(0, limit), used, terms, unknown: false, hasKorean };
}
