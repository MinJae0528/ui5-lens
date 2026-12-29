// 기능 설명 → 추천 멤버(메서드·이벤트·속성). 클래스 추천(recommend.ts)과 같은 해석(한국어→영어 용어)을 쓰고,
// 멤버 이름·설명 첫 문장·소속 클래스 이름과의 겹침으로 점수를 매긴다. AI 호출 없음.
// 같은 (종류, 이름) 은 한 줄로 묶어 가장 점수가 높은 클래스를 대표로 보여 주고, 같은 이름을 선언한 클래스 수를 함께 알려 준다.
import { dot, embedDocs, embedQuery, type EmbedModel } from './embed.ts';
import { autoPieces, expandAssoc, gramIndex, gramScores, type Assoc, type GramIndex } from './koMatch.ts';
import { AUTO_MODE, EXP_WEIGHT, interpret, isCore, recommend, tokens, type IntentEntry, type RecIndex, type UsedIntent } from './recommend.ts';
import { FLAG, type MemberRow } from './memberIndex.ts';

interface Doc { r: MemberRow; name: Set<string>; nameList: string[]; desc: string[]; cls: Set<string>; key: string }
export interface MemberRecIndex { docs: Doc[]; df: Map<string, number>; N: number; declCount: Map<string, number>; ko: GramIndex; syn?: GramIndex; synOf?: number[]; auto?: GramIndex; autoOf?: number[]; assoc?: Assoc; emb?: { m: EmbedModel; docs: Float32Array } }
export interface MemberRec { r: MemberRow; score: number; why: { name: string[]; desc: string[]; cls: string[] }; classes: number; ko?: boolean; task?: boolean; near?: boolean }
export interface MemberRecResult { results: MemberRec[]; used: UsedIntent[]; terms: Map<string, number> }

/**
 * 말뭉치에는 자동 생성 접근자(setX/getX…)도 넣는다. 접근자는 공식 설명이 없으므로, 대상 속성 이름을 설명 대신 쓴다
 * (setVisible → 속성 visible). 사용자가 흔히 찾는 것이 접근자인 경우가 많기 때문이다.
 */
/** syn: [클래스 전체 이름, 멤버 이름들, 합성 질문들]. 이름이 일치하는 멤버 줄마다 그 질문들을 단다. 없으면 이전과 똑같이 동작한다. */
export function buildMemberRecIndex(rows: MemberRow[], syn?: [string, string[], string[]][], auto = AUTO_MODE, assoc?: Assoc, embed?: EmbedModel): MemberRecIndex {
  const docs: Doc[] = [];
  const declCount = new Map<string, number>();
  for (const r of rows) {
    const key = `${r.k}:${r.n}`;
    declCount.set(key, (declCount.get(key) ?? 0) + 1);
    const accessor = !!(r.f & FLAG.accessor);
    const nameList = tokens(r.n);
    docs.push({ r, key, nameList, name: new Set([...nameList, r.n.toLowerCase()]), desc: accessor ? tokens(r.a ?? '') : tokens(r.t), cls: new Set(tokens(r.c.split('.').pop() as string)) });
  }
  const df = new Map<string, number>();
  for (const d of docs) for (const t of new Set([...d.name, ...d.desc, ...d.cls])) df.set(t, (df.get(t) ?? 0) + 1);
  const synText: string[] = [], synOf: number[] = [];
  if (syn?.length) {
    const at = new Map<string, number[]>();
    docs.forEach((d, i) => { const k = d.r.c + '#' + d.r.n; (at.get(k) ?? at.set(k, []).get(k)!).push(i); });
    for (const [c, names, qs] of syn) for (const n of names) for (const i of at.get(c + '#' + n) ?? []) for (const q of qs) { synText.push(q); synOf.push(i); }
  }
  const autoText: string[] = [], autoOf: number[] = [];
  if (auto) { const has = new Set(synOf); docs.forEach((d, i) => { if (!has.has(i)) for (const q of autoPieces(d.r.tk, auto)) { autoText.push(q); autoOf.push(i); } }); }
  return { docs, df, N: docs.length, declCount, ...(assoc ? { assoc } : {}), ...(embed ? { emb: { m: embed, docs: embedDocs(embed, rows.map((r) => `${r.c.split('.').pop()}.${r.n}: ${(r.t || (r.a ? `(${r.a})` : '')).slice(0, 300)}`)) } } : {}), ...(autoOf.length ? { auto: gramIndex(autoText), autoOf } : {}), ko: gramIndex(rows.map((r) => r.tk ?? '')), ...(synOf.length ? { syn: gramIndex(synText), synOf } : {}) };
}

