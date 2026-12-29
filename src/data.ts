import { buildIndex, type CorpusEntry, type IntentEntry, type RecIndex } from './domain/recommend';
import { buildAnchorIndex } from './domain/nameAnchor';
import { findBlock, type LibBlock } from './domain/libPack';
import { prepareModel, unpackModel, type PackedModel } from './domain/recipeModel';
import type { HybridCtx } from './domain/hybrid';
import type { Recipe } from './domain/recipes';
import type { RecSyn } from './domain/recSyn';
import type { Assoc } from './domain/koMatch';
import { parseEmbed, type EmbedModel } from './domain/embed';
import type { LifeContext } from './domain/life';
import { expandMembers, KIND_NAME, type MemberRow, type RawMembers } from './domain/memberIndex';
import type { AbapDoc, CompareDoc, ConceptDoc, Alias, ApiDoc, Availability, IndexEntry, KoDoc, Meta, TcodeDoc, TopicNode, VersionList } from './types';

const BASE = `${import.meta.env.BASE_URL}data`;
async function getJson<T>(url: string, allow404 = false): Promise<T | null> {
  const res = await fetch(url);
  if (allow404 && res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status} · ${url}`);
  return res.json();
}
/** .json.gz 를 브라우저에서 직접 푼다 (서버가 Content-Encoding 을 붙여 이미 풀린 경우도 처리). */
async function getGz<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} · ${url}`);
  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf[0] === 0x1f && buf[1] === 0x8b) {
    const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).json();
  }
  return JSON.parse(new TextDecoder().decode(buf));
}

export interface Global { versions: VersionList; availability: Availability; aliases: Alias[] }
let globalP: Promise<Global> | null = null;
export function loadGlobal(force = false): Promise<Global> {
  if (!globalP || force) {
    globalP = Promise.all([getJson<VersionList>(`${BASE}/versions.json`), getGz<Availability>(`${BASE}/availability.json`).catch(() => getJson<Availability>(`${BASE}/availability.json`)), getJson<{ aliases: Alias[] }>(`${BASE}/aliases.json`)])
      .then(([versions, availability, al]) => ({ versions: versions!, availability: availability!, aliases: al!.aliases }))
      .catch((e) => { globalP = null; throw e; });
  }
  return globalP;
}

export interface VersionData { meta: Meta; index: IndexEntry[]; libOf: Map<string, string> }
const verCache = new Map<string, Promise<VersionData>>();
export function loadVersion(minor: string, force = false): Promise<VersionData> {
  let p = verCache.get(minor);
  if (!p || force) {
    p = Promise.all([getJson<Meta>(`${BASE}/v/${minor}/meta.json`), getGz<IndexEntry[]>(`${BASE}/v/${minor}/index.json.gz`)])
      .then(([meta, index]) => ({ meta: meta!, index, libOf: new Map(index.map((i) => [i.n, i.l])) }));
    p.catch(() => verCache.delete(minor));
    verCache.set(minor, p);
  }
  return p;
}

