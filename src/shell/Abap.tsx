import { useEffect, useMemo, useState } from 'react';
import { loadAbap, loadCompare, loadTcodes } from '../data';
import { cmdExplain, searchTcodes } from '../controller/tcodeSearch';
import type { AbapDoc, AbapEntry, CompareDoc, CompareEntry, Tcode, TcodeDoc } from '../types';
import { Code } from '../ui';

/** 공식 원문을 번역한 문장 끝에 붙는 작은 표시. 누르면 원문이 새 창에 열린다 */
function OfficialTag({ of }: { of?: { url: string } }) {
  return of ? <> <a className="off-tag" href={of.url} target="_blank" rel="noreferrer noopener">AI 번역(공식 원문)</a></> : null;
}

/** ABAP 기본 문법 자료를 불러온다. 실패와 "없음"을 구분한다. */
export function useAbap(on: boolean): { doc: AbapDoc | null; loading: boolean; error: boolean } {
  const [st, setSt] = useState<{ doc: AbapDoc | null; error: boolean; done: boolean }>({ doc: null, error: false, done: false });
  useEffect(() => {
    if (!on || st.done) return;
    let live = true;
    loadAbap().then((doc) => live && setSt({ doc, error: false, done: true })).catch(() => live && setSt({ doc: null, error: true, done: true }));
    return () => { live = false; };
  }, [on, st.done]);
  return { doc: st.doc, loading: on && !st.done, error: st.error };
}

/** ABAP tcode 사전 자료를 불러온다. 실패와 "없음"을 구분한다. */
export function useTcodes(on: boolean): { doc: TcodeDoc | null; loading: boolean; error: boolean } {
  const [st, setSt] = useState<{ doc: TcodeDoc | null; error: boolean; done: boolean }>({ doc: null, error: false, done: false });
  useEffect(() => {
    if (!on || st.done) return;
    let live = true;
    loadTcodes().then((doc) => live && setSt({ doc, error: false, done: true })).catch(() => live && setSt({ doc: null, error: true, done: true }));
    return () => { live = false; };
  }, [on, st.done]);
  return { doc: st.doc, loading: on && !st.done, error: st.error };
}

/** 헷갈리는 짝 자료를 불러온다. 실패와 "없음"을 구분한다. */
export function useCompare(on: boolean): { doc: CompareDoc | null; loading: boolean; error: boolean } {
  const [st, setSt] = useState<{ doc: CompareDoc | null; error: boolean; done: boolean }>({ doc: null, error: false, done: false });
  useEffect(() => {
    if (!on || st.done) return;
    let live = true;
    loadCompare().then((doc) => live && setSt({ doc, error: false, done: true })).catch(() => live && setSt({ doc: null, error: true, done: true }));
    return () => { live = false; };
  }, [on, st.done]);
  return { doc: st.doc, loading: on && !st.done, error: st.error };
}

export function matchAbap(e: AbapEntry, q: string): boolean {
  const t = q.trim().toLowerCase();
  return !t || [e.term, e.id, e.group, e.summary, e.whenToUse].some((x) => x.toLowerCase().includes(t));
}

/** 이름 검색에서 ABAP 항목을 함께 알려 줄 때: 항목 이름(토큰)이 검색어로 시작하는 것만 고른다(설명 속 단어로는 맞추지 않아 잡음을 줄인다). */
export function abapNameHits(entries: AbapEntry[], q: string, limit = 4): AbapEntry[] {
  const t = q.trim().toLowerCase();
  if (t.length < 2) return [];
  const hit = (e: AbapEntry) => [e.id, ...e.term.toLowerCase().split(/[s·/()]+/)].some((w) => w && (t.length >= 3 ? w.startsWith(t) : w === t));
  return entries.filter(hit).slice(0, limit);
}

/** 문법 그룹별 항목 수. 맥락 바의 그룹 칩과 목록 필터가 같은 값을 쓴다. */
export function abapGroupCounts(entries: AbapEntry[]): [string, number][] {
  const m = new Map<string, number>();
  for (const e of entries) m.set(e.group, (m.get(e.group) ?? 0) + 1);
  return [...m];
}

