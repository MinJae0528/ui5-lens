<!-- 원문 보존: Claude (claude -p --model sonnet, 모델 claude-haiku-5-5,claude-sonnet-5-5) 의 독립 검토 결과를 고치지 않고 그대로 옮김. 실행 2026-12-08, 읽기 전용, 입력 프롬프트는 docs/cross-check/review/prompt.md. 소요 170초, 비용 환산 $1.0739117 -->

# ERP Lens 독립 리뷰 (읽기 전용)

> 범위: `src/`, `scripts/`, `data/`, `docs/cross-check/`, 캡처 `docs/cross-check/review/screens/*`.
> 한계: 이 세션에서는 셸 실행 권한이 없어 `vite build`, 번들 크기, `public/data` 파일 크기를 **직접 재지 못했습니다**. 크기 관련 수치는 저장소 문서에 적힌 값만 인용합니다.

---

## 1. 구조

**좋은 점**
- 계층이 분명합니다. `src/domain/*`는 순수 로직, `src/controller/*`는 훅·라우팅, `src/shell/*`·`src/detail/*`는 화면, `src/data.ts`는 불러오기를 맡습니다. `App.tsx:69`의 주석("상태와 동작은 컨트롤러 훅이 갖고")대로 지켜지고, `test/*.test.ts`가 주로 domain을 시험합니다.
- 보안 설정을 한 곳에 둡니다. CSP는 `src/security/csp.ts`에만 있고 `vite.config.ts:3-13`이 이를 주입합니다.

**문제**
- `src/shell/Abap.tsx`(376줄) 한 파일에 데이터 훅 3개(`useAbap`, `useTcodes`, `useCompare`, 8-41행, 사실상 같은 코드), 검색 함수, 목록·상세 화면 6종이 섞여 있습니다. 같은 훅 패턴이 `src/shell/Concepts.tsx`의 `useConcepts`에도 다시 나올 가능성이 큽니다. 공용 `useLazyDoc(loader, on)` 하나로 합치는 편이 낫습니다.
- `src/data.ts`에 불러오기 패턴(Promise 캐시 + 실패하면 지우기)이 10번 넘게 복붙되어 있습니다(30-37, 41-51, 53-63, 98-104, 160-186, 188-193, 196-217행). `getGzOptional`(138-145행)도 `getGz`(18-27행)를 거의 그대로 복사한 것입니다.
- `App.tsx:14`가 ABAP 관련 export 12개를 직접 가져옵니다. 그래서 `Shell`이 ABAP 구역의 라우팅 세부(114-117, 228-251행)까지 알아야 합니다. `AbapWorkspace` 같은 컴포넌트 하나로 묶으면 App은 배치만 맡게 됩니다.
- `scripts/`에 일회성 원고가 코드처럼 쌓여 있습니다. `ko-brief-spec.mjs`, `ko-brief-spec-2.mjs` … `-8.mjs` 9개 파일은 실제로 데이터 상수입니다(예: `scripts/ko-brief-spec-6.mjs:2` `export const BRIEF = [...]`).
- `data/` 최상위에 평가 결과 파일 7개(`recommend-*-eval*.json`, `recommend-model-eval-result.json` 등)가 원천 데이터와 섞여 있습니다.

## 2. 유지보수성

- **신뢰 표시 문구가 여러 곳에 하드코딩**되어 있습니다. 교차 검증을 넣으면 모두 고쳐야 합니다.
  - `src/ui.tsx:52-54` (`'한국어 · AI 초안 · 사람이 검토하지 않음'`, `'한국어 · 사람 검토 완료'`)
  - `src/detail/Overview.tsx:112` (`'검토 완료' : '사람이 검토하지 않음(초안)'`)
  - `src/detail/MemberTab.tsx:89` (멤버 한국어 아래에 고정으로 `AI 초안 · 사람이 검토하지 않음`)
  - `src/shell/Abap.tsx:119`, `src/shell/Landing.tsx:47,49,55`
  - 03-detail 캡처를 보면 같은 화면의 배지는 "사람이 검토하지 않음", 04/05 캡처의 ABAP 배지는 "사람 검토 안 함 · 실행 안 해 봄"으로 같은 뜻이 다른 문장입니다.
  - 상태 → (라벨, 클래스, 설명)을 담은 모듈 하나(예: `src/domain/provenance.ts`)로 모아야 합니다.
