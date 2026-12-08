import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { loadConcepts, type VersionData } from '../data';
import { backlinks, localGraph, matchConcept, outgoing, segments, type GraphNode, type Segment } from '../domain/concepts';
import type { ConceptDoc, ConceptEntry } from '../types';
import { Code } from '../ui';

export function useConcepts(on: boolean): { doc: ConceptDoc | null; loading: boolean; error: boolean; retry: () => void } {
  const [st, setSt] = useState<{ doc: ConceptDoc | null; error: boolean; done: boolean }>({ doc: null, error: false, done: false });
  useEffect(() => {
    if (!on || st.done) return;
    let live = true;
    loadConcepts().then((doc) => live && setSt({ doc, error: false, done: true })).catch(() => live && setSt({ doc: null, error: true, done: true }));
    return () => { live = false; };
  }, [on, st.done]);
  return { doc: st.doc, loading: on && !st.done, error: st.error, retry: () => setSt({ doc: null, error: false, done: false }) };
}
type Res = ReturnType<typeof useConcepts>;

const Counts = ({ doc, e }: { doc: ConceptDoc; e: ConceptEntry }) => <small className="cp-counts">가는 링크 {e.next.length} · 백링크 {backlinks(doc, e.id).length}</small>;

function Failed({ res }: { res: Res }) {
  return <div className="notice warn" role="alert">개념 자료를 불러오지 못했습니다. 항목이 없는 것이 아니라 불러오기에 실패한 것입니다. <button className="btn small" onClick={res.retry}>다시 시도</button></div>;
}

export function ConceptList({ res, cp, onPick }: { res: Res; cp: string; onPick: (id: string) => void }) {
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('');
  const doc = res.doc;
  const list = (doc?.entries ?? []).filter((e) => (!group || e.group === group) && matchConcept(e, q));
  return (
    <div className="stack pad">
      <div className="notice warn">개념 설명은 <b>AI 초안 · 사람이 검토하지 않음</b>입니다. 틀릴 수 있으니 공식 문서로 확인하세요.</div>
      <input type="search" className="cp-search" aria-label="개념 검색" placeholder="개념 검색 (예: 바인딩, 팝업)" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" spellCheck={false} />
      {doc && (
        <div className="pills" role="group" aria-label="개념 묶음">
          {['', ...doc.groups].map((g) => <button key={g} className={`pill ${group === g ? 'on' : ''}`} aria-pressed={group === g} onClick={() => setGroup(g)}>{g || '전체'}</button>)}
        </div>
      )}
      {res.loading && <p className="muted pad" role="status">개념을 불러오는 중…</p>}
      {res.error && <Failed res={res} />}
      {doc && list.length === 0 && <div className="empty">“{q}”와 맞는 개념이 없습니다.{group && ' 위에서 “전체”를 누르면 모든 묶음에서 찾습니다.'}</div>}
      <ul className="cp-list" aria-label="개념 목록">
        {doc && list.map((e) => (
          <li key={e.id}>
            <button className={`cp-row ${cp === e.id ? 'sel' : ''}`} aria-current={cp === e.id ? 'true' : undefined} data-id={e.id} onClick={() => onPick(e.id)}>
              <span className="cp-layer">{e.layer}</span><b>{e.term}</b><Counts doc={doc} e={e} />
            </button>
          </li>
        ))}
      </ul>
      <p className="muted small">SAP와 관계없는 학생 프로젝트입니다. SAP가 보증하거나 후원하지 않습니다.</p>
    </div>
  );
}

