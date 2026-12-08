/**
 * 탭 묶음 키보드 이동(WAI-ARIA 탭 패턴): ← → 는 끝에서 반대쪽 끝으로 돌고, Home·End 는 처음·끝.
 * 탭 이동 키가 아니면 null(기본 동작 그대로).
 */
export function nextTabIndex(key: string, i: number, n: number): number | null {
  if (n <= 0) return null;
  if (key === 'ArrowRight') return (i + 1) % n;
  if (key === 'ArrowLeft') return (i - 1 + n) % n;
  if (key === 'Home') return 0;
  if (key === 'End') return n - 1;
  return null;
}