- **기준 버전 상수가 두 곳**에 있습니다. `scripts/build-data.mjs:14`와 `scripts/ko-stamp.mjs:7`에 각각 `'1.154'`가 있습니다. `scripts/paths.mjs` 같은 공용 위치로 옮기면 됩니다.
- **"첫 문장/평문 추출" 규칙이 4개**입니다. `build-data.mjs:49`(`plainFirstSentence`), `:54`(`plainN`), `:232`(인라인 정규식), `scripts/mt-unit.mjs:8`(`mtUnit`)이 각자 다르게 동작합니다. 교차 검증의 "인용문이 원문에 실제로 있나" 기계 검사(`design.md:108` ②)에서 정규화가 하나 더 생기면 같은 원문에서 결과가 갈릴 수 있습니다.
- `build-data.mjs:238`이 `var memberCount`를 블록 안에서 선언하고 263행에서 씁니다. 호이스팅에 기대는 코드입니다.
- `build-data.mjs:323-324`는 개념 점검을 함수(`runConceptCheck`)로 부르는데, `:329`는 `check-abap.mjs`를 **import의 부수 효과**로 실행하고 실패하면 `process.exit` 합니다. 두 점검의 호출 방식이 다릅니다.
- `styles.css`에 같은 규칙이 겹칩니다.
  - `.rec-list/.rec-btn/.rank/.interp/.pad`: 146-151행과 169-174행
  - `.tbl`: 117행과 318-321행(글자 크기 `.86rem` 대 `.9rem`)
  - `.tabs`: 87행과 184행(`flex-wrap`이 서로 반대)
  - 뒤의 규칙이 앞을 덮어써서, 고칠 때 어느 쪽이 적용되는지 알기 어렵습니다.
- `scripts/e2e.mjs`는 968줄 한 파일입니다. 시나리오별로 나누는 편이 낫습니다.

## 3. 성능

- **첫 화면이 버전별 가용성 표 전체를 기다립니다.** `App.tsx:59`는 `g`(`loadGlobal`)가 올 때까지 스피너만 보입니다. 그런데 `loadGlobal`(`data.ts:33`)은 모든 심볼 × 31개 버전의 `availability.json`을 받습니다. 이 표는 상세의 `VersionGlance`에서만 쓰므로 지연 로딩할 수 있습니다. (파일 크기는 측정하지 못함)
- **index를 두 번 받습니다.** `loadHybrid`(`data.ts:203`)가 `v/<minor>/index.json.gz`를 다시 받아 풀지만, 같은 데이터가 이미 `VersionData.index`(`data.ts:45-46`)에 있습니다. 인자로 넘기면 됩니다.
- **부모 체인을 순서대로 받습니다.** `loadDetail`(`data.ts:83-86`)이 `await`를 반복문 안에서 쓰므로 부모가 다른 라이브러리에 있으면 왕복이 줄줄이 생깁니다(예: `sap.m.Table` → … → `sap.ui.core` 라이브러리). 라이브러리 캐시가 있어 두 번째부터는 빠릅니다. 첫 진입 개선 여지는 중간 정도입니다.
- **코드 분할이 없습니다.** `App.tsx:7-18`이 모든 화면(ABAP, 개념 그래프, Guide, Browse)을 정적으로 가져옵니다. 시연 첫 화면(UI5 이름 찾기)에는 ABAP·개념 코드가 필요 없으므로 `React.lazy` 후보입니다. (번들 크기 측정 못 함)
- **Landing을 두 번 렌더링**합니다. `App.tsx:186`(`only-narrow`)과 `:255`(`only-wide`)가 CSS로 하나만 숨기고 둘 다 그립니다. 그래서 `Landing` 안의 `vd.index.filter`·`new Set`(`Landing.tsx:9-16`, memo 없음)이 렌더마다 2번씩 3,554개 이상을 훑습니다.
- **개발 시작이 느립니다.** `package.json:10`의 `dev`가 매번 `build:data`를 돌립니다. 그런데 `build-data.mjs:22`가 `public/data`를 지우고 31개 버전을 처음부터 다시 만듭니다(`docs/testing.md:55` 기준 약 177MB). `dev`는 기존 데이터가 있으면 건너뛰거나 기준 버전만 만들도록 나누는 것이 좋습니다.

## 4. 접근성

