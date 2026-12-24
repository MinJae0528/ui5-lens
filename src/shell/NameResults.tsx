import { useState } from 'react';
import type { KindFilter } from '../controller/route';
import type { Item } from '../controller/useSearchController';
import { FLAG, KIND_LABEL, type KindChar, type MemberGroup, type MemberRow } from '../domain/memberIndex';
import type { Candidate } from '../domain/search';
import { recWhere } from '../domain/recWhere';
import type { RecResult } from '../domain/recommend';
import { DepBadge } from '../ui';
import { Card } from './Card';

function hl(text: string, q: string) {
  const t = q.includes('#') ? q.split('#').pop()! : q;
  const i = t ? text.toLowerCase().indexOf(t.trim().toLowerCase()) : -1;
  if (i < 0) return text;
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + t.trim().length)}</mark>{text.slice(i + t.trim().length)}</>;
}

const PILLS: { id: KindFilter; label: string }[] = [
  { id: 'all', label: '전체' }, { id: 'c', label: '클래스' }, { id: 'm', label: '메서드' }, { id: 'p', label: '속성' }, { id: 'e', label: '이벤트' }, { id: 'a', label: '구성 요소·연결' },
];

/** 메서드(멤버) 이름 한 묶음: 같은 이름을 선언한 클래스들을 칩으로 보여 주고, 누르면 그 클래스의 멤버 상세로 간다. */
function MemberCard({ g, i, q, active, onHover, onOpen }: { g: MemberGroup; i: number; q: string; active: boolean; onHover: () => void; onOpen: (r: MemberRow) => void }) {
  const [all, setAll] = useState(false);
  const rows = all ? g.rows : g.rows.slice(0, 4);
  return (
    <li id={`cand-${i}`} role="option" aria-selected={false} className={`card member-card ${active ? 'active' : ''}`} onMouseMove={onHover} onClick={() => onOpen(g.rows[0])}>
      <div className="card-head">
        <span className="card-name">{hl(g.n, q)}</span>
        <span className="badge b-kind">{KIND_LABEL[g.k]}</span>
      </div>
      <div className="badges">
        <span className="badge">{g.rows.length === 1 ? g.rows[0].c : `${g.rows.length}개 클래스에 있음`}</span>
        {g.allDeprecated && <DepBadge since={true} />}
        {g.rows.some((r) => r.f & FLAG.static) && <span className="badge">static</span>}
        {g.accessor && <span className="badge">자동으로 생기는 get/set 메서드</span>}
        {g.rows.some((r) => r.f & FLAG.experimental) && <span className="badge b-warn">experimental</span>}
      </div>
      <p className="card-sum">
        {g.accessor ? <span className="muted">속성 “{g.rows[0].a}”의 자동으로 생기는 get/set 메서드</span> : g.sampleKo ? <>{g.sampleKo} <span className="badge" title="AI 번역 · 첫 문장만. 전체는 영어 원문">AI 번역</span></> : g.sample ? <><span className="lang">영어 원문</span> {g.sample}</> : <span className="muted">(공식 설명 없음)</span>}
      </p>
      {g.rows.length > 1 && (
        <div className="decl" onClick={(e) => e.stopPropagation()}>
          <span className="muted small">이 이름이 있는 클래스(누르면 열림):</span>
          {rows.map((r) => <button key={r.c} className="chip mono-chip" onClick={() => onOpen(r)}>{r.c}</button>)}
          {g.rows.length > 4 && <button className="link small" onClick={() => setAll((a) => !a)}>{all ? '접기' : `+${g.rows.length - 4}개 더`}</button>}
        </div>
      )}
    </li>
  );
}

interface Props {
  q: string; kf: KindFilter; setKind: (k: KindFilter) => void;
  classList: Candidate[]; shownClasses: Candidate[]; groups: MemberGroup[]; shownGroups: MemberGroup[]; kindCounts: Record<KindChar, number>; allGroupsCount: number; items: Item[];
  active: number; setActive: (i: number) => void; selected: string | null;
  showAcc: boolean; setShowAcc: (b: boolean) => void; moreClasses: boolean; setMoreClasses: (b: boolean) => void; moreMembers: boolean; setMoreMembers: (b: boolean) => void;
  memberLoading: boolean; memberError: boolean; select: (n: string) => void; openMember: (r: MemberRow) => void; allClassCount: number; toFeature: () => void;
  /** 결과가 0개일 때만 값이 있다(그 밖에는 null). 하고 싶은 일 추천 후보 */
  suggest: { loading: boolean; error: boolean; res: RecResult | null } | null;
}