/** tcode 사전의 그룹별 항목 수(자료에 적힌 그룹 순서). */
export function tcodeGroupCounts(doc: TcodeDoc | null): [string, number][] {
  if (!doc) return [];
  return doc.groups.map((g): [string, number] => [g, doc.entries.filter((e) => e.group === g).length]);
}

/** ABAP 구역 탭: 문법 사전 | tcode 사전 | 헷갈리는 짝. 주소의 az 로 정해진다. */
export type AbapZoneId = 'syntax' | 'tcode' | 'compare';
export function AbapZones({ zone, onZone, syntaxCount, tcodeCount, compareCount }: { zone: AbapZoneId; onZone: (z: AbapZoneId) => void; syntaxCount?: number; tcodeCount?: number; compareCount?: number }) {
  const items = [
    { id: 'syntax' as const, label: '문법 사전', sub: '명령문·타입·개념', n: syntaxCount },
    { id: 'tcode' as const, label: 'tcode 사전', sub: '어느 화면에서 무엇을 하나', n: tcodeCount },
    { id: 'compare' as const, label: '헷갈리는 짝', sub: '차이를 나란히', n: compareCount },
  ];
  const onKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = items[(i + (e.key === 'ArrowRight' ? 1 : items.length - 1)) % items.length];
    onZone(next.id);
    document.getElementById(`az-${next.id}`)?.focus();
  };
  return (
    <div className="azones" role="tablist" aria-label="ABAP 구역">
      {items.map((t, i) => (
        <button key={t.id} id={`az-${t.id}`} role="tab" aria-selected={zone === t.id} tabIndex={zone === t.id ? 0 : -1} className="azone" title={t.sub} onClick={() => onZone(t.id)} onKeyDown={(e) => onKey(e, i)}>
          <span className="az-label">{t.label}</span>{t.n != null && <small className="az-n">{t.n}</small>}<span className="sr-only"> · {t.sub}</span>
        </button>
      ))}
    </div>
  );
}

/** ABAP 맥락 바의 두 번째 단계: UI5 의 "버전" 자리에 문법 그룹으로 범위를 좁힌다. active 가 빈 문자열이면 전체. */
export function AbapGroups({ groups, total, active, onPick }: { groups: [string, number][]; total: number; active: string; onPick: (g: string) => void }) {
  if (groups.length === 0) return null;
  return (
    <div className="gchips" role="group" aria-label="문법 그룹">
      <button className="gchip" aria-pressed={active === ''} onClick={() => onPick('')}>전체<span>{total}</span></button>
      {groups.map(([g, n]) => (
        <button key={g} className="gchip" aria-pressed={active === g} onClick={() => onPick(g)}>{g}<span>{n}</span></button>
      ))}
    </div>
  );
}