- **다크 모드 대비 미달**: `.b-sel { background: var(--accent); color: #fff }`(`styles.css:65`)입니다. 다크에서 `--accent: #6fb0ff`이므로 흰 글자 대비는 약 **2.3:1**(계산값, WCAG AA 4.5:1 미달)입니다. 03-detail-dark 캡처의 "UI5 1.154.0" 배지와 "선택됨" 배지가 해당합니다. `.rank`(`styles.css:150,173`)도 같습니다. 이미 있는 `--on-accent`(`styles.css:5,11`)를 쓰면 됩니다.
- **배지 글자가 작습니다.** `.badge`가 `.72rem`(15px 기준 약 10.8px, `styles.css:62`)입니다. 교차 검증 배지를 문장마다 붙이면 핵심 신뢰 정보가 가장 작은 글자가 됩니다.
- **탭 구현이 세 가지로 갈립니다.**
  - `ProductTabs.tsx:16-26`과 `Abap.tsx:77-83`은 roving `tabIndex`와 화살표 키를 지원합니다.
  - `ModeTabs.tsx:27`과 상세 탭 `Detail.tsx:129-131`은 `role="tab"`만 있고 `tabIndex`·화살표·`aria-controls`가 없습니다. 또 `Detail.tsx:114`의 `role="tabpanel"`에는 `aria-labelledby`가 없습니다.
  - 03-detail 캡처에서 상세 탭 줄 오른쪽이 "이벤트 Even"에서 잘리는데, 넓은 화면에서는 넘친다는 표시가 없습니다. 좁은 화면에만 마스크가 있습니다(`styles.css:300`).
- **툴팁에만 의존하는 정보가 있습니다.** `ui.tsx:63`(`DepBadge` 설명), `Landing.tsx:47`(`<small title="…"> 한</small>`), `MemberTab.tsx:58`(AI 번역 배지 설명)은 `title`에만 뜻이 있습니다. 키보드·터치·화면 낭독기 사용자에게는 거의 전달되지 않습니다. "한"은 낭독기가 "Input 한"으로 읽어 뜻이 모호합니다.
- **멤버 행 전체가 `<button>`**입니다(`MemberTab.tsx:50-59`). 그 안에 배지를 넣는 것은 괜찮지만, 교차 검증 배지를 "누르면 근거를 보는" 대화형 요소로 만들면 버튼 안에 버튼이 들어가는 구조가 됩니다(7절 참고).
- 좋은 점:
  - `:focus-visible` 전역 윤곽(`styles.css:31`)이 있습니다.
  - 검색창에 combobox와 `aria-activedescendant`(`App.tsx:178`)를 씁니다.
  - 오류·로딩에 `role="alert"`·`role="status"`를 씁니다(`App.tsx:52,59`).
  - 새 탭 안내를 `sr-only`로 제공합니다(`Detail.tsx:85`).
  - `index.html:2`에 `lang="ko"`가 있습니다.

## 5. UI 일관성 (캡처 + 코드)

- **색의 의미가 겹칩니다.** 교차 검증의 3색을 넣기 전에 정리해야 합니다.
  - 초록(`b-ok`/`b-off`/`b-own`)이 지금 "사람 검토 완료"(`ui.tsx:53`), "공식 문서에 명시"(`ui.tsx:67`), "이 클래스에 있음"(`MemberTab.tsx:54`)에 함께 쓰입니다. 목업 A는 같은 `b-ok`를 "교차 검증됨"에 씁니다(`_data.js:19`).
  - 주황(`b-warn`/`b-svc`)이 "공식 원문이 바뀜"(`ui.tsx:54`), "ERP Lens가 씀 (공식 아님)"(`ui.tsx:68`), experimental에 함께 쓰이는데, 목업은 이를 "확인 필요"에도 씁니다. 03-detail 캡처의 "언제 쓰나요" 항목마다 이미 주황 "ERP Lens가 씀" 배지가 있어, 여기에 주황 "확인 필요"를 붙이면 구분이 안 됩니다.
  - 파랑(`b-draft`)은 "AI 초안"과 "AI 번역"이 같은 색이라 문제가 없습니다.