/** 이름·메서드 검색 결과: 클래스와 멤버(메서드·속성·이벤트…)를 나눠서 보여 준다. */
export function NameResults(p: Props) {
  const classCount = p.allClassCount;
  const total = classCount + p.allGroupsCount;
  return (
    <>
      <div className="pills" role="group" aria-label="결과 종류">
        {PILLS.map((x) => {
          const n = x.id === 'all' ? total : x.id === 'c' ? classCount : x.id === 'a' ? p.kindCounts.a + p.kindCounts.s : p.kindCounts[x.id];
          return <button key={x.id} className={`pill ${p.kf === x.id ? 'on' : ''}`} aria-pressed={p.kf === x.id} onClick={() => p.setKind(x.id)}>{x.label} <b>{n}</b></button>;
        })}
        <label className="check small"><input type="checkbox" checked={p.showAcc} onChange={(e) => p.setShowAcc(e.target.checked)} /> 자동으로 생기는 get/set 메서드도 보기</label>
      </div>

      {p.memberLoading && <p className="muted pad" role="status">메서드·속성 색인을 불러오는 중…</p>}
      {p.memberError && <div className="notice warn" role="alert">멤버 색인을 불러오지 못했습니다. 클래스 이름 검색은 계속 쓸 수 있습니다.</div>}

      {(p.kf === 'all' || p.kf === 'c') && p.classList.length > 0 && (
        <section aria-label="클래스 결과">
          <h3 className="sec-title" aria-level={2}>클래스·네임스페이스 ({p.classList.length})</h3>
          <ul id="cands" role="listbox" aria-label="API 검색 결과">
            {p.shownClasses.map((c, i) => <Card key={c.entry.n} c={c} i={i} q={p.q} active={i === p.active} selected={p.selected === c.entry.n} onHover={() => p.setActive(i)} onPick={() => p.select(c.entry.n)} />)}
          </ul>
          {p.classList.length > p.shownClasses.length || p.moreClasses ? <button className="btn" onClick={() => p.setMoreClasses(!p.moreClasses)}>{p.moreClasses ? '클래스 접기' : `클래스 ${p.classList.length - p.shownClasses.length}개 더 보기`}</button> : null}
        </section>
      )}

      {p.kf !== 'c' && p.groups.length > 0 && (
        <section aria-label="메서드·속성·이벤트 결과">
          <h3 className="sec-title" aria-level={2}>메서드·속성·이벤트 ({p.groups.length}) <small className="muted">— 같은 이름은 한 묶음</small></h3>
          <ul role="listbox" aria-label="멤버 검색 결과" className="member-results">
            {p.shownGroups.map((g, j) => {
              const i = p.shownClasses.length + j;
              return <MemberCard key={g.key} g={g} i={i} q={p.q} active={i === p.active} onHover={() => p.setActive(i)} onOpen={p.openMember} />;
            })}
          </ul>
          {p.groups.length > p.shownGroups.length || p.moreMembers ? <button className="btn" onClick={() => p.setMoreMembers(!p.moreMembers)}>{p.moreMembers ? '멤버 접기' : `멤버 ${p.groups.length - p.shownGroups.length}개 더 보기`}</button> : null}
        </section>
      )}

      {!p.memberLoading && p.items.length === 0 && (() => {
        const top = p.suggest?.res?.results.slice(0, 3) ?? [];
        const short = top.length > 0 || !!p.suggest?.loading; // 후보가 있거나 받는 중이면 짧은 안내만(후보가 없다고 판명되면 아래 긴 안내로 바뀐다)
        return (
          <>
            <div className="empty" role="status">
              <b>“{p.q}”</b>와 이름이 일치하는 클래스나 메서드는 {short ? '없습니다.' : '이 앱에 담긴 UI5 자료에는 없습니다.'}
              {!short && (
                <>
                  <p className="muted">존재하지 않는 API를 만들어 보여 주지 않습니다. 메서드 이름을 정확히 모르면 <b>“하고 싶은 일로 찾기”</b>에서 하고 싶은 일을 적어 보세요. 클래스를 지정하려면 <code>Button#setText</code>처럼 적습니다.</p>
                  <button className="btn primary" onClick={p.toFeature}>“{p.q}” 하고 싶은 일로 찾기</button>
                </>
              )}
            </div>
            {top.length > 0 && (
              <section className="rec-sec" aria-label="하고 싶은 일로 찾은 후보">
                <h3 className="rec-title" aria-level={2}>하고 싶은 일로 찾으면 이런 후보가 나옵니다 <span className="badge b-off">이름 일치 아님</span></h3>
                <ol className="rec-list">
                  {top.map((r, i) => (
                    <li key={r.c.n} className="card rec">
                      <button className="rec-btn" onClick={() => p.select(r.c.n)} aria-labelledby={`ns${i}-n`} aria-describedby={`ns${i}-r`}>
                        <div className="card-head"><span className="card-name" id={`ns${i}-n`}>{r.c.n}</span></div>
                        <p className="reasons" id={`ns${i}-r`}><b>추천한 이유:</b> 질문과 겹친 것 — {recWhere(r).join(' · ')}</p>
                      </button>
                    </li>
                  ))}
                </ol>
                <button className="btn" onClick={p.toFeature}>더 보기 (하고 싶은 일로 찾기로 이동)</button>
              </section>
            )}
          </>
        );
      })()}
    </>
  );
}