function ConceptHome({ res, onPick }: { res: Res; onPick: (id: string) => void }) {
  const doc = res.doc;
  if (res.error) return <div className="detail"><Failed res={res} /></div>;
  if (!doc) return <p className="muted pad" role="status">개념을 불러오는 중…</p>;
  const start = doc.entries.find((e) => e.id === doc.start) ?? doc.entries[0];
  const ranked = [...doc.entries].sort((a, b) => backlinks(doc, b.id).length - backlinks(doc, a.id).length);
  return (
    <div className="detail cp-detail cp-home">
      <h2>연결로 읽는 개념</h2>
      <span className="badge b-draft">연결 문장·순서·이름: AI 초안 · 사람이 검토하지 않음</span>
      <p>설명 속 파란 개념 이름을 누르면 그 개념으로 갑니다. 각 개념 아래에는 <b>가는 링크</b>와 <b>이 개념을 가리키는 곳(백링크)</b>이 나옵니다.</p>
      <h3>처음이라면</h3>
      <p><button className="btn primary" onClick={() => onPick(start.id)}>{start.term}</button></p>
      <h3>백링크가 많은 순서</h3>
      <ul className="cp-list">
        {ranked.map((e) => <li key={e.id}><button className="cp-row" onClick={() => onPick(e.id)}><span className="cp-layer">{e.layer}</span><b>{e.term}</b><Counts doc={doc} e={e} /></button></li>)}
      </ul>
    </div>
  );
}

function LocalGraph({ doc, e, onPick }: { doc: ConceptDoc; e: ConceptEntry; onPick: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hot, setHot] = useState('');
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const back = backlinks(doc, e.id), out = outgoing(doc, e);
  const g = localGraph(e.id, back.map((b) => b.entry.id), out.map((o) => o.entry.id), width || 640);
  const byId = new Map(doc.entries.map((x) => [x.id, x]));
  const style = (n: GraphNode) => ({ left: n.x, top: n.y, width: n.w, height: n.h });
  const isHot = (a: string, b: string) => !!hot && (a === hot || b === hot);
  return (
    <div className="cp-graph-wrap" ref={box}>
      <div className="cp-ghead muted small" style={{ width: g.w }}><span>여기를 가리키는 곳</span><span>여기서 가는 곳</span></div>
      <div className="cp-graph" style={{ width: g.w, height: g.h }} role="group" aria-label={`${e.term}에 바로 이어진 개념 그림`}>
        <svg width={g.w} height={g.h} aria-hidden="true">
          <defs>
            <marker id="cp-arrow" viewBox="0 0 8 8" refX="8" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0,0 L8,4 L0,8 z" className="cp-head" /></marker>
          </defs>
          {g.edges.map((x) => <path key={`${x.from}>${x.to}`} className={`cp-edge ${x.to === 'errors' ? 'err' : ''} ${isHot(x.from, x.to) ? 'hot' : ''}`} data-a={x.from} data-b={x.to} d={x.d} markerEnd="url(#cp-arrow)" />)}
        </svg>
        {g.nodes.map((n) => {
          const t = byId.get(n.id)!;
          return n.side === 'center'
            ? <div key="center" className="cp-node now" data-id={n.id} style={style(n)}><b>{t.term}</b><small>{t.layer}</small></div>
            : <button key={`${n.side}-${n.id}`} className={`cp-node ${hot === n.id ? 'hot' : ''}`} data-id={n.id} style={style(n)} onClick={() => onPick(n.id)} onMouseEnter={() => setHot(n.id)} onMouseLeave={() => setHot('')} onFocus={() => setHot(n.id)} onBlur={() => setHot('')}><b>{t.term}</b></button>;
        })}
        {g.emptyIn && <div className="cp-node none" style={style(g.emptyIn)}>가리키는 곳 없음</div>}
        {g.emptyOut && <div className="cp-node none" style={style(g.emptyOut)}>가는 링크 없음</div>}
      </div>
    </div>
  );
}

function Rich({ parts, onPick, current }: { parts: Segment[]; onPick: (id: string) => void; current?: string }) {
  return <>{parts.map((s, i) => typeof s === 'string' ? <span key={i}>{s}</span> : s.id === current ? <mark key={i}>{s.label}</mark> : current ? <span key={i}>{s.label}</span> : <button key={i} className="cp-wl" data-id={s.id} onClick={() => onPick(s.id)}>{s.label}</button>)}</>;
}