- **같은 화면에서 배지 문구가 다릅니다.** UI5 목록·상세(02/03)는 "한국어 · AI 초안 · 사람이 검토하지 않음", ABAP(04/05)은 "AI 초안 · 사람 검토 안 함 · 실행 안 해 봄"입니다.
- **제품별 강조색**은 UI5 파랑, ABAP 청록입니다(`styles.css:246`). 의도한 것이고 캡처에서도 일관되게 보입니다. 다만 ABAP 화면에서는 머리 줄 오른쪽이 비어 있습니다(05 캡처, `App.tsx:137` 조건). 레이아웃이 흔들리지 않게 자리 표시를 두는 것을 검토할 만합니다.
- **02-candidates**: 결과 227개가 왼쪽에 있는데 오른쪽은 계속 Landing(01과 같은 화면)입니다. 넓은 화면에서 가장 큰 칸이 검색 결과와 관계없는 내용을 보여 줍니다. 첫 결과를 미리 보여 주거나 "왼쪽에서 고르세요" 안내 상태가 필요합니다(`App.tsx:255`).
- **03-detail**: `VersionGlance`의 점 31개(`Life.tsx:86-89`)가 정보 밀도가 높아 보이지만 레이블이 `aria-label`에만 있습니다. 시연 때는 "자세히" 링크로 충분합니다.
- **모양 규칙**(`styles.css:240-245` "필터 = 분할 버튼, 상태 = 각진 표, 제안 = 알약")은 캡처에서 잘 지켜집니다. 예외가 하나 있습니다. 01 캡처의 "자주 쓰는 API" 알약 안 "한" 표시는 상태 정보인데 알약 안의 글자로 들어가 규칙에서 벗어납니다.

## 6. 데이터 파이프라인

- **원칙은 좋습니다.**
  - 사실은 공식 api.json에서만 가져오고(`build-data.mjs:3`), 한국어 층은 별도 파일입니다.
  - 한국어 멤버 키가 공식에 없으면 빌드가 실패합니다(`:271-274`).
  - `related`·`aliases`·`intents`·`recipes`가 존재하는지 검증합니다(`:275, :315, :345-357, :373`).
  - ABAP 링크는 허용 목록에 있는지 검사합니다(`check-abap.mjs:31`).
  - 수업 서버 정보가 섞이지 않게 막습니다(`check-abap.mjs:10,16`).
- **해시 단위가 너무 큽니다.** `officialHash = sha({...out})`(`build-data.mjs:149`)는 API 문서 **전체**(모든 멤버 설명 포함)의 해시입니다. 그래서 공식 문서에서 메서드 하나의 오타만 고쳐도 그 API의 한국어 문장 전체가 `stale`이 됩니다(`domain/ko.ts:6`). 교차 검증 설계 4-3도 이 해시를 그대로 쓰므로(`design.md:177`) 729문장의 재검증 범위가 커집니다. 필드별 원문 해시(예: `members.event:press` → 그 멤버의 description·deprecated·type만 해시)를 함께 내보내기를 권합니다. 또 `cleanHtml`이 그 버전에 있는 심볼(`known`)에 따라 `<a>`/`<code>`를 고르므로(`:33`), 링크 대상 심볼의 유무만으로 해시가 바뀔 수 있습니다. **(추정)**
- **`ko:stamp`가 검증 없이 해시를 갱신합니다.** `scripts/ko-stamp.mjs:15`는 내용 확인 없이 `basedOn.officialHash`를 현재 값으로 덮어씁니다. 교차 검증 뒤에는 stamp하면 리뷰 파일의 `officialHash`와 어긋나 자동으로 `draft`가 되어야 합니다(설계 4-3). 이를 시험으로 고정해 두어야 합니다.
- **사이드카 파일이 이미 하나 있습니다.** 예제 검증은 `data/verification.json`을 `build-data.mjs:165,277`에서 합칩니다. 교차 검증 리뷰(`data/review/...`, `design.md:148`)도 같은 방식으로 **빌드 때 합쳐 `public/data/ko/*.json`에 상태만** 내보내면, 화면은 추가 요청 없이 상태를 받습니다. 검토자 원문·`fix` 제안은 내보내지 말아야 합니다.
- **CI가 데이터를 검증하지 않습니다.** `ci.yml:25`는 `npx vite build`만 돌리고 `build:data`(모든 데이터 검증이 여기 있음)와 `check-abap`, `check-ui5-concepts`, E2E는 돌리지 않습니다. `docs/testing.md:55`도 이를 인정합니다. `data/review/*.json`이 추가되면 스키마·`textHash`·`evidenceFound` 검사가 CI에서 빠집니다. 공식 캐시 없이 돌 수 있는 검사(리뷰 파일 스키마, `data/ko`와 리뷰의 `textHash` 일치)는 별도 스크립트로 떼어 CI에 넣을 수 있습니다.
- **증분 빌드 분기가 복잡합니다.** `build-data.mjs:284-305`의 `only.length` 분기는 기존 `availability.json`·샤드를 읽어 섞습니다. 버전을 일부만 빌드했다가 전체 빌드를 하지 않으면 어긋날 수 있는 구조인데, 시험이 없습니다.

