import { useEffect, useRef, type ReactNode } from 'react';
import { CHECK_LABEL } from '../domain/check';
import { escClosesHelp, HELP_LINKS, helpHref } from '../domain/help';
import { DepBadge, KoBadge } from '../ui';

/** 좁은 화면에서는 패널이 화면을 덮으므로, 바로가기를 누르면 닫아서 연 화면이 보이게 한다(styles.css 의 폭과 같아야 함). */
const COVERS = '(max-width: 900px)';

function Sec({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return <details open={open}><summary>{title}</summary><div>{children}</div></details>;
}

/** 바로가기 링크. 패널 밖에 정의해야 화면이 바뀔 때 다시 만들어지지 않아 키보드 초점이 남는다. */
function Go({ to, version, onClose, code, children = '바로가기' }: { to: keyof typeof HELP_LINKS; version: string; onClose: () => void; code?: boolean; children?: ReactNode }) {
  return <>
    <a className="btn small" href={helpHref(HELP_LINKS[to], version)} onClick={() => { if (window.matchMedia(COVERS).matches) onClose(); }}>{children}</a>
    {code && <code>{HELP_LINKS[to]}</code>}
  </>;
}

/** 오른쪽 사용 설명서. 열고 닫는 상태는 App 이 가진다(버전을 바꾸면 Shell 이 새로 만들어지기 때문). */
export function HelpPanel({ version, onClose, guide }: { version: string; onClose: () => void; guide: boolean }) {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // 캡처 단계에서 본다. 검색창이 글자를 지우기 전의 값을 읽어야 Esc 한 번에 둘 다 닫히지 않는다.
    const onKey = (e: KeyboardEvent) => {
      if (!e.isComposing && escClosesHelp(e.key, e.target as HTMLInputElement)) onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const jump = (id: string) => {
    const b = body.current, h = b?.querySelector(`#${id}`);
    if (b && h) b.scrollTop += h.getBoundingClientRect().top - b.getBoundingClientRect().top;
  };
  const nav = { version, onClose };

  return (
    <aside className="help" id="help" aria-label="사용 설명서">
      <header><b>사용 설명서</b><button type="button" className="btn small" id="help-close" onClick={onClose}>닫기</button></header>
      <nav className="help-toc" aria-label="설명서 목차">
        <button type="button" className="btn small" onClick={() => jump('help-s1')}>화면 구성</button>
        <button type="button" className="btn small" onClick={() => jump('help-s2')}>기능 사용법</button>
        <button type="button" className="btn small" onClick={() => jump('help-s3')}>표시의 뜻</button>
      </nav>
      <div className="help-body" ref={body} tabIndex={0} aria-label="설명서 본문">
        <h2 id="help-s1">화면 구성</h2>
        <p>SAP 개발을 배우는 사람을 위한 한국어 설명 사이트입니다. 맨 위에서 <b>UI5</b>(화면 개발용 API) 또는 <b>ABAP</b>(SAP 개발 언어)를 고릅니다.</p>
        <div className="help-map" aria-label="화면 영역 그림">
          <div>맨 위: UI5 / ABAP 탭, UI5 버전, 사용법, 밝기</div>
          <div>그 아래: 메뉴</div>
          <div className="help-two"><div>왼쪽: 검색과 목록</div><div>오른쪽: 선택한 항목의 상세</div></div>
        </div>
        <p className="small muted">좁은 화면에서는 목록과 상세를 번갈아 보여 줍니다.</p>
        <table className="tbl">
          <thead><tr><th>탭</th><th>메뉴</th></tr></thead>
          <tbody>
            <tr><td>UI5</td><td>{guide ? '이름으로 찾기, 하고 싶은 일로 찾기, 라이브러리별 보기, 공식 문서 목차, 개념 익히기' : '이름으로 찾기, 하고 싶은 일로 찾기, 라이브러리별 보기, 개념 익히기'}</td></tr>
            <tr><td>ABAP</td><td>문법 사전, tcode 사전, 헷갈리는 짝</td></tr>
          </tbody>
        </table>

        <h2 id="help-s2">기능 사용법</h2>
        <Sec title="검색 (이름으로 찾기)" open>
          <ul><li>클래스·메서드·속성·이벤트 이름을 적습니다. 예: <code>Table</code>, <code>setText</code>, <code>Button#setText</code></li>
            <li><code>/</code> 키는 검색창으로 이동, 위·아래 방향키는 결과 선택, Enter는 열기, Esc는 검색어 지우기입니다.</li></ul>
          <div className="help-go"><Go {...nav} to="search" code /></div>
        </Sec>
        <Sec title="검색 결과 목록">
          <ul><li>"클래스·네임스페이스"와 "메서드·속성·이벤트"로 나뉘고, 같은 이름의 항목은 한 묶음입니다.</li>
            <li>전체·클래스·메서드·속성·이벤트·구성 요소·연결 단추로 종류를 좁힙니다.</li>
            <li>"자동으로 생기는 get/set 메서드도 보기"를 켜면 함께 보입니다.</li></ul>
        </Sec>
        <Sec title="상세 화면의 탭">
          <table className="tbl">
            <thead><tr><th>탭</th><th>볼 수 있는 것</th></tr></thead>
            <tbody>
              <tr><td>개요</td><td>설명, 언제 쓰는지, 비슷한 API와 비교(있는 경우), 기본 정보, 공식 링크</td></tr>
              <tr><td>생성자</td><td>설명, 인자, 만드는 형태(생성자가 있는 항목만). 여러 클래스에 똑같이 나오는 정해진 문장만 "AI 번역" 한국어로 보여 주고 영어 원문을 함께 둡니다. 그 밖의 설명은 영어입니다</td></tr>
              <tr><td>속성·구성 요소·연결·이벤트·메서드</td><td>항목 검색, "상속받은 것도 보기", 항목을 눌러 펼치기</td></tr>
              <tr><td>상속</td><td>부모 클래스와 물려받은 항목 수</td></tr>
              <tr><td>쓰기 전 확인</td><td>먼저 갖춰야 할 것, 대표 예제의 순서, 권장 사항(정리된 API만)</td></tr>
              <tr><td>예제</td><td>예제 코드와 실행</td></tr>
              <tr><td>버전·deprecated</td><td>버전별로 있는지, 더 이상 권장하지 않는 항목</td></tr>
            </tbody>
          </table>
          <p className="small">탭이 다 보이지 않으면 "더 보기"를 누릅니다. 펼친 항목의 "자세히 보기"를 누르면 그 메서드·속성만의 화면(설명, 사용법·예제, 버전, 쓸 수 있는 클래스)이 열립니다.</p>
          <div className="help-go"><Go {...nav} to="detail" code>바로가기: sap.m.Table</Go></div>
        </Sec>
        <Sec title="버전 바꾸기">
          <ul><li>UI5 탭의 맨 위 "UI5 버전"에서 고릅니다. 앱에 담긴 버전만 나옵니다.</li>
            <li>"버전·deprecated" 탭의 버전 칸을 눌러도 바뀝니다.</li>
            <li>버전 옆의 "UI5 (버전)" 단추를 누르면 지원 범위와 담긴 버전 목록이 펼쳐집니다.</li></ul>
          <div className="help-go"><Go {...nav} to="versions" code>바로가기: 버전 탭 예시</Go></div>
        </Sec>
        <Sec title="예제 실행">
          <ul><li>"예제" 탭에서 "실행해 보기"를 누르면 공식 UI5 서버에서 불러와 실행합니다. 인터넷이 필요합니다.</li>
            <li>"코드 복사"로 코드를 가져갑니다.</li>
            <li>예제가 없는 API는 공식 사이트 링크를 안내합니다.</li></ul>
          <div className="help-go"><Go {...nav} to="examples" code>바로가기: 예제 탭 예시</Go></div>
        </Sec>
        <Sec title="하고 싶은 일로 찾기">
          <ul><li>이름을 모를 때 "날짜 고르기"처럼 하고 싶은 일을 적으면 컨트롤과 메서드·이벤트를 추천합니다.</li>
            <li>정확도가 낮은 부분이 있는 실험적 기능입니다. 이름을 알면 이름 검색이 정확합니다.</li></ul>
          <div className="help-go"><Go {...nav} to="feature" code /></div>
        </Sec>
        <Sec title={guide ? '라이브러리별 보기 · 공식 문서 목차' : '라이브러리별 보기'}>
          <ul><li>라이브러리를 고른 뒤 클래스를 누릅니다. 이름 검색과 종류 단추로 좁힐 수 있습니다.</li>
            {guide && <li>공식 문서 목차는 제목으로 찾아 공식 사이트(영어)로 이동합니다. 본문은 담고 있지 않습니다.</li>}</ul>
          <div className="help-go"><Go {...nav} to="browse">라이브러리별 보기</Go>{guide && <Go {...nav} to="guide">문서 목차</Go>}</div>
        </Sec>
        <Sec title="개념 익히기">
          <ul><li>MVC, 바인딩 같은 개념을 검색하거나 묶음별로 고릅니다.</li>
            <li>설명 속 링크와 연결 그림을 눌러 관련 개념으로 이동합니다.</li></ul>
          <div className="help-go"><Go {...nav} to="concept" code /></div>
        </Sec>
        <Sec title="ABAP 문법 사전">
          <ul><li>키워드로 검색하거나 위쪽 그룹 단추로 좁힙니다.</li>
            <li>항목을 누르면 한 줄 설명, 예제, 주의점, 공식 링크가 나옵니다.</li></ul>
          <div className="help-go"><Go {...nav} to="abap" code /></div>
        </Sec>
        <Sec title="tcode 사전">
          <ul><li>tcode는 SAP 화면을 바로 여는 명령입니다. <code>SE11</code>, "테이블 보기", <code>/nse38</code> 처럼 찾습니다.</li>
            <li>항목에서 열리는 화면, 할 수 있는 일, 이어서 쓰는 tcode를 봅니다.</li></ul>
          <div className="help-go"><Go {...nav} to="tcode" code /></div>
        </Sec>
        <Sec title="헷갈리는 짝">
          <ul><li>비슷한 문법·개념의 차이를 표로 나란히 봅니다.</li>
            <li>검색한 뒤 항목을 누르고, 관련 문법 항목으로 이동할 수 있습니다.</li></ul>
          <div className="help-go"><Go {...nav} to="compare" code /></div>
        </Sec>

        <h2 id="help-s3">표시의 뜻</h2>
        <p>UI5 한국어 설명의 문장마다 붙는 표시입니다. 배지를 누르면 근거가 펼쳐집니다.</p>
        <table className="tbl"><tbody>
          <tr><td><span className="badge s-ok">{CHECK_LABEL.ok}</span></td><td>Claude·Codex 두 AI가 공식 문서와 대조해 모두 통과</td></tr>
          <tr><td><span className="badge s-warn">{CHECK_LABEL.warn}</span></td><td>판정이 엇갈림, 틀림 의견, 근거를 못 찾음 등. 이유는 배지를 눌러 확인</td></tr>
          <tr><td><span className="badge s-tr">{CHECK_LABEL.tr}</span></td><td>공식 영어 문장을 AI가 번역. 아직 교차 검증 전</td></tr>
          <tr><td><span className="badge s-draft">{CHECK_LABEL.draft}</span></td><td>AI가 썼고 검증 판정이 없음</td></tr>
        </tbody></table>
        <p>그 밖의 표시</p>
        <table className="tbl"><tbody>
          <tr><td><KoBadge status="draft" /></td><td>이 API에 AI가 쓴 한국어 설명이 있음</td></tr>
          <tr><td><KoBadge status="stale" /></td><td>지금 버전의 영어 원문이 한국어 설명의 기준과 다름</td></tr>
          <tr><td><span className="badge b-ok">✓ UI5 (버전)에서 실행 확인</span></td><td>예제가 그 버전에서 화면에 그려지는 것까지 확인. 버튼 조작은 확인 범위가 아님</td></tr>
          <tr><td><DepBadge since={true} /></td><td>공식 자료가 사용을 권장하지 않음</td></tr>
          <tr><td><span className="badge b-warn">experimental</span></td><td>실험적 기능. 이후 버전에서 바뀔 수 있음</td></tr>
          <tr><td><span className="badge b-ok">초록</span> <span className="badge b-warn">주황</span> <span className="badge">회색</span></td><td>버전 칸: 있음, deprecated, 없음</td></tr>
          <tr><td><span className="badge b-draft">AI 작성</span></td><td>ABAP 사전의 설명. "{CHECK_LABEL.ok.replace('✓ ', '')}" 표시 대상이 아님</td></tr>
        </tbody></table>
        <p className="small muted">SAP와 관계없는 학생 프로젝트입니다. 공식 문서를 대신하지 않으니 중요한 내용은 각 화면의 공식 링크로 확인하세요. 한국어 상세 설명은 일부 API에만 있습니다.</p>
      </div>
    </aside>
  );
}
