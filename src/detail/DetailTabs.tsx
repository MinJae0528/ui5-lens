import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { nextTabIndex } from '../domain/tabKeys';

export type DetailTab = { id: string; label: React.ReactNode };

/**
 * API·항목 상세의 탭 줄(교차 검증 권고 4).
 * - 탭이 한 줄에 다 안 들어가면 오른쪽 끝을 흐리게 하고 "더 보기" 버튼을 띄운다. 끝까지 넘기면 둘 다 사라진다.
 * - 키보드: 탭 묶음에는 Tab 키 한 번(선택된 탭)으로 들어오고, ← → Home End 로 옮긴다(ProductTabs 와 같은 방식, 옮기면 바로 선택).
 * - "더 보기"는 마우스용 보조 버튼이다. 키보드는 화살표로, 화면 낭독기는 탭 목록 전체를 읽으므로 Tab 순서와 낭독에서 뺀다.
 */
export function DetailTabs({ tabs, cur, onTab, label }: { tabs: readonly DetailTab[]; cur: string; onTab: (id: string) => void; label: string }) {
  const listRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [edge, setEdge] = useState({ l: false, r: false });

  const measure = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const l = el.scrollLeft > 1, r = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setEdge((e) => (e.l === l && e.r === r ? e : { l, r }));
  }, []);

  // 탭 이름(개수)이 바뀌거나 창 폭이 바뀌면 다시 잰다
  useLayoutEffect(measure);
  useEffect(() => {
    const el = listRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  // 선택된 탭이 가려져 있으면 탭 줄만 가로로 넘겨 보이게 한다(페이지 세로 위치는 건드리지 않음)
  useEffect(() => {
    const el = listRef.current, b = el?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!el || !b) return;
    const L = el.getBoundingClientRect(), R = b.getBoundingClientRect();
    if (R.left < L.left) el.scrollLeft -= L.left - R.left + 8;
    else if (R.right > L.right - 40) el.scrollLeft += R.right - L.right + 48; // 흐림 영역(40px) 밖까지
  }, [cur]);

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const n = nextTabIndex(e.key, i, tabs.length);
    if (n === null) return;
    e.preventDefault();
    onTab(tabs[n].id);
    btnRefs.current[n]?.focus({ preventScroll: true });
  };

  const more = () => listRef.current?.scrollBy({ left: Math.max(120, listRef.current.clientWidth * 0.6), behavior: 'smooth' });

  return (
    <div className={`tabs-wrap${edge.l ? ' more-l' : ''}${edge.r ? ' more-r' : ''}`}>
      <div className="tabs" role="tablist" aria-label={label} ref={listRef} onScroll={measure}>
        {tabs.map((t, i) => (
          <button
            key={t.id} ref={(el) => { btnRefs.current[i] = el; }} role="tab" aria-selected={cur === t.id} tabIndex={cur === t.id ? 0 : -1}
            className={`tab ${cur === t.id ? 'on' : ''}`} onClick={() => onTab(t.id)} onKeyDown={(e) => onKey(e, i)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {edge.r && <button type="button" className="tabs-more" tabIndex={-1} aria-hidden="true" onClick={more}>더 보기 ▸</button>}
    </div>
  );
}
