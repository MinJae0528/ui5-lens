import { useEffect, useRef } from 'react';
import type { Mode } from '../controller/route';

const TABS: { id: Mode; label: string; hint: string }[] = [
  { id: 'name', label: '이름으로 찾기', hint: '클래스·메서드 이름을 알 때' },
  { id: 'feature', label: '하고 싶은 일로 찾기', hint: '이름을 모를 때' },
  { id: 'browse', label: '라이브러리별 보기', hint: '목록을 훑어볼 때' },
  { id: 'guide', label: '공식 문서 목차', hint: '본문은 공식 사이트(영어)' },
  { id: 'concept', label: '개념 익히기', hint: '연결해서 읽기' },
];

/** `guide` 는 문서 목차 자료가 앱에 있을 때만 true 이고, 없으면 그 탭을 숨긴다. */
/** UI5 안에서 무엇을 어떻게 찾을지 고르는 줄(ABAP 은 상위 탭에서 따로 고른다). 탭을 누르면 그 방식의 화면으로 바뀐다. */
export function ModeTabs({ mode, onMode, docBase, guide }: { mode: Mode; onMode: (m: Mode) => void; docBase: string; guide: boolean }) {
  // 좁은 화면에서는 탭 줄이 옆으로 넘치므로, 지금 고른 탭이 보이게 줄만 옆으로 옮긴다.
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const box = nav.current, on = box?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!box || !on) return;
    const b = box.getBoundingClientRect(), t = on.getBoundingClientRect();
    if (t.left < b.left) box.scrollLeft -= b.left - t.left;
    else if (t.right > b.right) box.scrollLeft += t.right - b.right;
  }, [mode]);
  return (
    <nav ref={nav} className="mode-nav" aria-label="찾는 방법">
      <div className="mode-tabs" role="tablist" aria-label="찾는 방법">
        {TABS.filter((t) => guide || t.id !== 'guide').map((t) => (
          <button key={t.id} role="tab" id={`mode-${t.id}`} aria-selected={mode === t.id} className={`mode-tab ${mode === t.id ? 'on' : ''}`} title={t.hint} onClick={() => onMode(t.id)}>
            <span className="mt-label">{t.label}</span><span className="sr-only"> · {t.hint}</span>
          </button>
        ))}
      </div>
      {/* 외부 링크 묶음: 눈에 보이는 ↗ 표시는 쓰지 않는다. 새 탭으로 열린다는 안내는 화면 낭독기용 숨김 글자와 묶음 이름(aria-label)로만 전한다. */}
      <div className="mode-links ext-group" role="group" aria-label="공식 사이트(새 탭)">
        <span className="ext-label">공식 사이트<span className="sr-only"> (새 탭에서 열림)</span></span>
        <a href={`${docBase}/#/api`} target="_blank" rel="noreferrer noopener">API Reference</a>
        <a href={`${docBase}/#/controls`} target="_blank" rel="noreferrer noopener">Samples</a>
        <a href={`${docBase}/#/topic`} target="_blank" rel="noreferrer noopener">Documentation</a>
      </div>
    </nav>
  );
}
