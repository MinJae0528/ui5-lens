export type KoStatus = 'none' | 'draft' | 'reviewed' | 'stale';
export interface IndexEntry { p?: 0; n: string; b: string; l: string; k: string; s: string | null; d: string | true | null; x: string | null; t: string; ko: KoStatus; kz?: string | null; ku?: string | null; tk?: string }
export interface Alias { term: string; apis: string[] }
export interface Meta {
  minor: string; version: string; fetchedAt: string; builtAt: string; docBase: string; dataKind: 'official' | 'demo';
  libraries: Record<string, { symbols: number; apiJsonVersion: string | null }>; noApiJson: string[];
  counts: { searchable: number; detailedKo: number; reviewedKo: number; members?: number; topics?: number };
}
export interface VersionInfo { minor: string; version: string; support: string | null; lts: boolean; eom: string | null; eocp: string | null; sapuiversion: string | null; frontendserver: string | null }
export interface VersionList { baseMinor: string; discoveredAt: string; versions: VersionInfo[] }
export interface Availability { versions: string[]; symbols: Record<string, string> }
export interface Deprecation { since: string | null; text: string }
/** 공식 참고 링크. kind: fiori 디자인 가이드 / topic 문서 가이드 / url 외부 / api 다른 API / text 설명만 */
export interface Ref { kind: 'fiori' | 'topic' | 'url' | 'api' | 'text'; text: string; url?: string; key?: string; api?: string; member?: string | null }
export interface ExampleCode { caption: string | null; text: string }
export interface Experimental { since: string | null; text: string }
export interface Throws { type: string | null; description: string }
/** 정규화 때 해시 밖에 덧붙이는 공식 추가 정보(없으면 생략) */
interface Extras { experimental?: Experimental; allowedFor?: string[]; references?: Ref[]; examples?: ExampleCode[] }
interface Base extends Extras { kd?: string; name: string; since: string | null; deprecated: Deprecation | null; visibility: string; description: string }
export interface Param { name: string; type?: string; optional?: boolean; defaultValue?: string | null; description?: string }
export interface Prop extends Base { type: string; defaultValue: unknown; group: string | null; methods: string[]; bindable?: boolean }
export interface Aggr extends Base { type: string; cardinality: string; singularName: string | null; isDefault: boolean; methods: string[] }
export interface Assoc extends Base { type: string; cardinality: string; singularName: string | null; methods: string[] }
export interface Evt extends Base { allowPreventDefault: boolean; parameters: Param[] }
export interface Meth extends Base { static: boolean; accessorOf: { kind: string; name: string } | null; parameters: Param[]; returnValue: { type: string; description: string } | null; throws?: Throws[] }
export interface ApiDoc {
  kd?: string; name: string; basename: string; library: string; kind: string; visibility: string; since: string | null; deprecated: Deprecation | null;
  extends: string | null; implements: string[]; stereotype: string | null; module: string | null; description: string; sourceUrl: string;
  properties: Prop[]; aggregations: Aggr[]; associations: Assoc[]; events: Evt[]; methods: Meth[];
  enumValues: { name: string; value: unknown; description: string }[];
  typedefProperties: Param[]; constructorParams: Param[]; officialHash: string;
  abstract?: boolean; final?: boolean; experimental?: Experimental; allowedFor?: string[]; references?: Ref[]; examples?: ExampleCode[];
  ctor?: { description: string; references: Ref[]; examples: ExampleCode[]; allowedFor: string[] };
}
export interface AbapLink { label: string; site: string; url: string }
/** 공식 원문을 AI 가 번역한 문장의 출처. 화면은 url 로 가는 표시를 문장 끝에 붙인다 */
export interface Official { url: string }
/** 몇 번째 줄인지(0부터) 별 출처 */
export type OfficialLines = Record<string, Official | undefined>
export interface AbapEntry { id: string; term: string; group: string; summary: string; whenToUse: string; syntax: string; notes: string[]; links: AbapLink[]; /** 공식 링크가 없는 항목의 근거 문구 */ basis?: string; summaryOfficial?: Official; whenToUseOfficial?: Official; notesOfficial?: OfficialLines }
export interface AbapDoc { category: string; title: string; provenance: { generator: string; review: string; executed: boolean; note: string; linkSource: string; checkedAt: string }; sites: Record<string, string>; entries: AbapEntry[] }
/** tcode 사전: 입력 → 열리는 화면, 할 수 있는 일, 이어서 쓰는 tcode */
export interface TcodeRoute { input: string; opens: string; when: string }
export interface TcodeCommand { cmd: string; does: string; confirm: string }
export interface Tcode {
  id: string; code: string; name: string; group: string; summary: string; keywords: string; kind?: 'command';
  routes: TcodeRoute[]; does: string[]; inClass: string; notes: string[]; related: { id: string; why: string }[];
  concept?: { id: string; label: string }; commands?: TcodeCommand[]; links: AbapLink[];
  summaryOfficial?: Official; doesOfficial?: OfficialLines; notesOfficial?: OfficialLines;
}
/** 헷갈리는 짝: 비슷한 두세 개념을 나란히 비교. rows 의 각 줄은 [항목, ...heads 마다 한 칸] */
export interface CompareEntry { id: string; title: string; tagline: string; diff: string; heads: string[]; rows: string[][]; related: [string, string][]; diffOfficial?: Official; rowsOfficial?: OfficialLines }
export interface CompareDoc { category: string; title: string; provenance: { generator: string; review: string; executed: boolean; note: string; checkedAt: string }; entries: CompareEntry[] }
export interface TcodeDoc { category: string; title: string; provenance: AbapDoc['provenance']; sites: Record<string, string>; groups: string[]; entries: Tcode[] }
/** UI5 개념(버전과 무관). text 의 [[id|글자]] 가 개념 사이의 링크이고, 백링크는 화면이 계산한다 */
export interface ConceptEntry {
  id: string; group: string; term: string; layer: string; summary: string; text: string; next: { id: string; label: string }[];
  whenToUse: string; code: { label: string; text: string }[]; notes: string[]; apis: { name: string; why: string }[];
  links: { label: string; topic: string }[]; /** 공식 문서 링크가 없는 항목의 근거 문구 */ basis?: string;
}
export interface ConceptDoc { title: string; provenance: { generator: string; review: string; executed: boolean; note: string; checkedAt: string }; docVersion: string; docBase: string; groups: string[]; start: string; entries: ConceptEntry[] }
/** 문서 가이드 목차: [key, 제목, 하위 목록 | 0] */
export type TopicNode = [string, string, TopicNode[] | 0];
export interface Tagged { text: string; kind?: 'official' | 'service'; basis?: string }
export interface KoExample {
  id: string; title: string; kind: string; ai: boolean; description: string; code: string; check: string;
  verification: { status: 'passed' | 'failed' | 'unverified'; requestedVersion?: string; actualVersion?: string | null; ranAt?: string; check?: string; detail?: string };
}
export interface KoDoc {
  api: string; baseMinor: string; hashes: Record<string, string>;
  provenance: { ui5Version: string; checkedAt: string; generator: string; ai: boolean; review: string; reviewNote?: string; depth?: 'brief' };
  basedOn: { officialHash: string; stampedAt?: string };
  overview: {
    summary: string; summaryBasis?: string; whenToUse: Tagged[];
    compare: { api: string; text: string; basis: string; kind: string }[];
    related: { api: string; role: string }[];
  };
  members: Record<string, { text: string }>;
  usage: { prerequisites: Tagged[]; exampleFlow: (Tagged & { step: number })[]; recommended: Tagged[] };
  examples: KoExample[];
  /** 문장별 교차 검증 결과(빌드 때 docs/cross-check/results/ko 에서 붙임). 키는 문장 경로(예: overview.summary, members.method:onInit). 없는 문장은 AI 초안. */
  check?: Record<string, CheckItem>;
}
/** 문장 상태: ok AI 검증 완료(Claude·Codex 모두 통과) · warn 확인 필요 · tr AI 번역(공식 원문) · draft AI 초안 */
export type CheckState = 'ok' | 'warn' | 'tr' | 'draft';
export interface CheckVerdict { m: string; v: 'correct' | 'wrong' | 'no_evidence'; /** 공식 원문에서 프로그램으로 찾은 인용(있을 때만) */ q?: string }
export interface CheckItem {
  s: CheckState;
  r?: CheckVerdict[];
  /** 공식 근거 URL(https SAP 공식 사이트만) */ u?: string;
  tr?: { en: string; at: string; by: string; chk: { m: string; v: 'same' | 'diff' }[]; old?: string; oldR?: CheckVerdict[] };
  /** changed: 판정 뒤 문장이 바뀌어 이전 판정을 쓰지 않음 */ d?: 'changed';
}
export type MemberKind = 'property' | 'method' | 'event' | 'aggregation' | 'association';