interface DetailProps {
  res: Res; cp: string; vd: VersionData; known: Set<string>; from: ConceptEntry | null;
  onPick: (id: string) => void; onList: () => void; onBack: () => void; onApi: (name: string) => void;
}

export function ConceptDetail({ res, cp, vd, known, from, onPick, onList, onBack, onApi }: DetailProps) {
  const doc = res.doc;
  const e = doc?.entries.find((x) => x.id === cp);
  const back = useMemo(() => (doc && e ? backlinks(doc, e.id) : []), [doc, e]);
  if (!doc || !e) return <ConceptHome res={res} onPick={onPick} />;
  const out = outgoing(doc, e);
  return (
    <article className="detail cp-detail" data-cp={e.id}>
      <nav className="cp-nav" aria-label="개념 이동">
        {from && <button className="btn small cp-trail" onClick={onBack}>← 뒤로: {from.term}</button>}
        <button className="btn small cp-tolist" onClick={onList}>개념 목록</button>
      </nav>
      <h2>{e.term}</h2>
      <div className="badges"><span className="badge b-draft">AI 초안 · 사람이 검토하지 않음</span><span className="badge">{e.layer}</span></div>
      <p className="lead">{e.summary}</p>
      <p className="cp-text"><Rich parts={segments(e.text)} onPick={onPick} /></p>

      <section><h3>주변 연결 <small className="muted">(지금 개념과 바로 이웃만 · AI 초안)</small></h3>
        <LocalGraph key={e.id} doc={doc} e={e} onPick={onPick} />
      </section>

      <div className="cp-two">
        <section className="cp-out"><h3>이 개념에서 가는 링크 {out.length}</h3>
          {out.length === 0 && <p className="muted">이 설명에서 다른 개념으로 가는 링크는 없습니다.</p>}
          {out.map((o) => <button key={o.entry.id} className="cp-link" data-id={o.entry.id} onClick={() => onPick(o.entry.id)}><em>{o.label}</em>{o.entry.term}</button>)}
        </section>
        <section className="cp-back"><h3>이 개념을 가리키는 곳 (백링크) {back.length}</h3>
          {back.length === 0 && <p className="muted">아직 이 개념을 가리키는 설명이 없습니다. 출발점입니다.</p>}
          {back.map((b) => <button key={b.entry.id} className="cp-link" data-id={b.entry.id} onClick={() => onPick(b.entry.id)}><em>{b.entry.term} 설명에서</em><span className="cp-quote">“<Rich parts={b.sentence} onPick={onPick} current={e.id} />”</span></button>)}
        </section>
      </div>

      <section><h3>언제 쓰나요</h3><p>{e.whenToUse}</p></section>
      <section><h3>예제 코드 <small className="muted">(읽기용 · 실행해 확인하지 않음)</small></h3>
        {e.code.map((c) => <Code key={c.label} label={c.label} code={c.text} />)}
      </section>
      <section><h3>주의할 점</h3><ul className="plain">{e.notes.map((n) => <li key={n}>{n}</li>)}</ul></section>
      <section><h3>함께 보는 API <small className="muted">(UI5 {vd.meta.version} 상세로 열림)</small></h3>
        <div className="cp-apis">
          {e.apis.map((a) => <button key={a.name} className="cp-api" data-api={a.name} onClick={() => onApi(a.name)}><b>{a.name}</b><small>{a.why}{!known.has(a.name) && ' · 이 버전 자료에는 없음'}</small></button>)}
        </div>
      </section>
      <section><h3>공식 문서 <small className="muted">(영어)</small><span className="sr-only"> (링크는 새 탭에서 열림)</span></h3>
        <ul className="plain">{e.links.map((l) => <li key={l.topic}><a href={`${doc.docBase}/#/topic/${l.topic}`} target="_blank" rel="noreferrer noopener">{l.label}</a></li>)}</ul>
        <p className="muted small">링크는 UI5 {doc.docVersion} 문서 목차 기준입니다. 설명은 공식 문서의 번역이 아니라 AI가 쓴 요약입니다.</p>
      </section>
    </article>
  );
}