// 모든 컨트롤이 물려받는 뿌리 클래스. 어느 컨트롤을 물어도 따라오므로 문맥 점수를 작게 준다.
const ROOTS = new Set(['sap.ui.base.Object', 'sap.ui.base.EventProvider', 'sap.ui.base.ManagedObject', 'sap.ui.core.Element', 'sap.ui.core.Control']);
const RANK = [1, 0.8, 0.65, 0.5, 0.4, 0.3];
// 질문이 "무슨 일이 생겼을 때"를 말하면 이벤트를 앞세운다.
const EVENT_CUE = /(이벤트|감지|시점|순간|받으려|받고\s*싶|받아|알고\s*싶|눌렀을|바뀌면|바뀔|바뀐|때마다|때\s*(실행|처리|알|할)|닫히면|선택하면|누르면|끝난)/;

/** 질문이 어느 컨트롤 얘기인지: 컨트롤 추천 상위 6개와 그 부모 클래스 → 0~1. 멤버는 부모 클래스에 선언된 것이 많다. */
export function classContext(rec: RecIndex, query: string, intents: IntentEntry[], prior?: Map<string, number>): Map<string, number> {
  const out = new Map<string, number>();
  recommend(rec, query, intents, RANK.length, prior, true).results.forEach((r, i) => {
    let cur: string | undefined = r.c.n;
    for (let depth = 0; cur && depth < 10; depth++, cur = rec.ext.get(cur)) {
      const w = RANK[i] * (ROOTS.has(cur) ? 0.3 : 0.9 ** depth);
      if (w > (out.get(cur) ?? 0)) out.set(cur, w);
    }
  });
  return out;
}

/** 점수 크기. 개발 질문(dev-codex.json)으로 정했다. */
export const M_CONTEXT = 1.5, M_KO = 40, M_PRIOR = 60, M_EVENT = 2.5;
/** 합성 질문(recSyn.ts)이 한국어 설명 겹침 점수를 대신할 때 곱하는 값. 개선용 질문에서는 4가 가장 높았지만 그 점수는 부풀 수 있어 3으로 했다. */
export const M_SYN = 3;
/** 점수 계수 모음(기본값은 위 상수와 같다). 실험 스크립트만 값을 바꾼다. */
/** 정적 임베딩 코사인 결합 가중(메서드). 고르는 규칙은 컨트롤과 같다. */
export const M_EMB = 0.5;
export const MP = {
  context: M_CONTEXT, ko: M_KO, prior: M_PRIOR, event: M_EVENT,
  name: 3, desc: 0.8, cls: 1.2, matchedMix: 0.5, nameMix: 0.6, prec: 0.6, decl: 0.12, dep: 0.35, nonCore: 0.7, me: 1.1, auto: 0.4, syn: M_SYN, gate: 0.4, autoW: 1, autoTau: 0.25, exp: EXP_WEIGHT, expMin: 0, emb: M_EMB, embNew: 30,
};
/** 사전 낱말이 없는 질문에서 멤버 한국어 설명 겹침 점수가 이 값 이상이어야 후보로 인정한다. */
export const MEMBER_KO_ONLY_MIN = 0.3;
export interface MemberContext { classes: Map<string, number>; prior?: Map<string, number> }

