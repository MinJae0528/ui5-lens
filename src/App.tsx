import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { HybridSection, MemberRecSection, RecSection } from './Ask';
import { parse } from './controller/routeState';
import { productOf, switchAbapZone, switchProduct, useRoute, type Product, type Route, type Ui5Mode } from './controller/route';
import { useSearchController } from './controller/useSearchController';
import { loadGlobal, loadVersion, preloadFeature, warmDetail, type Global, type VersionData } from './data';
import { Browse } from './shell/Browse';
import { useConcepts } from './shell/conceptsData';
import { HelpPanel } from './shell/Help';
import { Landing } from './shell/Landing';
import { ModeTabs } from './shell/ModeTabs';
import { ProductTabs } from './shell/ProductTabs';
import { abapGroupCounts, abapNameHits, tcodeGroupCounts, useAbap, useCompare, useTcodes } from './shell/abapData';
import type { AbapZoneId } from './shell/Abap';
import { AbapDetail, AbapGroups, AbapList, AbapZones, CompareDetail, CompareList, ConceptDetail, ConceptList, Detail, Guide, GuidePage, TcodeDetail, TcodeList, warmDetailChunk } from './shell/lazy';
import { NameResults } from './shell/NameResults';
import { FEATURE_QUICK } from './shell/quick';
import { Scope } from './shell/Scope';
import { ThemeToggle } from './shell/ThemeToggle';

const LS_KEY = 'ui5lens.version';
const lsGet = () => { try { return localStorage.getItem(LS_KEY) ?? ''; } catch { return ''; } };
const lsSet = (v: string) => { try { localStorage.setItem(LS_KEY, v); } catch { /* 저장 불가 환경이면 무시 */ } };

