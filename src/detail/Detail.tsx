import { useEffect, useState } from 'react';
import { loadDetail, NotInVersion, type Detail as DetailData } from '../data';
import { koStatusFor } from '../domain/ko';
import { mergeMembers, MEMBER_SPECS, type MemberSpec } from '../domain/members';
import type { MemberKind } from '../types';
import { CopyButton, DepBadge, KoBadge } from '../ui';
import { CheckSummaryBar } from './Check';
import { Constructor } from './Constructor';
import { DetailTabs } from './DetailTabs';
import { Examples } from './Examples';
import { examplesMark } from '../domain/listView';
import { Inheritance } from './Inheritance';
import { VersionGlance } from './Life';
import { MemberPage } from './MemberPage';
import { MemberTab } from './MemberTab';
import { NotInThisVersion } from './NotInVersion';
import { Overview } from './Overview';
import type { DetailProps } from './props';
import { Usage } from './Usage';
import { Versions } from './Versions';

type LoadState = { status: 'loading' } | { status: 'error'; msg: string; notInVersion?: boolean } | { status: 'ok'; data: DetailData };
const VALID_TABS = ['overview', 'ctor', ...MEMBER_SPECS.map((k) => k.id), 'inheritance', 'usage', 'examples', 'versions'];

/** 상세 화면의 뼈대: 자료 로딩 상태, 머리, 탭 줄, 탭 본문 선택. 각 탭의 내용은 같은 폴더의 파일이 맡는다. */
export function Detail(p: DetailProps) {
  const { name, route, setRoute } = p;
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    setState({ status: 'loading' });
    loadDetail(p.vd, name).then((data) => alive && setState({ status: 'ok', data })).catch((e) => alive && setState({ status: 'error', msg: String(e.message ?? e), notInVersion: e instanceof NotInVersion }));
    return () => { alive = false; };
  }, [name, attempt]);

  const back = <button className="btn back" onClick={p.onBack}>{p.backLabel ?? '← 검색 결과'}</button>;

  if (state.status === 'loading') return (
    <div className="detail"><div className="detail-bar">{back}</div>
      <div className="center-state" role="status"><div className="spinner" />{name} 상세 정보를 불러오는 중…</div></div>
  );
  if (state.status === 'error' && state.notInVersion) return <NotInThisVersion name={name} p={p} back={back} />;
  if (state.status === 'error') return (
    <div className="detail"><div className="detail-bar">{back}</div>
      <div className="center-state" role="alert">
        <h2>공식 자료를 불러오지 못했습니다</h2>
        <p><code>{name}</code> · {state.msg}</p>
        <p className="muted">불러오지 못한 내용은 지어내지 않습니다.</p>
        <div className="row"><button className="btn" onClick={() => setAttempt((a) => a + 1)}>다시 시도</button>
          <a className="btn" href={`${p.vd.meta.docBase}/#/api/${encodeURIComponent(name)}`} target="_blank" rel="noreferrer noopener">공식 사이트에서 열기<span className="sr-only"> (새 탭에서 열림)</span></a></div>
      </div></div>
  );

  const { chain, ko, koError, chainErrors } = state.data;
  const doc = chain[0];
  const koStatus = koStatusFor(ko, p.vd.meta.minor);
  const others = p.siblings.filter((c) => c.entry.n !== name);
  const hasCtor = doc.kind === 'class' && !!doc.ctor;
  const hasUsage = !!ko && (ko.usage.prerequisites.length > 0 || ko.usage.exampleFlow.length > 0 || ko.usage.recommended.length > 0);
  const hasExamples = examplesMark(ko, false) === '있음';
  const tab = VALID_TABS.includes(route.tab) && (route.tab !== 'ctor' || hasCtor) ? route.tab : 'overview';
  const goTab = (t: string) => setRoute({ tab: t, mq: '' }, true);
  const onRef = (api: string, member: string | null) => (member ? setRoute({ api, mem: '', tab: 'method', mq: member }, true) : p.onApi(api));
  // 멤버 상세 페이지(예: mem=method:setText)
  if (route.mem) {
    const [mk, ...rest] = route.mem.split(':');
    return <MemberPage p={p} chain={chain} ko={ko} kind={mk as MemberKind} name={rest.join(':')} back={back} />;
  }
  const counts = (kind: MemberSpec) => ({ own: doc[kind.plural].length, merged: mergeMembers(chain, kind.plural).length });

  return (
    <div className="detail">
      <div className="detail-bar">{back}</div>
      <header className="detail-head">
        <div className="eyebrow">현재 선택한 API · {doc.library} · {doc.kind}</div>
        <h2 className="api-name">{doc.name}</h2>
        <div className="badges">
          <span className="badge b-sel">UI5 {p.vd.meta.version}</span>
          <DepBadge long since={doc.deprecated ? doc.deprecated.since ?? true : null} />
          {/* AI 초안(대조 기준 버전과 같음)일 때는 배지 대신 아래 문장 배지 요약을 보인다 */}
          {koStatus !== 'draft' && <KoBadge status={koStatus} mt={!!doc.kd} />}
          {doc.abstract && <span className="badge" title="직접 만들 수 없고 상속해서 쓰는 클래스">abstract</span>}
          {doc.final && <span className="badge">final</span>}
          {doc.experimental && <span className="badge b-warn" title="공식 자료에 실험적 기능으로 표시됨">experimental</span>}
        </div>
        {/* 동작(버튼)과 외부 링크 묶음을 상태 표시(배지)와 다른 줄에 둔다. 새 탭 안내는 화면 낭독기용 숨김 글자로만(보이는 ↗ 없음). */}
        <div className="head-actions">
          <CopyButton text={doc.name} label="이름 복사" />
          <span className="ext-group" role="group" aria-label="공식 사이트(새 탭)">
            <span className="ext-label">공식 사이트<span className="sr-only"> (새 탭에서 열림)</span></span>
            <a href={doc.sourceUrl} target="_blank" rel="noreferrer noopener">문서(영어)</a>
            <a href={`${p.vd.meta.docBase}/#/entity/${encodeURIComponent(doc.name)}`} target="_blank" rel="noreferrer noopener" title="ui5.sap.com의 이 컨트롤 예제 목록">공식 예제 보기(영어)</a>
          </span>
        </div>
        {ko && <CheckSummaryBar ko={ko} />}
        <VersionGlance name={doc.name} g={p.g} current={p.vd.meta.minor} deprecated={doc.deprecated} since={doc.since} onVersion={p.onVersion} onMore={() => goTab('versions')} />
        {others.length > 0 && (
          <div className="siblings" aria-label="같은 검색어의 다른 검색 결과">
            <span className="muted small">다른 검색 결과:</span>
            {others.map((c) => <button key={c.entry.n} className="link mono" onClick={() => p.onApi(c.entry.n)}>{c.entry.n}</button>)}
          </div>
        )}
      </header>
      {koError && <div className="notice warn" role="alert">한국어 설명 자료를 <b>불러오지 못했습니다</b>({koError}). 이 화면의 “한국어 설명 없음” 표시는 자료가 없어서가 아니라 불러오기에 실패했기 때문일 수 있습니다. <button className="btn small" onClick={() => setAttempt((a) => a + 1)}>다시 시도</button></div>}
      {chainErrors.length > 0 && <div className="notice warn" role="alert">상속 부모 자료 일부를 불러오지 못해 상속 항목이 불완전할 수 있습니다: {chainErrors.join('; ')}</div>}

      <DetailTabs label="API 정보 종류" cur={tab} onTab={goTab} tabs={[
        { id: 'overview', label: '개요' },
        ...(hasCtor ? [{ id: 'ctor', label: <>생성자 <small><span className="en">Constructor</span></small></> }] : []),
        ...MEMBER_SPECS.map((k) => {
          const c = counts(k);
          return { id: k.id, label: <>{k.label} <small>{!k.label.includes('(') && <span className="en">{k.en} · </span>}{c.own}{c.merged > c.own ? `+${c.merged - c.own}` : ''}</small></> };
        }),
        { id: 'inheritance', label: '상속' },
        // 내용이 없는 "쓰기 전 확인"·"예제" 탭은 숨긴다(공개 클래스 대부분). 한국어 자료를 못 불러왔을 때와, 주소로 이미 그 탭을 연 경우는 그대로 둔다.
        ...(hasUsage || !!koError || tab === 'usage' ? [{ id: 'usage', label: '쓰기 전 확인' }] : []),
        ...(hasExamples || !!koError || tab === 'examples' ? [{ id: 'examples', label: <>예제{examplesMark(ko, !!koError) && <> <small>{examplesMark(ko, !!koError)}</small></>}</> }] : []),
        { id: 'versions', label: '버전·deprecated' },
      ]} />

      <div className="tab-body" role="tabpanel">
        {tab === 'overview' && <Overview chain={chain} ko={ko} koStatus={koStatus} p={p} goTab={goTab} />}
        {tab === 'ctor' && <Constructor doc={doc} p={p} goTab={goTab} />}
        {MEMBER_SPECS.filter((k) => k.id === tab).map((k) => (
          <MemberTab key={k.id} spec={k} chain={chain} ko={ko} route={route} setRoute={setRoute} onApi={p.onApi} known={p.known} g={p.g} minor={p.vd.meta.minor} onVersion={p.onVersion} docBase={p.vd.meta.docBase} onRef={onRef} />
        ))}
        {tab === 'inheritance' && <Inheritance chain={chain} p={p} />}
        {tab === 'usage' && <Usage ko={ko} />}
        {tab === 'examples' && <Examples ko={ko} minor={p.vd.meta.minor} officialUrl={`${p.vd.meta.docBase}/#/entity/${encodeURIComponent(doc.name)}`} />}
        {tab === 'versions' && <Versions chain={chain} ko={ko} koStatus={koStatus} p={p} />}
      </div>
    </div>
  );
}