export function recommendMembers(index: MemberRecIndex, query: string, intents: IntentEntry[], limit = 8, ctx?: MemberContext, noEmb = false): MemberRecResult {
  const { terms, used } = interpret(query, intents, true);
  const best = new Map<string, MemberRec>();
  const cands: { i: number; rec: MemberRec }[] = [];
  const ko = gramScores(index.ko, query);
  if (MP.syn && index.syn && index.synOf) {
    let top = 0;
    for (const [j, v] of gramScores(index.syn, query)) { if (v > top) top = v; const i = index.synOf[j]; const x = v * MP.syn; if (x > (ko.get(i) ?? 0)) ko.set(i, x); }
    if (index.auto && index.autoOf && top < MP.autoTau) for (const [j, v] of gramScores(index.auto, query)) { const i = index.autoOf[j]; const x = v * MP.syn * MP.autoW; if (x > (ko.get(i) ?? 0)) ko.set(i, x); }
  }
  const ex = expandAssoc(index.assoc, query, terms);
  for (const [e, v] of ex) if (v < MP.expMin) ex.delete(e);
  const wantsEvent = EVENT_CUE.test(query);
  // 사전·영어 낱말이 없으면 한국어 설명 겹침만으로 후보를 낸다(MEMBER_KO_ONLY_MIN 미만은 제외). 한 곳에서 이름 겹침 계산은 건너뛴다.
  const koOnly = terms.size === 0 && !(MP.exp && ex.size);
  if (koOnly && ko.size === 0) return { results: [], used, terms };
  for (const [i, d] of index.docs.entries()) {
    let score = 0, matched = 0, nameHits = 0, tokenHits = 0;
    const why = { name: [] as string[], desc: [] as string[], cls: [] as string[] };
    let es = 0;
    if (MP.exp) for (const [t, w] of ex) {
      const idf = Math.log(1 + index.N / (1 + (index.df.get(t) ?? 0)));
      let s = 0;
      if (d.name.has(t)) s += MP.name;
      const tf = d.desc.filter((x) => x === t).length;
      if (tf) s += MP.desc * Math.min(tf, 2);
      if (d.cls.has(t)) s += MP.cls;
      es += idf * w * s;
    }
    for (const [t, w] of terms) {
      const idf = Math.log(1 + index.N / (1 + (index.df.get(t) ?? 0)));
      let s = 0;
      if (d.name.has(t)) { nameHits++; s += MP.name; why.name.push(t); }
      if (d.nameList.includes(t)) tokenHits++;
      const tf = d.desc.filter((x) => x === t).length;
      if (tf) { s += MP.desc * Math.min(tf, 2); why.desc.push(t); }
      if (d.cls.has(t)) { s += MP.cls; why.cls.push(t); }
      if (s) { matched++; score += idf * w * s; }
    }
    const cw = ctx?.classes.get(d.r.c) ?? 0, p = ctx?.prior?.get(`${d.r.c}#${d.r.n}`) ?? 0, k = ko.get(i) ?? 0;
    if (koOnly && k < MEMBER_KO_ONLY_MIN && !p) continue;
    if (koOnly && k >= MEMBER_KO_ONLY_MIN) { matched = 1; }
    // 낱말이 하나도 안 겹쳐도 한국어 설명·합성 질문과 충분히 겹치면(MP.gate 이상) 후보로 둔다.
    if ((!matched && !p && !es && k < MP.gate) || (!koOnly && used.length === 0 && terms.size >= 3 && matched < 2 && !p && k < MP.gate)) continue;
    if (terms.size) {
      score *= (1 - MP.matchedMix) + MP.matchedMix * (matched / terms.size);
      score *= 1 + MP.nameMix * (nameHits / terms.size);
    }
    // 이름 정밀도: 이름을 이루는 낱말 중 질문과 겹치는 비율. 질문과 무관한 낱말이 많이 붙은 긴 이름(isActionAreaAlwaysVisible)보다 setVisible 이 앞서게 한다.
    if (terms.size) score *= (1 - MP.prec) + MP.prec * (tokenHits / Math.max(1, d.nameList.length));
    // 공통 API 가산: 여러 클래스가 같은 이름을 선언하면 흔히 쓰는 API 일 가능성이 높다.
    score *= 1 + MP.decl * Math.log(index.declCount.get(d.key) ?? 1);
    if (d.r.f & FLAG.deprecated) score *= MP.dep;
    if (!isCore(d.r.c)) score *= MP.nonCore;
    if (d.r.k === 'm' || d.r.k === 'e') score *= MP.me; // 하고 싶은 일에는 메서드·이벤트가 속성보다 직접적인 경우가 많다
    if (wantsEvent && d.r.k === 'e') score *= MP.event;
    score += MP.ko * k + MP.exp * es;
    score *= 1 + MP.context * cw;
    // 이벤트마다 자동으로 생기는 detachX·fireX 는 "해제"나 "발생"을 말한 질문이 아니면 뒤로 보낸다(목록이 같은 이벤트의 변형으로 차지 않게).
    const auto = d.r.f & FLAG.accessor ? d.nameList[0] : '';
    if ((auto === 'detach' && !terms.has('detach') && !terms.has('remove')) || (auto === 'fire' && !terms.has('fire'))) score *= MP.auto;
    score += MP.prior * p;
    cands.push({ i, rec: { r: d.r, score, why, classes: index.declCount.get(d.key) ?? 1, ...(k >= 0.1 ? { ko: true } : {}), ...(p ? { task: true } : {}), ...(cw >= 0.5 ? { near: true } : {}) } });
  }
  // 임베딩 결합: 점수/최고점 + 가중 × 코사인. 후보에 없던 행도 코사인 상위 몇 개는 후보로 올린다(표시는 "한국어 설명의 비슷한 표현").
  const qv = MP.emb && index.emb && !noEmb && cands.length ? embedQuery(index.emb.m, query) : null;
  if (qv && index.emb) {
    const e = index.emb; let top = 0; for (const c of cands) if (c.rec.score > top) top = c.rec.score;
    const have = new Set<number>();
    for (const c of cands) { have.add(c.i); c.rec.score = (top ? c.rec.score / top : 0) + MP.emb * dot(e.docs, c.i, qv, e.m.K); }
    const extra: [number, number][] = [];
    index.docs.forEach((_, i) => { if (!have.has(i)) extra.push([i, dot(e.docs, i, qv, e.m.K)]); });
    extra.sort((a, b) => b[1] - a[1]);
    for (const [i, cs] of extra.slice(0, MP.embNew)) { const d = index.docs[i]; cands.push({ i, rec: { r: d.r, score: MP.emb * cs, why: { name: [], desc: [], cls: [] }, classes: index.declCount.get(d.key) ?? 1, ko: true } }); }
  }
  for (const { i, rec } of cands) { const key = index.docs[i].key, cur = best.get(key); if (!cur || rec.score > cur.score) best.set(key, rec); }
  const out = [...best.values()].sort((a, b) => b.score - a.score || a.r.n.localeCompare(b.r.n) || a.r.c.localeCompare(b.r.c));
  return { results: out.slice(0, limit), used, terms };
}