/** 최상위: 버전 목록과 선택한 버전의 인덱스를 불러오는 단계(로딩·오류 상태)만 맡는다. */
export function App() {
  const [g, setG] = useState<Global | null>(null);
  const [gErr, setGErr] = useState<string | null>(null);
  const [route, setRoute] = useRoute();
  const [vd, setVd] = useState<VersionData | null>(null);
  const [vErr, setVErr] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // 설명서 열림은 여기 둔다. 버전을 바꾸면 Shell 이 새로 만들어져도 열린 채로 남아야 한다.
  const [help, setHelp] = useState(false);

  useEffect(() => { if (route.api) warmDetailChunk(); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- 처음 한 번만
  useEffect(() => { setGErr(null); loadGlobal(attempt > 0).then(setG).catch((e) => setGErr(String(e.message ?? e))); }, [attempt]);

  // 현재 버전: URL(v) → 마지막 선택(localStorage) → 한국어 기준 버전. 목록에 없는 값이면 기준 버전.
  const minor = useMemo(() => {
    if (!g) return '';
    const ok = (m: string) => g.versions.versions.some((x) => x.minor === m);
    return [route.v, lsGet(), g.versions.baseMinor].find((m) => m && ok(m)) ?? g.versions.versions[0]?.minor ?? '';
  }, [g, route.v]);

  useEffect(() => {
    if (!minor) return;
    let alive = true;
    setVd(null); setVErr(null);
    if (route.api) warmDetail(minor);
    loadVersion(minor, attempt > 0).then((d) => alive && setVd(d)).catch((e) => alive && setVErr(String(e.message ?? e)));
    return () => { alive = false; };
  }, [minor, attempt]);

  const err = gErr ?? vErr;
  if (err) return (
    <div className="center-state" role="alert">
      <h1>공식 자료 목록을 불러오지 못했습니다</h1>
      <p>{err}</p>
      <p className="muted">가짜 내용으로 대신 채우지 않습니다. 직접 실행 중이라면 <code>npm run fetch:api && npm run build:data</code>로 자료를 먼저 만드세요.</p>
      <button className="btn" onClick={() => setAttempt((a) => a + 1)}>다시 시도</button>
    </div>
  );
  if (!g || !vd) return <div className="center-state grow" role="status"><div className="spinner" />{g ? `UI5 ${minor} 자료를 불러오는 중…` : '버전 목록을 불러오는 중…'}</div>;

  return <Shell key={minor} g={g} vd={vd} route={route} setRoute={setRoute} help={help} setHelp={setHelp} onVersion={(m) => { lsSet(m); setRoute({ v: m }); }} />;
}

const PLACEHOLDER = {
  name: '클래스·메서드 이름 (예: Table, setText, Button#setText) · / 키로 검색창 이동',
  feature: '하고 싶은 일 (예: 댓글 달기, 날짜 고르기) · / 키로 검색창 이동',
};

/** 화면 조립: 상태와 동작은 컨트롤러 훅이 갖고, 여기서는 모드별 배치와 그리기만 한다. */
function Shell({ g, vd, route, setRoute, onVersion, help, setHelp }: { g: Global; vd: VersionData; route: Route; setRoute: ReturnType<typeof useRoute>[1]; onVersion: (m: string) => void; help: boolean; setHelp: (v: boolean) => void }) {
  const { meta } = vd;
  const c = useSearchController({ g, vd, route, setRoute });
  const [showScope, setShowScope] = useState(false);
  const helpBtn = useRef<HTMLButtonElement>(null);
  // 사용자가 직접 열 때만 초점을 패널로 옮기고, 닫으면 사용법 버튼으로 돌려준다.
  const openHelp = () => { flushSync(() => setHelp(true)); document.getElementById('help-close')?.focus(); };
  // 초점이 패널 안(또는 어디에도 없을 때)이면 돌려주고, 검색창 등 다른 곳에 있으면 그대로 둔다.
  const closeHelp = useCallback(() => {
    const a = document.activeElement;
    const back = !a || a === document.body || !!document.getElementById('help')?.contains(a);
    setHelp(false);
    if (back) helpBtn.current?.focus();
  }, [setHelp]);
  const { q, pending, mode, rec } = c;
  const verInfo = g.versions.versions.find((v) => v.minor === meta.minor);
  const recReady = !!(rec.res && rec.res.results.length > 0);
  const memberRecReady = !!(c.memberRec && c.memberRec.results.length > 0);
  const hybridReady = !!c.hybrid;
  useEffect(() => { if (mode === 'feature') preloadFeature(); }, [mode]);
  const abap = useAbap(mode === 'abap' || (mode === 'name' && !!q));
  const tcodes = useTcodes(mode === 'abap');
  const compares = useCompare(mode === 'abap');
  const concepts = useConcepts(mode === 'concept');
  // 알 수 없는 개념 id(직접 고친 주소)는 목록만 보인다. 자료를 받기 전에는 맞는 것으로 둔다.
  const cpEntry = concepts.doc?.entries.find((e) => e.id === route.cp);
  const cpOpen = mode === 'concept' && !!route.cp && (!concepts.doc || !!cpEntry);
  // 방문 기록의 직전 주소가 개념이면 “뒤로: 그 개념”을 보여 주고, 개념에서 연 API 라면 닫을 때 기록을 되돌린다.
  const fromHash = (history.state as { from?: string } | null)?.from;
  const prev = fromHash ? parse(fromHash) : null;
  const fromEntry = mode === 'concept' && prev?.m === 'concept' && !prev.api && prev.cp !== route.cp ? concepts.doc?.entries.find((e) => e.id === prev.cp) ?? null : null;
  const closeApi = () => {
    if (mode === 'concept' && prev?.m === 'concept' && !prev.api && prev.cp === route.cp) history.back();
    else setRoute({ api: null, mem: '', mq: '', tab: 'overview' }, true);
  };
  const detailRef = useRef<HTMLElement>(null);
  const openConcept = (cp: string) => {
    // 지금 칸의 스크롤 위치를 방문 기록에 남겨 뒤로 갔을 때 보던 곳으로 돌아온다.
    history.replaceState({ ...history.state, y: detailRef.current?.scrollTop ?? 0 }, '');
    setRoute({ cp, api: null, mem: '', mq: '', tab: 'overview' }, true);
  };
  const openConceptApi = (name: string) => {
    history.replaceState({ ...history.state, y: detailRef.current?.scrollTop ?? 0 }, '');
    c.select(name);
  };
  useLayoutEffect(() => {
    if (mode === 'concept' && concepts.doc && detailRef.current) detailRef.current.scrollTop = (history.state as { y?: number } | null)?.y ?? 0;
  }, [mode, route.cp, route.api, concepts.doc]);
  const abapHits = mode === 'name' && q && abap.doc ? abapNameHits(abap.doc.entries, q) : [];
  // 상위 구분(UI5 | ABAP). 주소의 모드에서 계산하고, UI5 로 돌아올 때를 위해 직전 UI5 모드를 기억한다.
  const product = productOf(mode);
  const lastUi5 = useRef<Ui5Mode>('name');
  useEffect(() => { if (product === 'ui5') lastUi5.current = mode as Ui5Mode; }, [product, mode]);
  const onProduct = (p: Product) => { if (p !== product) setRoute(switchProduct(p, lastUi5.current), true); };
  const abapGroups = useMemo(() => abapGroupCounts(abap.doc?.entries ?? []), [abap.doc]);
  // 주소의 개념·ABAP 항목·버전이 앱에 없으면 말없이 첫 화면으로 가지 않고 한 줄로 알린다. 자료가 아직 오는 중이면 알리지 않는다.
  const abapDocNow = route.az === 'tcode' ? tcodes.doc : route.az === 'compare' ? compares.doc : abap.doc;
  const missing =
    route.v && g && !g.versions.versions.some((x) => x.minor === route.v) ? `UI5 ${route.v} 자료가 없어 ${meta.minor}로 열었습니다.`
    : mode === 'concept' && route.cp && concepts.doc && !cpEntry ? `“${route.cp}” 항목을 찾지 못했습니다.`
    : mode === 'abap' && route.ab && abapDocNow && !abapDocNow.entries.some((e) => e.id === route.ab) ? `“${route.ab}” 항목을 찾지 못했습니다.`
    : null;
  const zone: AbapZoneId = route.az === 'tcode' ? 'tcode' : route.az === 'compare' ? 'compare' : 'syntax'; // ABAP 안의 구역(문법 사전 | tcode 사전 | 헷갈리는 짝)
  const tcodeGroups = useMemo(() => tcodeGroupCounts(tcodes.doc), [tcodes.doc]);
  const zoneGroups = zone === 'tcode' ? tcodeGroups : zone === 'compare' ? [] : abapGroups; // 헷갈리는 짝은 그룹 칩이 없다
  const abapGroup = zoneGroups.some(([name]) => name === route.ag) ? route.ag : ''; // 알 수 없는 그룹 이름(직접 고친 주소)은 전체로
  const hasDetail = !!route.api || cpOpen || (mode === 'guide' && !!route.tp) || (mode === 'abap' && !!route.ab);
  const guideOn = (meta.counts.topics ?? 0) > 0; // 문서 목차 자료가 앱에 없으면 그 방식(탭·빠른 시작·도움말)을 숨긴다
  const landing = <Landing guide={guideOn} vd={vd} g={g} mode={mode} onQuick={c.quick} onMode={c.setMode} onLib={(lib) => setRoute({ m: 'browse', lib, api: null }, true)} onPick={c.select} />;

  const status = (() => {
    if (pending) return '검색 중…';
    if (!q) return '';
    if (mode === 'name') return `UI5 ${meta.minor} · 클래스 ${c.results.length}개 · 메서드·속성·이벤트 ${c.allGroups.length}개`;
    if (mode === 'feature') return recReady || memberRecReady || hybridReady ? '적은 말을 공식 이름·설명 등과 비교해 골랐습니다' : '';
    return '';
  })();

  return (
    <div className={`app ${hasDetail ? 'has-detail' : ''}`} data-product={product} data-mode={mode}>
      {/* 머리 한 줄: 브랜드 · 제품(UI5|ABAP) · 전역 설정(UI5 버전·범위, 화면 밝기). 설정은 이 자리 한 곳에만 둔다(근접성). */}
      <header className="top">
        <h1 className="sr-only">ERP Lens · UI5 API와 ABAP 기초를 한국어로</h1>
        <div className="brand"><span className="logo">ERP Lens</span><span className="tag">UI5 API와 ABAP 기초를 한국어로</span></div>
        <ProductTabs product={product} onProduct={onProduct} />
        <div className="global">
          {/* 버전은 UI5 에만 있다. ABAP 에는 UI5 버전이 없어 이 자리를 비운다. */}
          {product === 'ui5' && (
            <>
              <div className="ver-pick">
                <label htmlFor="ver">UI5 버전</label>
                <select id="ver" value={meta.minor} onChange={(e) => onVersion(e.target.value)} aria-label="UI5 버전 선택">
                  {g.versions.versions.map((v) => (
                    <option key={v.minor} value={v.minor}>{v.minor} ({v.version}){v.lts ? ' · LTS' : ''}{v.sapuiversion ? ` · SAP 매핑 ${v.sapuiversion}` : ''}</option>
                  ))}
                </select>
              </div>
              <button className="scope-chip" onClick={() => setShowScope((s) => !s)} aria-expanded={showScope}>
                UI5 <b>{meta.version}</b>{verInfo?.lts ? ' LTS' : ''}<span className="chip-extra"> · 검색 {meta.counts.searchable.toLocaleString()}개 · 한국어 상세 <b>{meta.counts.detailedKo}</b>개{meta.dataKind === 'demo' ? '' : ' · 공식 api.json'}</span>
                {/* 가짜 데이터 경고는 좁은 화면에서도 숨기지 않는다 */}
                {meta.dataKind === 'demo' && <span className="warn-text"> · 연습용 가짜 데이터</span>}
              </button>
            </>
          )}
          <button ref={helpBtn} type="button" className="help-btn" aria-expanded={help} aria-controls="help" onClick={help ? closeHelp : openHelp}>사용법</button>
          <ThemeToggle />
        </div>
      </header>
      <section className="ctx" id="ctx" role="tabpanel" aria-labelledby={`ptab-${product}`}>
        {product === 'ui5' ? (
          <ModeTabs mode={mode} onMode={c.setMode} docBase={meta.docBase} guide={guideOn} />
        ) : (
          <>
            <AbapZones zone={zone} onZone={(z) => setRoute(switchAbapZone(z === 'tcode' ? 'tcode' : z === 'compare' ? 'compare' : ''), true)} syntaxCount={abap.doc?.entries.length} tcodeCount={tcodes.doc?.entries.length} compareCount={compares.doc?.entries.length} />
            <AbapGroups groups={zoneGroups} total={zone === 'tcode' ? tcodes.doc?.entries.length ?? 0 : abap.doc?.entries.length ?? 0} active={abapGroup} onPick={(ag) => setRoute({ ag, ab: '' })} />
          </>
        )}
      </section>
      {product === 'ui5' && showScope && <Scope g={g} vd={vd} onVersion={(m) => { onVersion(m); setShowScope(false); }} onPick={(n) => { c.select(n); setShowScope(false); }} />}

      <main className="work">
      <div className="panes">
        <section className="pane list-pane" aria-label="검색과 결과 목록" role="tabpanel" aria-labelledby={mode === 'abap' ? 'ptab-abap' : `mode-${mode}`}>
          {c.typed && (
            <div className="search-box">
              <label htmlFor="q" className="sr-only">{mode === 'name' ? '클래스·메서드 이름 검색' : '하고 싶은 일 검색'}</label>
              <input
                id="q" ref={c.inputRef} autoFocus type="search" autoComplete="off" spellCheck={false}
                placeholder={PLACEHOLDER[mode as 'name' | 'feature']}
                value={c.draft} onChange={(e) => c.setDraft(e.target.value)} onKeyDown={c.onKey}
                role="combobox" aria-expanded={c.items.length > 0} aria-controls={mode === 'name' && c.items.length > 0 ? 'cands' : undefined} aria-activedescendant={c.items.length ? `cand-${c.active}` : undefined}
              />
              <div className="search-status" role="status" aria-live="polite">{status}</div>
            </div>
          )}

          {c.typed && (
            <div className="cands" ref={c.listRef} onScroll={(e) => c.onScroll(e.currentTarget.scrollTop)}>
              {!q && !pending && <div className="only-narrow">{landing}</div>}

              {abapHits.length > 0 && !pending && (
                <div className="notice"><b>ABAP 기본</b>에도 있습니다: {abapHits.map((e) => <button key={e.id} className="chip" onClick={() => setRoute({ ...switchProduct('abap', lastUi5.current), ab: e.id, ag: '' }, true)}>{e.term}</button>)}</div>
              )}

              {mode === 'name' && q && !pending && (
                <NameResults
                  q={q} kf={c.kf} setKind={c.setKind}
                  classList={c.classList} shownClasses={c.shownClasses} groups={c.groups} shownGroups={c.shownGroups} kindCounts={c.kindCounts} allGroupsCount={c.allGroups.length} allClassCount={c.results.length} items={c.items}
                  active={c.active} setActive={c.setActive} selected={route.api}
                  showAcc={c.showAcc} setShowAcc={c.setShowAcc} moreClasses={c.moreClasses} setMoreClasses={c.setMoreClasses} moreMembers={c.moreMembers} setMoreMembers={c.setMoreMembers}
                  memberLoading={c.memberLoading} memberError={c.memberError} suggest={c.suggestOn ? c.suggest : null} select={c.select} openMember={c.openMember} toFeature={() => c.quick(q, 'feature')}
                />
              )}

              {mode === 'feature' && q && !pending && (
                <>
                  {(rec.loading || c.memberLoading) && !c.recFailed && <p className="muted pad" role="status">어울리는 API를 고르는 중…</p>}
                  {c.recFailed && (
                    <div className="notice warn" role="alert">
                      <b>추천용 자료를 불러오지 못했습니다.</b> 결과가 없는 것이 아니라 불러오기에 실패한 것입니다(네트워크 또는 자료 파일 문제). 이름으로 찾기는 계속 쓸 수 있습니다.
                      <div className="row"><button className="btn small" onClick={c.retryLoad}>다시 시도</button> <button className="btn small" onClick={() => c.quick(q, 'name')}>이름으로 찾기</button></div>
                    </div>
                  )}
                  {c.hybrid && <HybridSection res={c.hybrid} onPick={c.select} onOpen={c.openMember} />}
                  {recReady && <RecSection res={rec.res!} version={meta.version} index={c.searchable} selected={route.api} onPick={c.select} />}
                  {memberRecReady && <MemberRecSection res={c.memberRec!} onOpen={c.openMember} />}
                  {!rec.loading && !c.memberLoading && !c.recFailed && !recReady && !memberRecReady && !hybridReady && (
                    <div className="empty" role="status">
                      <b>“{q}”</b>에 어울리는 API를 찾지 못했습니다. UI5 {meta.minor} 공식 자료에 겹치는 낱말이 없었습니다.
                      <p className="muted">존재하지 않는 API를 만들어 보여 주지 않습니다. 영어 낱말(예: <code>date picker</code>)로 다시 적거나, 이름을 안다면 <b>이름으로 찾기</b>를 쓰세요. 다른 버전에는 있을 수 있습니다.</p>
                      <div className="chips">{FEATURE_QUICK.slice(0, 4).map((x) => <button key={x} className="chip" onClick={() => c.quick(x, 'feature')}>{x}</button>)}</div>
                      <button className="btn" onClick={() => c.quick(q, 'name')}>“{q}” 이름으로 찾기</button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {mode === 'browse' && <div className="cands"><Browse index={c.searchable} lib={route.lib} selected={route.api} onLib={(lib) => setRoute({ lib })} onPick={c.select} /></div>}
          {mode === 'abap' && <div className="cands">{zone === 'tcode'
            ? <TcodeList res={tcodes} ab={route.ab} group={abapGroup} onPick={(ab) => setRoute({ ab }, true)} />
            : zone === 'compare'
            ? <CompareList res={compares} ab={route.ab} onPick={(ab) => setRoute({ ab }, true)} />
            : <AbapList res={abap} ab={route.ab} group={abapGroup} onPick={(ab) => setRoute({ ab }, true)} />}</div>}
          {mode === 'concept' && <div className="cands"><ConceptList res={concepts} cp={route.cp} onPick={openConcept} /></div>}
          {mode === 'guide' && <div className="cands"><Guide minor={meta.minor} hasTopics={!!meta.counts.topics} tp={route.tp} onTopic={(tp) => setRoute({ tp, api: null }, true)} /></div>}
        </section>

        <section className="pane detail-pane" aria-label="상세" ref={detailRef}>
          {missing && <p className="notice" role="status">{missing}</p>}
          {route.api ? (
            <Detail
              key={`${meta.minor}/${route.api}`} name={route.api} g={g} vd={vd} known={c.known} route={route} setRoute={setRoute} siblings={c.siblings}
              onBack={closeApi} backLabel={mode === 'concept' && route.cp ? '개념으로' : undefined}
              onApi={c.select} onVersion={onVersion}
            />
          ) : mode === 'concept' ? (
            <ConceptDetail res={concepts} cp={route.cp} vd={vd} known={c.known} from={fromEntry} onPick={openConcept} onList={() => setRoute({ cp: '' }, true)} onBack={() => history.back()} onApi={openConceptApi} />
          ) : mode === 'abap' ? (
            <div className="detail-empty guide-wrap">{zone === 'tcode'
              ? <TcodeDetail res={tcodes} ab={route.ab} syntax={abap.doc} onBack={() => setRoute({ ab: '' }, true)} onTcode={(ab) => setRoute({ ab }, true)} onConcept={(ab) => setRoute({ az: '', ab, ag: '' }, true)} />
              : zone === 'compare'
              ? <CompareDetail res={compares} ab={route.ab} syntax={abap.doc} onBack={() => setRoute({ ab: '' }, true)} onSyntax={(ab) => setRoute({ az: '', ab, ag: '' }, true)} />
              : <AbapDetail res={abap} ab={route.ab} tcodes={tcodes.doc} compares={compares.doc} onCompare={(ab) => setRoute({ az: 'compare', ab, ag: '' }, true)} onTcode={(ab) => setRoute({ az: 'tcode', ab, ag: '' }, true)} onBack={() => setRoute({ ab: '' }, true)} />}</div>
          ) : mode === 'guide' && guideOn ? (
            <div className="detail-empty guide-wrap"><GuidePage minor={meta.minor} hasTopics={!!meta.counts.topics} docBase={meta.docBase} tp={route.tp} onTopic={(tp) => setRoute({ tp }, true)} onBack={() => setRoute({ tp: '' }, true)} /></div>
          ) : (
            <div className="detail-empty only-wide">{landing}</div>
          )}
        </section>
      </div>
      {help && <HelpPanel version={route.v} onClose={closeHelp} guide={guideOn} />}
      </main>
    </div>
  );
}