## 7. 교차 검증 결과를 화면에 보여 주는 방법

설계(A안: 문장별 3단 배지, `design.md:231`)에 동의합니다. 구현 전에 다음을 권합니다.

1. **상태 규칙의 모호함을 먼저 정리합니다.** `design.md:109`는 "판정이 엇갈림 → 확인 필요"인데 `:110`은 "`correct`가 1개뿐 → AI 초안"입니다. 목업 데이터의 `width`(`_data.js:12`, `['y','q']`)는 엇갈렸지만 `draft`입니다. 우선순위를 표로 못 박아야 합니다. 예: `wrong` 있음 → 확인 필요 / `correct`이지만 인용 대조 실패 → 확인 필요 / `correct`≥2 ∧ 작성자가 아닌 모델 ≥1 ∧ 인용 확인 → 교차 검증됨 / 나머지 → AI 초안. 목업 범례 "확인 필요 = AI끼리 의견이 다름"(`a-three-state.html:11`)도 인용 대조 실패까지 포함하도록 고쳐야 합니다.
2. **색을 다시 배정합니다**(5절의 충돌 때문).
   - 교차 검증됨 = 초록 + ✓ 기호
   - 확인 필요 = 주황 + ! 기호
   - AI 초안 = 기존 파랑, 기호 없음
   - 이와 겹치는 `Origin`의 "ERP Lens가 씀"(`ui.tsx:68`)은 회색 테두리 배지로 바꿉니다.
   - 색만으로 구분하지 않도록 기호와 글자를 함께 씁니다.
   - UI5 자체의 상태 체계(`sap.ui.core.ValueState`의 Success/Warning/Information, https://ui5.sap.com/#/api/sap.ui.core.ValueState)와 짝지으면 UI5 학습자에게 익숙합니다. 이 대응이 SAP 공식 권장이라는 근거는 **(공식 근거 미확인)**입니다.
3. **`reviewed`("사람 검토 완료") 상태를 교차 검증과 섞지 않습니다.** `KoStatus`(`types.ts:1`)에 `cross-checked`를 더하지 말고, 한국어 파일 단위 상태(`none/draft/stale`)와 **문장 단위 검증 상태**를 별도 필드로 둡니다. 설계도 "사람 검토"라는 말을 쓰지 않는다고 했으므로(`design.md:11`), `ui.tsx:53`의 문구와 `b-ok`가 교차 검증 배지와 같은 화면에 나오지 않게 해야 합니다.
4. **어디에 붙일지 정합니다.**
   - 개요: `Overview.tsx:19`(summary) 바로 뒤, `:34`(whenToUse 각 항목)
   - 멤버: `MemberTab.tsx:58`(`m-sum` 안 한국어 문장 끝), `MemberDescription`의 `MemberTab.tsx:89` 고정 문구를 상태 문구로 바꿈
   - 목록 카드: `Card.tsx:23-25`가 `kz`/`ku`를 보여 주므로, `build-data.mjs:209`의 index에도 두 문장의 상태를 넣어야 목록("AI 초안")과 상세("교차 검증됨")가 어긋나지 않습니다.
   - 파일 단위 안내는 `ProvenanceNote`(`Overview.tsx:106-115`)에 "AI 모델 N개가 공식 문서와 대조 · 사람 검토 아님 · 이 API 문장 M개 중 K개 교차 검증됨"으로 한 줄 넣습니다. B안의 요약도 함께 얻는 셈입니다.
5. **접근성**
   - 목업의 설명이 `title`에만 있습니다(`a-three-state.html:14`). 배지에 짧은 글자(`교차 검증됨`)를 보이게 두고, 뜻은 각 섹션 끝의 보이는 범례 한 줄이나 `aria-describedby="xc-legend"`로 연결합니다.
   - 멤버 행이 `<button>`이므로 배지는 **비대화형 텍스트**로 둡니다. 근거(인용문·검토자별 판정)는 펼친 본문 `MemberDescription` 안의 `<details>`로 보여 줍니다. C안의 칩은 여기에서만 씁니다.
6. **승인 전 `fix` 제안은 사용자에게 보이지 않게 합니다.** 목업이 "제안 문장"을 본문에 노출합니다(`_data.js:15`, `a-three-state.html:17`). 공식 근거로 확인되지 않은 대체 문장이 정답처럼 읽힐 수 있으므로, 공개 앱 데이터에는 싣지 말고 관리자용 보고서(`docs/` 또는 `.cache/`)에만 둡니다.
7. **무효화를 화면에 보여 줍니다.** `textHash`나 `officialHash`가 다르면 배지가 "AI 초안"으로 바뀝니다. 이때 "원문이 바뀌어 다시 검증 전"이라고 구분해 보여 주면, 시연 Q&A(`design.md:239`)의 "자동으로 다시 AI 초안으로 돌아간다"를 화면에서 바로 증명할 수 있습니다.

## 8. 우선순위 상위 10개 개선안

| 번호 | 제안 | 근거(파일:줄 또는 캡처 이름) | 영향(기말 시연 경로) | 예상 작업량 |
|---|---|---|---|---|
| 1 | 배지 색·의미 재배정: 교차 검증됨(초록+✓)/확인 필요(주황+!)/AI 초안(파랑), "ERP Lens가 씀"은 회색으로, "사람 검토 완료" 문구·초록은 교차 검증과 분리 | `src/ui.tsx:52-54,66-68`, `styles.css:63-67`, `docs/cross-check/mockups/_data.js:19-21`, 03-detail | 있음 | S |
| 2 | 신뢰 표시 문구를 한 모듈로 모으고 UI5·ABAP 문구 통일 | `src/ui.tsx:52`, `src/detail/Overview.tsx:112`, `src/detail/MemberTab.tsx:89`, `src/shell/Abap.tsx:119`, `src/shell/Landing.tsx:47-55`, 03-detail 대 04-abap-syntax | 있음 | S |
| 3 | 리뷰 사이드카를 `build-data`에서 합쳐 문장별 `status`만 `public/data/ko/*.json`과 index(`kz`/`ku`)에 내보냄(`fix`·원시 출력 제외) | `scripts/build-data.mjs:165,209,277-278`, `src/shell/Card.tsx:20-25`, `docs/cross-check/design.md:148-171` | 있음 | M |
| 4 | 상태 우선순위 규칙을 표로 확정하고 목업 범례 수정(엇갈림 대 `correct` 1개, 인용 대조 실패 포함) | `docs/cross-check/design.md:108-110`, `mockups/_data.js:12`, `mockups/a-three-state.html:11` | 없음(설계) | S |
| 5 | 다크 모드 대비 수정: `.b-sel`·`.rank`의 `#fff`를 `var(--on-accent)`로 | `src/styles.css:65,150,173`, 03-detail-dark, 02-candidates-dark | 있음 | S |
| 6 | 상세·모드 탭을 ProductTabs와 같은 탭 패턴으로(roving tabIndex, 화살표, `aria-controls`/`aria-labelledby`)하고 넓은 화면에도 넘침 표시 | `src/detail/Detail.tsx:101-131`, `src/shell/ModeTabs.tsx:27`, `src/shell/ProductTabs.tsx:16-34`, 03-detail("이벤트 Even" 잘림) | 있음 | S |
| 7 | 배지 설명을 `title` 대신 보이는 범례/`aria-describedby`로, 근거는 멤버 펼침 안 `<details>`에(버튼 안 대화형 요소 금지) | `docs/cross-check/mockups/a-three-state.html:14`, `src/detail/MemberTab.tsx:50-58`, `src/shell/Landing.tsx:47` | 있음 | M |
| 8 | 필드 단위 공식 해시 추가와 평문 정규화 함수 단일화(인용 대조·mt·index가 같은 규칙 사용), 단위 테스트 추가 | `scripts/build-data.mjs:49-54,149,232`, `scripts/mt-unit.mjs:8-21`, `src/domain/ko.ts:6` | 없음 | M |
| 9 | 첫 화면 로딩 줄이기: `availability.json`을 블로킹에서 분리, `loadHybrid`의 index 중복 로드 제거, ABAP·개념 화면 `React.lazy` | `src/data.ts:33,203`, `src/App.tsx:7-18,59` | 있음(첫 진입 대기) | M |
| 10 | CI에 캐시 없이 도는 데이터 검사(리뷰 스키마·`textHash` 일치·ABAP 점검) 추가, `ko-brief-spec-*.mjs` 9개와 `BASE_MINOR` 상수 정리 | `.github/workflows/ci.yml:25`, `package.json:10-11`, `docs/testing.md:55`, `scripts/ko-stamp.mjs:7`, `scripts/build-data.mjs:14,329`, `scripts/ko-brief-spec*.mjs` | 없음 | M |