// 클래스 상세는 라이브러리 전체가 아니라 그 클래스가 든 블록(수 KB~수십 KB)만 바이트 범위로 받는다. 구조: scripts/lib-pack.mjs, 설계: docs/design-detail-split-2026-12-24.md
const blockIdxCache = new Map<string, Promise<Record<string, LibBlock[]>>>();
function loadBlockIdx(minor: string): Promise<Record<string, LibBlock[]>> {
  let p = blockIdxCache.get(minor);
  if (!p) {
    p = getGz<Record<string, LibBlock[]>>(`${BASE}/v/${minor}/lib/blocks.json.gz`);
    p.catch(() => blockIdxCache.delete(minor));
    blockIdxCache.set(minor, p);
  }
  return p;
}
/** 주소로 상세를 바로 열 때, 색인을 받는 동안 블록 위치표(수 KB)를 미리 받아 둔다. 상세를 안 여는 화면에서는 부르지 않는다. */
export function warmDetail(minor: string): void { loadBlockIdx(minor).catch(() => undefined); }
const blockCache = new Map<string, Promise<Map<string, ApiDoc>>>();
function loadBlock(minor: string, lib: string, blk: LibBlock): Promise<Map<string, ApiDoc>> {
  const key = `${minor}/${lib}@${blk[1]}`;
  let p = blockCache.get(key);
  if (!p) {
    p = fetchBlock(`${BASE}/v/${minor}/lib/${encodeURIComponent(lib)}.pack`, blk).then((arr) => new Map(arr.map((d) => [d.name, d])));
    p.catch(() => blockCache.delete(key)); // 실패하면 다음 시도에서 다시 받는다
    blockCache.set(key, p);
  }
  return p;
}
/** 범위 요청이 한 번이라도 어긋나면(호스트가 범위를 무시하거나 다시 압축함) 이후에는 처음부터 전체 받기로 간다. */
let rangeBroken = false;
async function fetchBlock(url: string, blk: LibBlock): Promise<ApiDoc[]> {
  const [, off, len] = blk;
  if (!rangeBroken) {
    const res = await fetch(url, { headers: { Range: `bytes=${off}-${off + len - 1}` } }); // 네트워크 끊김은 그대로 오류로 올린다
    if (res.status >= 400) throw new HttpError(res.status, url);
    const buf = new Uint8Array(await res.arrayBuffer());
    // 206: 요청한 블록만 왔다. 200: 범위를 무시하고 전체를 보낸 호스트라 필요한 곳만 쓴다.
    const part = res.status === 206 ? buf : res.status === 200 && buf.length >= off + len ? buf.subarray(off, off + len) : null;
    if (part && part.length === len) {
      try { return await gunzipJson<ApiDoc[]>(part); } catch { /* 푸는 데 실패 = 범위가 어긋남(호스트가 다시 압축 등) */ }
    }
    rangeBroken = true;
  }
  const all = await fetchWhole(url);
  if (all.length < off + len) { wholeCache.delete(url); throw new Error(`블록 위치가 파일 밖입니다 · ${url}`); }
  return gunzipJson<ApiDoc[]>(all.subarray(off, off + len));
}
/** 전체 받기 대체 경로. 같은 파일을 동시에 여러 번 받지 않도록 요청을 공유한다. */
const wholeCache = new Map<string, Promise<Uint8Array<ArrayBuffer>>>();
function fetchWhole(url: string): Promise<Uint8Array<ArrayBuffer>> {
  let p = wholeCache.get(url);
  if (!p) {
    p = fetch(url).then(async (res) => { if (!res.ok) throw new HttpError(res.status, url); return new Uint8Array(await res.arrayBuffer()); });
    p.catch(() => wholeCache.delete(url));
    wholeCache.set(url, p);
  }
  return p;
}
class HttpError extends Error { constructor(status: number, url: string) { super(`HTTP ${status} · ${url}`); } }
async function gunzipJson<T>(buf: Uint8Array<ArrayBuffer>): Promise<T> {
  const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).json();
}
const indexNames = new WeakMap<IndexEntry[], Map<string, IndexEntry>>();
function indexByName(v: VersionData): Map<string, IndexEntry> {
  let m = indexNames.get(v.index);
  if (!m) { m = new Map(v.index.map((e) => [e.n, e])); indexNames.set(v.index, m); }
  return m;
}
export class NotInVersion extends Error {}
export async function loadApi(v: VersionData, name: string): Promise<ApiDoc> {
  const lib = v.libOf.get(name);
  if (!lib) throw new NotInVersion(`${name}은(는) UI5 ${v.meta.version}의 공식 자료에 없습니다.`);
  const blk = findBlock((await loadBlockIdx(v.meta.minor))[lib] ?? [], name);
  const doc = blk ? (await loadBlock(v.meta.minor, lib, blk)).get(name) : undefined;
  if (!doc) throw new Error(`${name}: ${lib} 자료가 앱에 담겨 있지 않음`);
  return doc;
}
export async function loadKo(name: string): Promise<KoDoc | null> {
  return getJson<KoDoc>(`${BASE}/ko/${encodeURIComponent(name)}.json`, true);
}
/** koError: 한국어 자료를 불러오다 실패한 이유(없으면 null). ko 가 null 이고 koError 도 null 이면 “아직 준비되지 않음”이다. */
export interface Detail { chain: ApiDoc[]; ko: KoDoc | null; koError: string | null; chainErrors: string[] }
/** 선택한 API + 부모 체인 + 한국어 층. 자기 자신의 조회가 실패하면 throw (가짜 데이터로 대체하지 않음). */
/** 클래스 상세 요청이 끝난 횟수. 이름 검색용 멤버 색인(수백 KB)은 주소로 상세를 바로 열 때 상세가 먼저 그려지도록 첫 상세가 끝난 뒤에 받는다. */
let detailSettled = 0;
const detailWaiters: (() => void)[] = [];
export function loadDetail(v: VersionData, name: string): Promise<Detail> {
  return loadDetailNow(v, name).finally(() => { detailSettled++; detailWaiters.splice(0).forEach((f) => f()); });
}
/** expectDetail 이 true 면 첫 상세가 끝날 때까지(최대 4초) 기다린다. 시간 제한이 있어 상세가 안 열리는 화면에서도 막히지 않는다. */
function afterDetail(expectDetail: boolean): Promise<void> {
  if (!expectDetail || detailSettled > 0) return Promise.resolve();
  return new Promise((resolve) => {
    const t = setTimeout(resolve, 4000);
    detailWaiters.push(() => { clearTimeout(t); resolve(); });
  });
}
async function loadDetailNow(v: VersionData, name: string): Promise<Detail> {
  // 부모 이름은 색인(x)에 이미 있으므로 조상 블록을 한꺼번에 요청한다. 색인과 실제 문서가 다르면 아래 반복이 하나씩 받아 바로잡는다.
  const early = new Map<string, Promise<ApiDoc>>();
  const byName = indexByName(v);
  for (let n: string | null | undefined = name, i = 0; n && i < 30 && !early.has(n); n = byName.get(n)?.x, i++) {
    const pr = loadApi(v, n); pr.catch(() => undefined); // 실패는 아래에서 처리한다(처리 안 된 거부 방지)
    early.set(n, pr);
  }
  const get = (n: string) => early.get(n) ?? loadApi(v, n);
  const self = await get(name);
  const chain = [self];
  const chainErrors: string[] = [];
  let cur = self.extends;
  while (cur) {
    try { const p = await get(cur); chain.push(p); cur = p.extends; }
    catch (e) { chainErrors.push(`${cur}: ${(e as Error).message}`); break; }
  }
  // 한국어 파일이 있는지는 색인(ko 상태)이 알려 준다. 파일이 없는 API 는 요청하지 않으므로, 개발 서버처럼 없는 파일에 HTML 을 돌려주는
  // 호스트에서도 “준비 안 됨”을 “조회 실패”로 오해하지 않는다. 파일이 있어야 하는데 못 읽으면 그때만 실패로 알린다.
  let ko: KoDoc | null = null, koError: string | null = null;
  const hasKo = (v.index.find((e) => e.n === name)?.ko ?? 'none') !== 'none';
  if (hasKo) { try { ko = await loadKo(name); if (!ko) koError = '한국어 파일이 색인에는 있지만 서버에 없습니다'; } catch (e) { koError = String((e as Error).message ?? e); } }
  return { chain, ko, koError, chainErrors };
}

