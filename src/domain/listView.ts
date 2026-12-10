import type { IndexEntry } from '../types';

/** 왼쪽 목록 줄의 설명. 검색 카드(Card.tsx)와 같은 순서: 직접 쓴 한국어, 자동 번역, 영어 원문. */
export function listSummary(e: Pick<IndexEntry, 'kz' | 'tk' | 't'>): { text: string; source: 'kz' | 'tk' | 'en' } {
  if (e.kz) return { text: e.kz, source: 'kz' };
  if (e.tk) return { text: e.tk, source: 'tk' };
  return { text: e.t, source: 'en' };
}

/** 예제 탭 이름 옆 표시. 한국어 자료를 불러오지 못했으면(loadFailed) 있다/없다고 말하지 않는다. 자료가 아예 없으면(null) 없음. */
export function examplesMark(ko: { examples?: unknown[] } | null, loadFailed = false): '있음' | '없음' | null {
  if (loadFailed) return null;
  if (!ko) return '없음';
  return ko.examples && ko.examples.length > 0 ? '있음' : '없음';
}
