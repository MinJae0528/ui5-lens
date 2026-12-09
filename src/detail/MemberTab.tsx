import { useMemo, useState } from 'react';
import type { Global } from '../data';
import { aggrSnippet, assocSnippet, eventSnippet, methSnippet, propSnippet, xmlMemberSnippet } from '../domain/snippets';
import { filterMembers, mergeMembers, memberKey, officialMemberUrl, signature, type AnyMember, type Item, type MemberSpec } from '../domain/members';
import { cutWords, plain } from '../domain/text';
import type { ApiDoc, Aggr, Assoc, Evt, KoDoc, MemberKind, Meth, Prop } from '../types';
import { Code, DepBadge, Html } from '../ui';
import { OfficialExamples, RefList } from './Refs';
import type { Route } from '../controller/route';
import type { Setter } from './props';
import { MemberLifeView } from './Life';
import { CheckTag, Sentence } from './Check';

export interface Shared { onApi: (n: string) => void; known: Set<string>; g: Global; minor: string; onVersion: (m: string) => void; docBase: string; onRef: (api: string, member: string | null) => void }

/** 속성/메서드/이벤트/구성 요소/참조 관계 탭. 필터 규칙은 domain/members(filterMembers)에 있고 여기서는 상태와 그리기만 한다. */
export function MemberTab({ spec, chain, ko, route, setRoute, ...sh }: { spec: MemberSpec; chain: ApiDoc[]; ko: KoDoc | null; route: Route; setRoute: Setter } & Shared) {
  const doc = chain[0];
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [hideAcc, setHideAcc] = useState(true);
  const [hideDep, setHideDep] = useState(false);
  const inh = route.inh, mq = route.mq.trim().toLowerCase();
  const all = useMemo(() => mergeMembers(chain, spec.plural), [chain, spec.plural]);
  const own = all.filter((a) => !a.inherited);
  const base = inh ? all : own;
  const depCount = base.filter((a) => a.m.deprecated).length;
  const accCount = spec.id === 'method' ? base.filter((a) => (a.m as Meth).accessorOf).length : 0;

  const koText = (it: Item) => (it.inherited ? undefined : ko?.members[memberKeyKo(spec.id, it.m.name)]?.text);
  const rows = filterMembers(base, { kind: spec.id, mq, hideAccessors: hideAcc, hideDeprecated: hideDep && depCount > 0, koText, plain });

  return (
    <div className="stack">
      <div className="toolbar">
        <input aria-label={`${spec.label} 안에서 검색`} type="search" className="inline-search" placeholder={`${spec.label} 이름·설명 검색 (한국어/영어)`} value={route.mq} onChange={(e) => setRoute({ mq: e.target.value })} />
        <label className="check"><input type="checkbox" checked={inh} onChange={(e) => setRoute({ inh: e.target.checked })} /> 상속받은 것도 보기 <small>(+{all.length - own.length})</small></label>
        {spec.id === 'method' && <label className="check"><input type="checkbox" checked={hideAcc} onChange={(e) => setHideAcc(e.target.checked)} /> 자동으로 생기는 get/set 메서드 숨기기 <small>({accCount})</small></label>}
        <label className={`check ${depCount === 0 ? "disabled" : ""}`} title={depCount === 0 ? "이 목록에는 deprecated 항목이 없습니다" : undefined}><input type="checkbox" checked={hideDep && depCount > 0} disabled={depCount === 0} onChange={(e) => setHideDep(e.target.checked)} /> deprecated 숨기기 <small>({depCount})</small></label>
        <span className="muted small">{rows.length} / {base.length}개</span>
        <button className="btn small" onClick={() => setOpen(open.size ? new Set() : new Set(rows.slice(0, 50).map((r) => r.definedIn + r.m.name)))}>{open.size ? '모두 접기' : '모두 펼치기(50개까지)'}</button>
      </div>
      {base.length === 0 && <div className="notice">이 클래스에 있는 {spec.label} 항목이 없습니다.{all.length > 0 && !inh ? ' “상속받은 것도 보기”를 켜면 부모 클래스에서 물려받은 항목이 보입니다.' : ''}</div>}
      {base.length > 0 && rows.length === 0 && <div className="notice">조건에 맞는 항목이 없습니다.</div>}
      <ul className="members">
        {rows.map((it) => {
          const key = it.definedIn + it.m.name;
          const isOpen = open.has(key);
          const k = koText(it);
          return (
            <li key={key} className={`member ${isOpen ? 'open' : ''}`}>
              <button className="member-head" aria-expanded={isOpen} onClick={() => { const n = new Set(open); isOpen ? n.delete(key) : n.add(key); setOpen(n); }}>
                <span className="m-name">{spec.id === 'method' && (it.m as Meth).static ? <small>static </small> : null}{it.m.name}</span>
                <span className="m-sig">{signature(spec.id, it.m)}</span>
                <span className="m-badges">
                  {it.inherited ? <span className="badge b-inh" title="부모에게 물려받음">상속 · {it.definedIn}</span> : <span className="badge b-own">이 클래스에 있음</span>}
                  <DepBadge since={it.m.deprecated ? it.m.deprecated.since ?? true : null} />
                  {it.m.since && <span className="badge">since {it.m.since}</span>}
                </span>
                <span className="m-sum">{k != null ? <>{k} <CheckTag ko={ko} id={`members.${memberKeyKo(spec.id, it.m.name)}`} /></> : (it.m.kd ? <>{it.m.kd} <span className="badge" title="AI 번역 · 첫 문장만. 전체는 영어 원문">AI 번역</span></> : <span className="muted">{cutWords(plain(it.m.description), 160) || '(공식 설명 없음)'} <span className="badge">영문</span></span>)}</span>
              </button>
              {isOpen && <MemberBody kind={spec.id} it={it} doc={doc} koText={k} ko={ko} onOpenPage={() => setRoute({ mem: `${spec.id}:${it.m.name}`, tab: 'mdesc' }, true)} {...sh} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// 한국어 층의 멤버 키는 "종류:이름" (예: property:width). 버전별 가용성 키(p:width)와 다르다.
const memberKeyKo = (kind: MemberKind, name: string) => `${kind}:${name}`;

export function snippetFor(kind: MemberKind, doc: ApiDoc, m: AnyMember): string {
  if (kind === 'property') return propSnippet(doc, m as Prop);
  if (kind === 'aggregation') return aggrSnippet(doc, m as Aggr);
  if (kind === 'association') return assocSnippet(doc, m as Assoc);
  if (kind === 'event') return eventSnippet(doc, m as Evt);
  return methSnippet(doc, m as Meth);
}

/** 설명 조각: 한국어·영어 원문, 사실 표(자료형·기본값·인자·반환), deprecated·experimental 안내, 공식 참고. 인라인 펼침과 멤버 상세 페이지가 함께 쓴다. */
export function MemberDescription({ kind, it, koText, ko, onApi, known, docBase, onRef }: { kind: MemberKind; it: Item; koText?: string; ko?: KoDoc | null } & Pick<Shared, 'onApi' | 'known' | 'docBase' | 'onRef'>) {
  const m = it.m;
  return (
    <>
      <div className="two">
        <div>
          <h5>한국어</h5>
          {koText ? <Sentence ko={ko ?? null} id={`members.${memberKeyKo(kind, m.name)}`} text={koText} as="p" /> : m.kd ? <p>{m.kd}</p> : <p className="muted">한국어 설명이 아직 준비되지 않았습니다.</p>}
          {!koText && m.kd && <p className="muted small">AI 번역 · 첫 문장만. 전체는 오른쪽 영어 원문</p>}
        </div>
        <div>
          <h5>영어 원문 (공식)</h5>
          <Html html={m.description || '(공식 설명 없음)'} onApi={onApi} known={known} />
        </div>
      </div>
      <dl className="kv">
        <dt>정의된 곳</dt><dd className="mono">{it.definedIn}{it.inherited ? ' (상속)' : ' (이 클래스에 있음)'}</dd>
        {kind === 'property' && <>
          <dt>자료형</dt><dd className="mono">{(m as Prop).type}</dd>
          <dt>기본값</dt><dd className="mono">{(m as Prop).defaultValue != null ? JSON.stringify((m as Prop).defaultValue) : '공식 자료에 안 적혀 있음'}</dd>
          {(m as Prop).group && <><dt>그룹</dt><dd>{(m as Prop).group}</dd></>}
          {(m as Prop).bindable && <><dt>데이터 바인딩</dt><dd>공식 자료에 바인딩 가능으로 표시됨</dd></>}
          <dt>get/set 메서드</dt><dd className="mono">{(m as Prop).methods.join(', ') || '—'}</dd>
        </>}
        {(kind === 'aggregation' || kind === 'association') && <>
          <dt>허용 타입</dt><dd className="mono">{(m as Aggr).type}</dd>
          <dt>개수</dt><dd>{(m as Aggr).cardinality} ({(m as Aggr).cardinality.endsWith('n') ? '여러 개 허용' : '최대 1개'})</dd>
          {kind === 'aggregation' && (m as Aggr).isDefault && <><dt>기본 집합</dt><dd>예 (XML 뷰에서 태그 이름 없이 자식을 넣으면 여기에 들어감)</dd></>}
          <dt>관련 메서드</dt><dd className="mono">{(m as Aggr).methods.join(', ') || '—'}</dd>
        </>}
        {kind === 'event' && <dt>기본 동작 취소</dt>}
        {kind === 'event' && <dd>{(m as Evt).allowPreventDefault ? 'preventDefault() 로 취소 가능' : '불가/미표시'}</dd>}
        {kind === 'method' && <>
          <dt>구분</dt><dd>{(m as Meth).static ? '정적(static) 메서드' : '인스턴스 메서드'}{(m as Meth).accessorOf ? ` · ${(m as Meth).accessorOf!.kind} “${(m as Meth).accessorOf!.name}”의 자동으로 생기는 get/set 메서드` : ''}</dd>
          {(m as Meth).returnValue && <><dt>반환값</dt><dd><span className="mono">{(m as Meth).returnValue!.type}</span> <Html html={(m as Meth).returnValue!.description} onApi={onApi} known={known} /></dd></>}
        </>}
        {m.since && <><dt>도입 버전(공식 since)</dt><dd>{m.since}</dd></>}
        {m.allowedFor && m.allowedFor.length > 0 && <><dt>공개 범위</dt><dd>공식 자료 표시: {m.allowedFor.join(', ')} 용도로만 공개된 항목입니다.</dd></>}
      </dl>
      {kind === 'event' && (m as Evt).parameters.length > 0 && <ParamTable title="전달되는 정보 (event parameters · oEvent.getParameter)" params={(m as Evt).parameters} onApi={onApi} known={known} />}
      {kind === 'method' && (m as Meth).parameters.length > 0 && <ParamTable title="인자" params={(m as Meth).parameters} onApi={onApi} known={known} />}
      {kind === 'method' && (m as Meth).throws && (m as Meth).throws!.length > 0 && (
        <div className="notice"><b>발생할 수 있는 예외 (throws)</b>
          <ul className="plain">{(m as Meth).throws!.map((t, i) => <li key={i}><code>{t.type ?? 'Error'}</code> <Html html={t.description} onApi={onApi} known={known} /></li>)}</ul></div>
      )}
      {m.deprecated && (
        <div className="notice warn"><b>deprecated{m.deprecated.since ? ` (${m.deprecated.since})` : ''}</b> — 공식 안내 원문:
          <Html html={m.deprecated.text || '(안내 문구 없음)'} onApi={onApi} known={known} />
          <span className="muted small">대체 방법은 상황에 따라 다를 수 있어 원문 그대로 표시합니다.</span></div>
      )}
      {m.experimental && (
        <div className="notice warn"><b>experimental{m.experimental.since ? ` (${m.experimental.since})` : ''}</b> — 공식 자료에 실험적 기능으로 표시되어 있어, 이후 버전에서 바뀌거나 사라질 수 있습니다.
          {m.experimental.text && <Html html={m.experimental.text} onApi={onApi} known={known} />}</div>
      )}
      {m.references && m.references.length > 0 && <div><h5>참고 링크 <small className="muted">(공식)</small></h5><RefList refs={m.references} docBase={docBase} known={known} onRef={onRef} /></div>}
    </>
  );
}

/** 사용 형태 조각: 호출 형태, XML 뷰 형태, 공식 예제(있을 때). */
export function MemberUsage({ kind, it, doc }: { kind: MemberKind; it: Item; doc: ApiDoc }) {
  const m = it.m;
  const xml = xmlMemberSnippet(kind, doc, m);
  return (
    <div className="stack">
      <Code code={snippetFor(kind, doc, m)} label={kind === 'method' ? '쓰는 모양: 호출 (공식 정보로 자동으로 만듦 · 실행해 확인하지 않음)' : '쓰는 모양 (공식 정보로 자동으로 만듦 · 실행해 확인하지 않음)'} />
      {xml && <Code code={xml} label="XML 뷰에서 쓰는 모양 (공식 정보로 자동으로 만듦 · 실행해 확인하지 않음)" />}
      <OfficialExamples examples={m.examples} />
    </div>
  );
}

function MemberBody({ kind, it, doc, koText, ko, onApi, known, g, minor, onVersion, docBase, onRef, onOpenPage }: { kind: MemberKind; it: Item; doc: ApiDoc; koText?: string; ko: KoDoc | null; onOpenPage: () => void } & Shared) {
  return (
    <div className="member-body">
      <p className="row"><button className="btn small primary" onClick={onOpenPage}>자세히 보기 →</button> <span className="muted small">설명·사용법·버전·쓸 수 있는 클래스를 탭으로 봅니다</span> <a className="btn small" href={officialMemberUrl(docBase, it.definedIn, kind, it.m.name)} target="_blank" rel="noreferrer noopener">공식 설명 전체<span className="sr-only"> (새 탭에서 열림)</span></a></p>
      <MemberDescription kind={kind} it={it} koText={koText} ko={ko} onApi={onApi} known={known} docBase={docBase} onRef={onRef} />
      <MemberLifeView symbol={it.definedIn} memberKey={memberKey(kind, it.m.name)} since={it.m.since} g={g} minor={minor} onVersion={onVersion} />
      <MemberUsage kind={kind} it={it} doc={doc} />
    </div>
  );
}

function ParamTable({ title, params, onApi, known }: { title: string; params: { name: string; type?: string; optional?: boolean; description?: string }[]; onApi: (n: string) => void; known: Set<string> }) {
  return (
    <div className="tbl-wrap"><h5>{title}</h5>
      <table className="tbl"><thead><tr><th>이름</th><th>자료형</th><th>필수</th><th>설명 (공식 영어)</th></tr></thead>
        <tbody>{params.map((q) => <tr key={q.name}><td className="mono">{q.name}</td><td className="mono">{q.type ?? '—'}</td><td>{q.optional ? '선택' : '필수'}</td><td><Html html={q.description ?? ''} onApi={onApi} known={known} /></td></tr>)}</tbody></table>
    </div>
  );
}