/** 멤버별 버전 가용성: "p:속성명" 등 -> 버전 순서(availability.versions)대로 0/1/2 문자열. 해시 샤드 8개. */
export type MemberLife = Record<string, string>;
const SHARDS = 8;
const shardCache = new Map<number, Promise<Record<string, MemberLife>>>();
export async function loadMemberLife(symbol: string): Promise<MemberLife | null> {
  const i = [...symbol].reduce((a, c) => a + c.charCodeAt(0), 0) % SHARDS;
  let p = shardCache.get(i);
  if (!p) { p = getGz<Record<string, MemberLife>>(`${BASE}/members/${i}.json.gz`); p.catch(() => shardCache.delete(i)); shardCache.set(i, p); }
  return (await p)[symbol] ?? null;
}

/** 기능 추천용: 선택한 버전의 공식 클래스 말뭉치(이름·설명 앞부분·멤버 이름)와 한국어→영어 용어 사전. */
const intentCache = new Map<string, Promise<RecIndex>>();
export function loadRecIndex(minor: string): Promise<RecIndex> {
  let p = intentCache.get(minor);
  if (!p) { p = Promise.all([getGz<CorpusEntry[]>(`${BASE}/v/${minor}/intent.json.gz`), loadRecSyn(), loadAssoc(), loadEmbed()]).then(([c, s, a, e]) => buildIndex(c, s?.c, undefined, a ?? undefined, e ?? undefined)); p.catch(() => intentCache.delete(minor)); intentCache.set(minor, p); }
  return p;
}
/** 합성 학습 질문(버전과 무관, 기준 버전에서 이름 검증). 못 불러오면 null 로 두어 질문 문장 없이 이전처럼 추천한다. */
let synP: Promise<RecSyn | null> | null = null;
export function loadRecSyn(): Promise<RecSyn | null> {
  if (!synP) synP = getJson<RecSyn>(`${BASE}/rec-syn.json`).catch(() => null);
  return synP;
}
/** 한국어→영어 용어 연관 사전(빌드가 영어·한국어 설명 쌍에서 학습). 못 불러오면 null 로 두어 사전 확장 없이 이전처럼 추천한다. */
let assocP: Promise<Assoc | null> | null = null;
export function loadAssoc(): Promise<Assoc | null> {
  if (!assocP) assocP = getJson<Assoc>(`${BASE}/assoc.json`).catch(() => null);
  return assocP;
}
/** 작은 정적 임베딩(순수 JS 내적용, 0.6MB). 하고 싶은 일로 찾기를 처음 쓸 때만 받는다. 못 불러오면 null 로 두어 임베딩 없이 이전처럼 추천한다. */
let embedP: Promise<EmbedModel | null> | null = null;
export function loadEmbed(): Promise<EmbedModel | null> {
  if (!embedP) embedP = fetch(`${BASE}/embed-model.bin.gz`).then(async (res) => {
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = new Uint8Array(await res.arrayBuffer());
    const raw = buf[0] === 0x1f && buf[1] === 0x8b ? await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
    return parseEmbed(raw as ArrayBuffer);
  }).catch(() => null);
  return embedP;
}
/** 하고 싶은 일 탭을 열 때 부르는 미리 받기. 입력 전에 모델과 사전을 받아 두어 첫 검색 지연을 줄인다. 실패하면 null 로 두어 이전처럼 동작한다. 첫 화면·이름 검색에서는 부르지 않는다. */
export function preloadFeature(): void {
  void loadEmbed(); void loadRecSyn(); void loadAssoc();
}
let intentsP: Promise<IntentEntry[]> | null = null;
export function loadIntents(): Promise<IntentEntry[]> {
  if (!intentsP) { intentsP = getJson<{ intents: IntentEntry[] }>(`${BASE}/intents.json`).then((j) => j!.intents); intentsP.catch(() => { intentsP = null; }); }
  return intentsP;
}

