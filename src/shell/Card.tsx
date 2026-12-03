import type { Candidate } from '../domain/search';
import { DepBadge, KoBadge } from '../ui';

function hl(text: string, q: string) {
  const i = q ? text.toLowerCase().indexOf(q.trim().toLowerCase()) : -1;
  if (i < 0) return text;
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + q.trim().length)}</mark>{text.slice(i + q.trim().length)}</>;
}

export function Card({ c, i, q, active, selected, onHover, onPick }: { c: Candidate; i: number; q: string; active: boolean; selected: boolean; onHover: () => void; onPick: () => void }) {
  const e = c.entry;
  return (
    <li id={`cand-${i}`} role="option" aria-selected={selected} className={`card ${active ? 'active' : ''} ${selected ? 'selected' : ''}`} onMouseMove={onHover} onClick={onPick}>
      <div className="card-head">
        <span className="card-name">{hl(e.n, q)}</span>
        {selected && <span className="badge b-sel">선택됨</span>}
      </div>
      <div className="badges">
        <span className="badge">{e.l}</span><span className="badge">{e.k}</span>
        <DepBadge since={e.d} /><KoBadge status={e.ko} mt={!!e.tk} />
      </div>
      <p className="card-sum">
        {e.kz ? e.kz : e.tk ? <>{e.tk} <span className="badge" title="AI가 번역한 초안입니다. 첫 문장만 번역했고 사람이 검토하지 않았습니다.">AI 번역</span></> : <><span className="lang">영어 원문</span> {e.t || '(공식 설명 없음)'}</>}
      </p>
      <p className="card-use"><b>이럴 때 씁니다</b> {e.ku ?? (e.tk ? '정리된 사용 상황 설명은 아직 없습니다 (위 문장은 공식 설명 첫 문장의 AI 번역).' : '한국어 설명이 아직 없어 공식 영어 설명만 보여 줍니다.')}</p>
      <p className="reasons">{c.reasons.join(' · ')}</p>
    </li>
  );
}