/** 왼쪽: 주제별로 묶은 ABAP 항목 목록과 검색. group 이 비어 있지 않으면 그 그룹만 보여 준다. */
export function AbapList({ res, ab, group, onPick }: { res: ReturnType<typeof useAbap>; ab: string; group: string; onPick: (id: string) => void }) {
  const [q, setQ] = useState('');
  const groups = useMemo(() => {
    const m = new Map<string, AbapEntry[]>();
    for (const e of res.doc?.entries ?? []) if ((!group || e.group === group) && matchAbap(e, q)) (m.get(e.group) ?? m.set(e.group, []).get(e.group)!).push(e);
    return [...m];
  }, [res.doc, q, group]);
  const total = res.doc?.entries.length ?? 0;
  return (
    <div className="stack pad">
      <div className="notice">ABAP 문법 사전 · <b>AI 작성 · ABAP 시스템에서 실행해 보지 않음</b>. 틀린 부분이 있을 수 있으니 항목마다 있는 공식 링크로 확인하세요.</div>
      <label className="sr-only" htmlFor="abap-q">ABAP 항목 검색</label>
      <input id="abap-q" type="search" className="inline-search" placeholder="키워드 검색 (예: SELECT, 반복, 내부 테이블)" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" spellCheck={false} />
      {res.loading && <p className="muted" role="status">불러오는 중…</p>}
      {res.error && <div className="notice warn" role="alert">ABAP 자료를 불러오지 못했습니다. 항목이 없는 것이 아니라 불러오기에 실패한 것입니다.</div>}
      {res.doc && <p className="muted small">{groups.reduce((a, [, v]) => a + v.length, 0)} / {total}개</p>}
      {res.doc && groups.length === 0 && <div className="empty">{q ? <>“{q}” 와 맞는 항목이 없습니다.{group && <> “{group}” 그룹 안에서만 찾고 있습니다. 위에서 “전체”를 누르면 모든 그룹에서 찾습니다.</>}</> : '이 그룹에는 항목이 없습니다.'}</div>}
      {groups.map(([g, list]) => (
        <section key={g}>
          <h4>{g}</h4>
          <ul className="members">
            {list.map((e) => (
              <li key={e.id} className={`member ${ab === e.id ? 'open' : ''}`}>
                <button className="member-head" aria-current={ab === e.id} onClick={() => onPick(e.id)}>
                  <span className="m-name">{e.term}</span>
                  <span className="m-sum">{e.summary}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** 오른쪽: 선택한 ABAP 항목의 설명 */
export function AbapDetail({ res, ab, onBack, tcodes, onTcode, compares, onCompare }: { res: ReturnType<typeof useAbap>; ab: string; onBack: () => void; tcodes?: TcodeDoc | null; onTcode?: (id: string) => void; compares?: CompareDoc | null; onCompare?: (id: string) => void }) {
  const e = res.doc?.entries.find((x) => x.id === ab);
  const relTc = e && tcodes ? tcodes.entries.filter((t) => t.concept?.id === e.id) : [];
  const relCmp = e && compares ? compares.entries.filter((c) => c.related.some(([id]) => id === e.id)) : [];
  if (!e || !res.doc) {
    return (
      <div className="detail-empty stack">
        <h2>ABAP 기본 문법</h2>
        <p className="muted">왼쪽에서 항목을 고르면 설명, 예제, 주의점, 공식 문서 링크를 보여 줍니다. ABAP을 배우면서 자주 찾는 기본 문법과 개념·환경부터 정리했고, RAP 같은 내용은 배우면서 추가할 예정입니다. tcode는 위의 “tcode 사전”에서 찾습니다.</p>
        {res.doc && <div className="notice">{res.doc.provenance.note}</div>}
      </div>
    );
  }
  return (
    <div className="stack">
      <button className="btn small only-narrow" onClick={onBack}>← 목록</button>
      <header className="detail-head">
        <div className="eyebrow">ABAP · {e.group}</div>
        <h2 className="api-name">{e.term}</h2>
        <div className="badges"><span className="badge b-draft">AI 작성 · 실행 안 해 봄</span></div>
      </header>
      <section><h3>한 줄 설명</h3><p className="lead">{e.summary}<OfficialTag of={e.summaryOfficial} /></p></section>
      <section><h3>언제 쓰나요</h3><p>{e.whenToUse}<OfficialTag of={e.whenToUseOfficial} /></p></section>
      <section><h3>예제 <small className="muted">(설명용 · ABAP 시스템에서 실행해 확인하지 않음)</small></h3><Code code={e.syntax} label="ABAP" /></section>
      {e.notes.length > 0 && <section><h3>주의할 점</h3><ul className="plain">{e.notes.map((n, i) => <li key={i}>{n}<OfficialTag of={e.notesOfficial?.[i]} /></li>)}</ul></section>}
      {relTc.length > 0 && onTcode && (
        <section>
          <h3>관련 tcode</h3>
          <div className="relchips">{relTc.map((t) => <button key={t.id} className="relchip" onClick={() => onTcode(t.id)}><b>{t.code}</b><small>{t.name}</small></button>)}</div>
        </section>
      )}
      {relCmp.length > 0 && onCompare && (
        <section>
          <h3>이 항목과 헷갈리는 짝</h3>
          <div className="relchips">{relCmp.map((c) => <button key={c.id} className="relchip" onClick={() => onCompare(c.id)}>{c.title} →</button>)}</div>
        </section>
      )}
      <section>
        <h3>공식 문서 <small className="muted">(SAP Help Portal)</small><span className="sr-only"> (링크는 새 탭에서 열림)</span></h3>
        {e.links.length > 0 ? (
          <ul className="plain">
            {e.links.map((l) => (
              <li key={l.url}><a href={l.url} target="_blank" rel="noreferrer noopener">{l.label}</a> <span className="muted small">{res.doc!.sites[l.site]}</span></li>
            ))}
          </ul>
        ) : <p className="muted small">확인된 공식 문서 링크가 없습니다. {e.basis}</p>}
        <p className="muted small">이 사전의 설명은 공식 문서를 번역한 것이 아니라 AI가 쓴 요약입니다. 정확한 내용은 공식 문서와 시스템 화면이 기준입니다.</p>
      </section>
    </div>
  );
}

/** tcode 사전의 왼쪽: 이름(se11)·하고 싶은 일(테이블 보기)·명령(/nse38)으로 찾는 목록. */
export function TcodeList({ res, ab, group, onPick }: { res: ReturnType<typeof useTcodes>; ab: string; group: string; onPick: (id: string) => void }) {
  const [q, setQ] = useState('');
  const entries = useMemo(() => res.doc?.entries ?? [], [res.doc]);
  const list = useMemo(() => searchTcodes(entries, q, group), [entries, q, group]);
  const explain = useMemo(() => cmdExplain(entries, q), [entries, q]);
  return (
    <div className="stack pad">
      <div className="notice">tcode 사전 · <b>AI 작성 · ABAP 시스템에서 실행해 보지 않음</b>. 수업 정리노트를 바탕으로 한 요약이라 실제 화면과 다를 수 있습니다.</div>
      <label className="sr-only" htmlFor="tcode-q">tcode 검색</label>
      <input id="tcode-q" type="search" className="inline-search" placeholder="예: SE11, 테이블 보기, 이관, /nse38" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" spellCheck={false} />
      <p className="muted small">tcode 이름(se11)이나 하고 싶은 일(테이블 보기)로 찾습니다. /nse38처럼 명령까지 적어도 됩니다.</p>
      {res.loading && <p className="muted" role="status">불러오는 중…</p>}
      {res.error && <div className="notice warn" role="alert">tcode 자료를 불러오지 못했습니다. 항목이 없는 것이 아니라 불러오기에 실패한 것입니다.</div>}
      {res.doc && <p className="muted small">{list.length} / {entries.length}개</p>}
      {explain && (
        <div className="notice cmd-explain"><code>{explain.cmd}{explain.rest}</code> = <code>{explain.cmd}</code>({explain.cmdDoes || '명령'}) + <code>{explain.rest}</code>({explain.tcodeName ?? '이 사전에 없는 tcode'})</div>
      )}
      {res.doc && list.length === 0 && <div className="empty">“{q}” 와 맞는 tcode가 없습니다.{group && <> “{group}” 그룹 안에서만 찾고 있습니다. 위에서 “전체”를 누르면 모든 그룹에서 찾습니다.</>}</div>}
      <ul className="members">
        {list.map((e) => (
          <li key={e.id} className={`member ${ab === e.id ? 'open' : ''}`}>
            <button className="member-head" aria-current={ab === e.id} onClick={() => onPick(e.id)}>
              <span className="m-name">{e.code}</span>
              <span className="m-sum">{e.kind === 'command' ? e.summary : `${e.name} — ${e.summary}`}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** tcode 사전의 오른쪽: 입력하면 어디가 열리는지 → 할 수 있는 일 → 이어서 쓰는 tcode. */
export function TcodeDetail({ res, ab, onBack, onTcode, onConcept, syntax }: { res: ReturnType<typeof useTcodes>; ab: string; onBack: () => void; onTcode: (id: string) => void; onConcept: (id: string) => void; syntax: AbapDoc | null }) {
  const e: Tcode | undefined = res.doc?.entries.find((x) => x.id === ab);
  if (!e || !res.doc) {
    return (
      <div className="detail-empty stack">
        <h2>tcode 사전</h2>
        <p className="muted">왼쪽에서 tcode를 고르면 “입력하면 열리는 화면”, “이 화면에서 할 수 있는 일”, “이어서 쓰는 tcode” 를 보여 줍니다. tcode는 SAP 기능 하나하나에 붙은 바로가기 코드이고, 웹으로 치면 주소창에 치는 주소와 비슷합니다.</p>
        {res.doc && <div className="notice">{res.doc.provenance.note}</div>}
      </div>
    );
  }
  const doc = res.doc;
  const known = new Set(doc.entries.map((x) => x.id));
  const conceptTitle = e.concept ? syntax?.entries.find((x) => x.id === e.concept!.id)?.term ?? e.concept.label : '';
  return (
    <div className="stack">
      <button className="btn small only-narrow" onClick={onBack}>← 목록</button>
      <header className="detail-head">
        <div className="eyebrow">ABAP · tcode 사전 · {e.group}</div>
        <h2 className="api-name">{e.kind === 'command' ? e.name : `${e.code} · ${e.name}`}</h2>
        <div className="badges"><span className="badge b-draft">AI 작성 · 실행 안 해 봄</span></div>
      </header>
      <section><h3>한 줄 설명</h3><p className="lead">{e.summary}<OfficialTag of={e.summaryOfficial} /></p></section>
      {e.routes.length > 0 && (
        <section>
          <h3>입력하면 열리는 화면</h3>
          <div className="hops">
            {e.routes.map((r) => (
              <div key={r.input} className="hop"><code>{r.input}</code><span className="hop-ar" aria-hidden="true">→</span><span className="hop-to">{r.opens}<span className="hop-when">{r.when}</span></span></div>
            ))}
          </div>
        </section>
      )}
      {e.commands && (
        <section>
          <h3>명령 {e.commands.length}개</h3>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>명령</th><th>동작</th><th>확인 창</th></tr></thead>
              <tbody>{e.commands.map((c) => <tr key={c.cmd}><td><code>{c.cmd}</code></td><td>{c.does}</td><td>{c.confirm}</td></tr>)}</tbody>
            </table>
          </div>
        </section>
      )}
      <section>
        <h3>이 화면에서 할 수 있는 일</h3>
        <ul className="plain">{e.does.map((x, i) => <li key={i}>{x}<OfficialTag of={e.doesOfficial?.[i]} /></li>)}</ul>
        {e.inClass && <p>{e.inClass}</p>}
      </section>
      {e.notes.length > 0 && <section><h3>알아 둘 점</h3><ul className="plain">{e.notes.map((n, i) => <li key={i}>{n}<OfficialTag of={e.notesOfficial?.[i]} /></li>)}</ul></section>}
      {(e.related.length > 0 || e.concept) && (
        <section>
          <h3>이어서 쓰는 tcode</h3>
          <div className="relchips">
            {e.related.filter((r) => known.has(r.id)).map((r) => {
              const t = doc.entries.find((x) => x.id === r.id)!;
              return <button key={r.id} className="relchip" onClick={() => onTcode(r.id)}><b>{t.code}</b><small>{r.why}</small></button>;
            })}
            {e.concept && <button className="relchip concept" onClick={() => onConcept(e.concept!.id)}><b>개념</b><small>{conceptTitle}</small></button>}
          </div>
        </section>
      )}
      <section>
        <h3>공식 문서 <small className="muted">(SAP Help Portal)</small><span className="sr-only"> (링크는 새 탭에서 열림)</span></h3>
        <ul className="plain">
          {e.links.map((l) => <li key={l.url}><a href={l.url} target="_blank" rel="noreferrer noopener">{l.label}</a> <span className="muted small">{doc.sites[l.site]}</span></li>)}
        </ul>
        <p className="muted small">이 사전의 설명은 공식 문서를 번역한 것이 아니라 AI가 쓴 요약입니다. 정확한 동작은 공식 문서와 시스템 화면이 기준입니다.</p>
      </section>
    </div>
  );
}

export function matchCompare(c: CompareEntry, q: string): boolean {
  const t = q.trim().toLowerCase();
  return !t || [c.title, c.tagline, c.diff, c.id, ...c.heads].some((x) => x.toLowerCase().includes(t));
}

/** 헷갈리는 짝의 왼쪽: 비교 목록과 검색. */
export function CompareList({ res, ab, onPick }: { res: ReturnType<typeof useCompare>; ab: string; onPick: (id: string) => void }) {
  const [q, setQ] = useState('');
  const entries = useMemo(() => res.doc?.entries ?? [], [res.doc]);
  const list = useMemo(() => entries.filter((c) => matchCompare(c, q)), [entries, q]);
  return (
    <div className="stack pad">
      <div className="notice">헷갈리는 짝 · <b>AI 작성 · ABAP 시스템에서 실행해 보지 않음</b>. 문법 사전의 내용에서 차이만 골라 나란히 놓은 것입니다.</div>
      <label className="sr-only" htmlFor="compare-q">헷갈리는 짝 검색</label>
      <input id="compare-q" type="search" className="inline-search" placeholder="검색 (예: INTO TABLE, 헤더 라인, Domain)" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" spellCheck={false} />
      {res.loading && <p className="muted" role="status">불러오는 중…</p>}
      {res.error && <div className="notice warn" role="alert">비교 자료를 불러오지 못했습니다. 항목이 없는 것이 아니라 불러오기에 실패한 것입니다.</div>}
      {res.doc && <p className="muted small">{list.length} / {entries.length}개</p>}
      {res.doc && list.length === 0 && <div className="empty">“{q}” 와 맞는 비교가 없습니다. 비교는 아직 {entries.length}개입니다. “문법 사전”에서도 찾아보세요.</div>}
      <ul className="members cmp-list">
        {list.map((c) => (
          <li key={c.id} className={`member ${ab === c.id ? 'open' : ''}`}>
            <button className="member-head" aria-current={ab === c.id} onClick={() => onPick(c.id)}>
              <span className="m-name">{c.title}</span>
              <span className="m-sum">{c.tagline}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 헷갈리는 짝의 오른쪽: 한 줄 차이, 나란히 보기 표, 문법 항목으로 이동. */
export function CompareDetail({ res, ab, onBack, onSyntax, syntax }: { res: ReturnType<typeof useCompare>; ab: string; onBack: () => void; onSyntax: (id: string) => void; syntax?: AbapDoc | null }) {
  const c = res.doc?.entries.find((x) => x.id === ab);
  if (!c || !res.doc) {
    return (
      <div className="detail-empty stack">
        <h2>헷갈리는 짝</h2>
        <p className="muted">왼쪽에서 비교를 고르면 “한 줄 차이”와 나란히 놓은 표, 관련 문법 항목으로 가는 링크를 보여 줍니다.</p>
        {res.doc && <div className="notice">{res.doc.provenance.note}</div>}
      </div>
    );
  }
  const known = new Set(syntax?.entries.map((e) => e.id) ?? []);
  return (
    <div className="stack">
      <button className="btn small only-narrow" onClick={onBack}>← 목록</button>
      <header className="detail-head">
        <div className="eyebrow">ABAP · 헷갈리는 짝</div>
        <h2 className="api-name">{c.title}</h2>
        <div className="badges"><span className="badge b-draft">AI 작성 · 실행 안 해 봄</span></div>
      </header>
      <section><h3>한 줄 차이</h3><p className="lead">{c.diff}<OfficialTag of={c.diffOfficial} /></p></section>
      <section>
        <h3>나란히 보기</h3>
        <div className="tbl-wrap">
          <table className="tbl cmp-tbl">
            <thead><tr><th scope="col"><span className="sr-only">항목</span></th>{c.heads.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
            <tbody>{c.rows.map((r, n) => <tr key={r[0]}><th scope="row">{r[0]}</th>{r.slice(1).map((cell, i) => <td key={i}>{cell}{i === r.length - 2 && <OfficialTag of={c.rowsOfficial?.[n]} />}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </section>
      <section>
        <h3>자세히 보기 <small className="muted">(문법 사전의 해당 항목)</small></h3>
        <div className="relchips">{c.related.filter(([id]) => !syntax || known.has(id)).map(([id, label]) => <button key={id} className="relchip" onClick={() => onSyntax(id)}>{label} →</button>)}</div>
        <p className="muted small">이 비교는 공식 문서를 번역한 것이 아니라 AI가 문법 사전의 내용에서 차이만 모은 요약입니다. 정확한 내용은 문법 사전 항목의 공식 문서 링크와 시스템 화면이 기준입니다.</p>
      </section>
    </div>
  );
}