export interface RecEval { minor: string; at: string; fresh: { n: number; top1: number; top3: number; top8: number } }
let evalP: Promise<RecEval | null> | null = null;
export function loadRecEval(): Promise<RecEval | null> {
  if (!evalP) evalP = getJson<RecEval>(`${BASE}/recommend-eval.json`, true).catch(() => null);
  return evalP;
}

/** 추천 메서드·이벤트(멤버) 자체 평가 결과. 없으면 null. */
/** fresh2: 마지막 개선 뒤 한 번만 잰 질문 세트(공개 수치). dev·fresh 는 개선에 참고한 세트라 공개하지 않는다. */
export interface MemberRecEval { minor: string; at: string; fresh2: { n: number; top3: number; top8: number } }
let memberEvalP: Promise<MemberRecEval | null> | null = null;
export function loadMemberRecEval(): Promise<MemberRecEval | null> {
  if (!memberEvalP) memberEvalP = getJson<MemberRecEval>(`${BASE}/recommend-members-eval.json`, true).catch(() => null);
  return memberEvalP;
}

/** 버전별 존재 여부 해석(domain/life)에 필요한 정보만 뽑아 넘긴다. */
export const lifeCtx = (g: Global): LifeContext => ({ order: g.availability.versions, versions: g.versions.versions });

