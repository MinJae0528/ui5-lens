import type { Rec } from './recommend.ts';

export const WHERE: Record<string, string> = { name: '이름', desc: '공식 설명', mem: '멤버(속성·메서드 등) 이름' };

/** 추천 이유 문장 조각(어디에서 질문과 겹쳤는가). 추천 카드와 이름 검색의 제안 카드가 함께 쓴다. */
export function recWhere(r: Rec): string[] {
  const where = (Object.keys(WHERE) as (keyof Rec['why'])[]).filter((k) => r.why[k].length).map((k) => `${WHERE[k]}: ${[...new Set(r.why[k])].join(', ')}`);
  if (r.ko) where.push('한국어 설명의 비슷한 표현');
  if (r.task) where.push('미리 정리한 작업 목록의 비슷한 작업');
  return where;
}
