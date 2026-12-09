import type { CheckItem, CheckState, CheckVerdict, KoDoc } from '../types.ts';

/** 판정 모델(표시 순서). 판정하지 않은 모델은 화면에 "대기"로 보인다. */
export const MODELS = ['claude', 'codex', 'gemini'] as const;
export const MODEL_NAME: Record<string, string> = { claude: 'Claude', codex: 'Codex', gemini: 'Gemini' };
export const CHECK_ORDER: CheckState[] = ['ok', 'warn', 'tr', 'draft'];
export const CHECK_LABEL: Record<CheckState, string> = { ok: '✓ 교차 검증됨', warn: '! 확인 필요', tr: 'AI 번역(공식 원문)', draft: 'AI 초안' };
export const VERDICT_LABEL: Record<CheckVerdict['v'], string> = { correct: '맞음', wrong: '틀림', no_evidence: '공식 근거 없음' };

const OFFICIAL_HOSTS = new Set(['ui5.sap.com', 'sapui5.hana.ondemand.com', 'help.sap.com']);
/** https 의 SAP 공식 사이트 주소만 통과(빌드에서 한 번, 화면에서 한 번 더 거른다). 아니면 null */
export function officialUrl(u: unknown): string | null {
  if (typeof u !== 'string') return null;
  try {
    const x = new URL(u);
    return x.protocol === 'https:' && OFFICIAL_HOSTS.has(x.hostname) && !x.username && !x.password ? x.href : null;
  } catch { return null; }
}

/** 링크 글자: "ui5.sap.com API 참조 · sap.m.Button (1.154.0)" */
export function urlLabel(u: string): string {
  const x = new URL(u);
  const api = /#\/api\/([^/?#]+)/.exec(x.hash)?.[1];
  const ver = /^\/(\d+\.\d+\.\d+)\//.exec(x.pathname)?.[1];
  if (api) return `${x.hostname} API 참조 · ${decodeURIComponent(api)}${ver ? ` (${ver})` : ''}`;
  return `${x.hostname} 공식 문서`;
}

/** 검증 대상 문장 목록(화면에 배지가 붙는 문장). 키는 결과 파일의 문장 경로와 같다. */
export function koSentences(ko: KoDoc): { id: string; text: string }[] {
  const out: { id: string; text: string }[] = [{ id: 'overview.summary', text: ko.overview.summary }];
  ko.overview.whenToUse.forEach((w, i) => out.push({ id: `overview.whenToUse[${i}].text`, text: w.text }));
  ko.overview.compare.forEach((c, i) => out.push({ id: `overview.compare[${i}].text`, text: c.text }));
  for (const [k, v] of Object.entries(ko.members)) out.push({ id: `members.${k}`, text: v.text });
  const u = ko.usage;
  u.prerequisites.forEach((x, i) => out.push({ id: `usage.prerequisites[${i}].text`, text: x.text }));
  u.exampleFlow.forEach((x, i) => out.push({ id: `usage.exampleFlow[${i}].text`, text: x.text }));
  u.recommended.forEach((x, i) => out.push({ id: `usage.recommended[${i}].text`, text: x.text }));
  return out.filter((x) => typeof x.text === 'string' && x.text.trim());
}

const DRAFT: CheckItem = { s: 'draft' };
/** 결과가 없는 문장은 AI 초안 */
export function checkOf(ko: KoDoc | null | undefined, id: string): CheckItem {
  const c = ko?.check?.[id];
  return c && CHECK_ORDER.includes(c.s) ? c : DRAFT;
}

export interface CheckSummary { total: number; counts: Record<CheckState, number>; judged: string[]; pending: string[] }
/** 머리 요약: 상태별 문장 수, 판정한 모델, 대기 중인 모델 */
export function checkSummary(ko: KoDoc): CheckSummary {
  const counts: Record<CheckState, number> = { ok: 0, warn: 0, tr: 0, draft: 0 };
  const judged = new Set<string>();
  const list = koSentences(ko);
  for (const { id } of list) {
    const c = checkOf(ko, id);
    counts[c.s]++;
    for (const v of c.r ?? []) judged.add(v.m);
    for (const v of c.tr?.oldR ?? []) judged.add(v.m);
  }
  return { total: list.length, counts, judged: MODELS.filter((m) => judged.has(m)), pending: MODELS.filter((m) => !judged.has(m)) };
}

const names = (ms: readonly string[]) => ms.map((m) => MODEL_NAME[m] ?? m).join('·');

/** "Claude·Codex 2개 중 2개 맞음" — 판정한 모델 수만 센다(판정하지 않은 모델을 분모에 넣지 않음). */
export function tally(r: CheckVerdict[]): string {
  if (!r.length) return '판정한 모델 없음';
  const n = (v: CheckVerdict['v']) => r.filter((x) => x.v === v).length;
  const parts = (['correct', 'wrong', 'no_evidence'] as const).filter((v) => n(v)).map((v) => `${n(v)}개 ${VERDICT_LABEL[v]}`);
  return `${names(r.map((x) => x.m))} ${r.length}개 중 ${parts.join(' · ')}`;
}

/** 확인 필요인 이유(판정에서 계산) */
export function reasonOf(c: CheckItem): string | null {
  if (c.s === 'draft') return c.d === 'changed' ? '판정한 뒤 문장이 바뀌어 이전 판정을 쓰지 않음' : '아직 판정하지 않음';
  if (c.s !== 'warn') return null;
  const r = c.r ?? [];
  if (!r.length) return '공식 근거 자료가 없어 판정하지 못함';
  const wrong = r.filter((x) => x.v === 'wrong');
  if (wrong.length) return `틀림 의견이 있음(${names(wrong.map((x) => x.m))})`;
  if (r.every((x) => x.v === 'no_evidence')) return `${r.length === 1 ? '판정한 모델이' : `${r.length}개 모델 모두`} 공식 문서에서 근거를 찾지 못함(틀렸다는 뜻은 아님)`;
  if (new Set(r.map((x) => x.v)).size > 1) return '판정이 엇갈림';
  if (r.length < 2) return '판정한 모델이 1개뿐임';
  return '인용이 공식 원문에서 확인되지 않음';
}

/** 아직 판정하지 않은 모델("대기") */
export const pendingOf = (done: string[]) => MODELS.filter((m) => !done.includes(m));
