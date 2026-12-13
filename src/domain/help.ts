// 사용 설명서 패널의 바로가기 주소와 Esc 규칙(순수 함수).
import { parse, serialize } from '../controller/routeState.ts';

export const HELP_LINKS = {
  search: '#?q=Table',
  detail: '#?api=sap.m.Table',
  versions: '#?api=sap.m.Table&tab=versions',
  examples: '#?api=sap.m.Table&tab=examples',
  feature: '#?m=feature',
  browse: '#?m=browse',
  guide: '#?m=guide',
  concept: '#?m=concept',
  abap: '#?m=abap',
  tcode: '#?m=abap&az=tcode',
  compare: '#?m=abap&az=compare',
} as const;

/** 주소에 UI5 버전이 있으면 유지한다. 빼면 마지막에 고른 버전으로 되돌아가 화면을 다시 불러온다. */
export const helpHref = (hash: string, v: string): string => (v ? serialize({ ...parse(hash), v }) : hash);

/** 글자가 든 입력칸의 Esc 는 검색어 지우기, 선택 상자의 Esc 는 목록 닫기에 쓰인다. 그 밖의 Esc 는 설명서를 닫는다. */
export function escClosesHelp(key: string, target: { tagName?: string; value?: string } | null): boolean {
  if (key !== 'Escape') return false;
  if (target?.tagName === 'SELECT') return false;
  return !((target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') && target.value);
}