async function getGzOptional<T>(url: string): Promise<T | null> {
  const res = await fetch(url);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status} · ${url}`);
  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf[0] === 0x1f && buf[1] === 0x8b) return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  return JSON.parse(new TextDecoder().decode(buf));
}

/** 선택한 버전의 멤버 색인(메서드·속성·이벤트 이름 검색, 기능 추천 멤버용). 처음 필요할 때 한 번만 불러온다. */
const memberCache = new Map<string, Promise<MemberRow[]>>();
export function loadMemberRows(minor: string, waitDetail = false): Promise<MemberRow[]> {
  let p = memberCache.get(minor);
  if (!p) {
    p = afterDetail(waitDetail).then(() => Promise.all([getGz<RawMembers>(`${BASE}/v/${minor}/members.json.gz`), getGz<string[]>(`${BASE}/v/${minor}/members-ko.json.gz`).catch(() => null)]).then(([raw, ko]) => expandMembers(raw, ko)));
    p.catch(() => memberCache.delete(minor));
    memberCache.set(minor, p);
  }
  return p;
}

/** 문서 가이드 목차. 버전에 목차가 없으면 null(1.38 등). */
let abapP: Promise<AbapDoc> | null = null;
/** ABAP 기본 문법 사전(버전과 무관) */
export function loadAbap(): Promise<AbapDoc> {
  if (!abapP) { const p = getJson<AbapDoc>(`${BASE}/abap/basics.json`).then((d) => d as AbapDoc); p.catch(() => { abapP = null; }); abapP = p; }
  return abapP;
}

let conceptP: Promise<ConceptDoc> | null = null;
/** UI5 개념(버전과 무관) */
export function loadConcepts(): Promise<ConceptDoc> {
  if (!conceptP) { const p = getJson<ConceptDoc>(`${BASE}/ui5/concepts.json`).then((d) => d as ConceptDoc); p.catch(() => { conceptP = null; }); conceptP = p; }
  return conceptP;
}

let compareP: Promise<CompareDoc> | null = null;
/** ABAP 헷갈리는 짝 비교(버전과 무관) */
export function loadCompare(): Promise<CompareDoc> {
  if (!compareP) { const p = getJson<CompareDoc>(`${BASE}/abap/compare.json`).then((d) => d as CompareDoc); p.catch(() => { compareP = null; }); compareP = p; }
  return compareP;
}

let tcodeP: Promise<TcodeDoc> | null = null;
/** ABAP tcode 사전(버전과 무관) */
export function loadTcodes(): Promise<TcodeDoc> {
  if (!tcodeP) { const p = getJson<TcodeDoc>(`${BASE}/abap/tcodes.json`).then((d) => d as TcodeDoc); p.catch(() => { tcodeP = null; }); tcodeP = p; }
  return tcodeP;
}

const topicCache = new Map<string, Promise<TopicNode[] | null>>();
export function loadTopics(minor: string): Promise<TopicNode[] | null> {
  let p = topicCache.get(minor);
  if (!p) { p = getGzOptional<TopicNode[]>(`${BASE}/v/${minor}/topics.json.gz`); p.catch(() => topicCache.delete(minor)); topicCache.set(minor, p); }
  return p;
}

/** 하이브리드 추천 자료: 소형 분류 모델 + 레시피 + 이름 앵커 색인. 처음 필요할 때 한 번만 불러온다. */
const hybridCache = new Map<string, Promise<HybridCtx>>();
export function loadHybrid(minor: string): Promise<HybridCtx> {
  let p = hybridCache.get(minor);
  if (!p) {
    p = Promise.all([
      getJson<PackedModel>(`${BASE}/recipe-model.v2.json`),
      getJson<{ recipes: Recipe[] }>(`${BASE}/recipes.json`),
      getGz<{ n: string; b: string; x: string | null; k: string }[]>(`${BASE}/v/${minor}/index.json.gz`),
      loadMemberRows(minor), loadIntents(),
    ]).then(([model, rj, idx, rows, intents]) => {
      const classes = new Set(idx.map((e) => e.n));
      const members = new Set(rows.map((r) => `${r.c}#${KIND_NAME[r.k]}:${r.n}`));
      return {
        pm: prepareModel(unpackModel(model!)), recipes: rj!.recipes, anchors: buildAnchorIndex(idx, rows), intents,
        hasClass: (c: string) => classes.has(c), hasMember: (c: string, k: string, n: string) => members.has(`${c}#${k}:${n}`),
      };
    });
    p.catch(() => hybridCache.delete(minor));
    hybridCache.set(minor, p);
  }
  return p;
}

export interface HybridEval { minor: string; covered: { n: number; hit: number; accepted: number; acceptedHit: number }; uncovered: { n: number; hit: number } }
export function loadHybridEval(): Promise<HybridEval | null> { return getJson<HybridEval>(`${BASE}/hybrid-eval.json`, true); }
