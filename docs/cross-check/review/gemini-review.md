<!-- 원문 보존: Gemini (agy --model gemini-4-hydrogen-high) 의 독립 검토 결과를 고치지 않고 그대로 옮김. 실행 2026-12-08, 읽기 전용, 입력 프롬프트는 docs/cross-check/review/prompt.md. 소요 484초, 토큰 {"input_tokens":218000,"output_tokens":33885,"thinking_tokens":19978,"cache_read_tokens":3289815,"total_tokens":251885} -->

# ERP Lens 코드·UI·파이프라인 종합 리뷰

- 리뷰 기준: 저장소 정적 분석 및 실행 캡처(`docs/cross-check/review/screens/*.png`, `docs/cross-check/mockups/a-three-state.png`) 기준, 읽기 전용 검토.

---

## 1. 구조 (모듈 경계·파일 구성)

### 장점
- **순수 도메인 계층 분리**: `src/domain/*.ts`가 React/DOM/네트워크에 의존하지 않는 순수 TypeScript로 분리되어 있고, Node 내장 테스트 러너(`node --test "test/*.test.ts"`, `package.json:20`)로 직접 실행된다.
- **보안 단일 출처**: CSP 문자열과 Sanitizer가 `src/security/csp.ts`·`src/security/sanitize.ts`로 격리되어 있고, `vite.config.ts:3-13`, `public/_headers`, `vercel.json`, `public/example-runner.html` 간 일치를 `test/csp.test.ts`가 검증한다.

### 개선이 필요한 경계
- **최상위 조립 과밀 및 불균형한 컴포넌트 배치**:
  - `src/App.tsx:70-261`의 `Shell`이 UI5 5개 모드, ABAP 3개 구역, 범위 패널(`Scope`), 상세(`Detail`), 단축 안내(`Landing`) 상태와 라우팅을 한 파일에서 모두 조합한다.
  - `src/Ask.tsx`만 `shell/`이나 `detail/`이 아닌 `src/` 루트에 남아 있다.
  - `src/shell/Abap.tsx`(376줄)에 데이터 로딩 훅 3개(`useAbap`, `useTcodes`, `useCompare`, `L8-41`), 검색/집계 순수 함수 4개(`L43-67`), UI 컴포넌트 7개(`AbapZones`, `AbapGroups`, `AbapList`, `AbapDetail`, `TcodeList`, `TcodeDetail`, `CompareList`, `CompareDetail`)가 혼재해 있다. 순수 함수(`matchAbap`, `abapNameHits`, `abapGroupCounts`, `tcodeGroupCounts`)는 `src/domain/`으로 내려야 단위 테스트와 경계가 맞는다.
- **평면 URL 상태의 의미 충돌**: `src/controller/routeState.ts:26-46`의 `Route`가 UI5·ABAP 필드를 한 객체에 두고, `ab`·`ag`를 ABAP 3개 구역(`syntax`, `tcode`, `compare`)이 공유한다(`L42`). `serialize`(`L95-114`)가 모드별 유효 필드만 직렬화해 방어하고 있으나, 상태 전이 규칙(`switchProduct`, `switchAbapZone`)이 `src/App.tsx:112, 162, 248-251`과 `useSearchController.ts:85-87`에 흩어져 있다.
- **원고/데이터와 실행 스크립트의 혼재**: `scripts/ko-brief-spec.mjs`~`scripts/ko-brief-spec-8.mjs` 9개 파일은 실행 스크립트가 아니라 한국어 설명 원고 데이터인데 `scripts/`에 들어 있다(`scripts/make-ko-brief.mjs:9`가 glob으로 병합). `data/`(예: `data/ko-brief/`)로 옮기는 편이 경계가 명확하다.

---

## 2. 유지보수성

- **데이터 페치 훅 중복**: `useAbap`·`useTcodes`·`useCompare`(`src/shell/Abap.tsx:8-41`), `useConcepts`(`src/shell/Concepts.tsx:7-16`), `useTopics`(`src/shell/Guide.tsx:7-19`)가 거의 같은 `{ doc, error, done }` 상태 머신을 반복한다. 특히 `Abap.tsx`의 훅 3개에는 `Concepts.tsx:15`에 있는 `retry` 콜백조차 없어 ABAP 자료 로딩 실패 시 UI 내 재시도가 불가능하다.
- **Gzip 페치 함수 중복**: `src/data.ts:18-27`의 `getGz`와 `L138-145`의 `getGzOptional`이 `DecompressionStream('gzip')` 판별·복호화 코드를 그대로 중복한다. `allow404` 옵션 하나로 통합할 수 있다.
- **CSS 규칙 중복과 후속 덮어쓰기**: `src/styles.css`는 368줄 단일 파일이며, 아래처럼 동일 선택자의 중복·덮어쓰기가 많아 수정 시 사이드이펙트 추적이 어렵다.
  - `.rec-list`, `.card.rec`, `.rec-btn`, `.rank`, `.interp`, `.pad`가 `src/styles.css:146-151`과 `L169-174`에 완전히 중복 정의되어 있다.
  - `.tabs`가 `L87`(`flex-wrap: wrap`)에서 `L184`(`flex-wrap: nowrap; overflow-x: auto`)로 덮어써지고, `.pills`/`.pill`이 `L203-206`에서 `L277-283`으로, `.tbl`이 `L117`에서 `L318`로 재정의된다.
- **기준 버전(`1.154`) 다중 하드코딩**: `BASE_MINOR = '1.154'`가 `scripts/build-data.mjs:14`, `scripts/ko-stamp.mjs:7`, `scripts/translate-descriptions.mjs:14`, `scripts/make-ko-brief.mjs:11`, `src/domain/example.ts:6`(`'1.154.0'`)에 각각 박혀 있어, 기준 버전 갱신 시 누락 위험이 크다.
- **문구·상태 모델 불일치**: `src/types.ts:1`의 `KoStatus`가 `'none' | 'draft' | 'reviewed' | 'stale'`만 지원하고, `src/ui.tsx:53`, `src/detail/Overview.tsx:112`, `src/shell/Landing.tsx:60`, `src/shell/Scope.tsx:19`가 `"사람 검토 완료"` / `"검토 완료"` 문구를 전제로 작성되어 있어 향후 교차 검증 도입 시 일괄 정리가 필요하다.
- **CI 커버리지 공백**: `.github/workflows/ci.yml:20-34`는 `typecheck`, `test`, `vite build`, `test-sanitize.mjs`, `npm audit`만 실행하며, `scripts/check-abap.mjs`와 `scripts/check-ui5-concepts.mjs`(링크·금칙어·순환 검증)는 `build:data`에 묶여 있어 CI에서 검증되지 않는다.

---

## 3. 성능 (번들·데이터 로딩·렌더링)

- **초기 진입 블로킹(ABAP 직접 진입 포함)**: `src/App.tsx:33-61`이 `loadGlobal()`(`versions.json`, `availability.json`, `aliases.json`)과 `loadVersion(minor)`(`meta.json`, `index.json.gz`)가 모두 끝날 때까지 `Shell` 렌더링 자체를 차단한다. `#?m=abap`으로 바로 들어와도 UI5 인덱스(`index.json.gz` 236.0 KB)와 전 버전 가용성 맵(`availability.json` 358.4 KB)을 내려받기 전까지 스피너만 보인다.
- **`availability.json` 미압축 배포**: `src/data.ts:33`은 `getGz<Availability>('${BASE}/availability.json')`로 읽도록 작성되어 있으나, `scripts/build-data.mjs:291`은 gzip 없이 평문 JSON(`public/data/availability.json`, **358.4 KB**)으로 기록한다. gzip으로 바꾸면 전송량을 크게 줄일 수 있다.
- **`index.json.gz` 이중 페치**: `src/data.ts:203`의 `loadHybrid(minor)`가 `loadVersion(minor)`에서 이미 받아 캐시한 `v/${minor}/index.json.gz`(236.0 KB)를 다시 `fetch`한다. `loadVersion(minor)`의 결과를 재사용해야 한다.
- **`buildMemberRecIndex` 불필요한 전체 재계산**: `src/controller/useSearchController.ts:65`에서 `featureOn`은 `mode === 'feature' && !pending && !!q.trim()`이고, `src/controller/useMemberRec.ts:17`은 `useMemo(() => (rows && enabled ? buildMemberRecIndex(rows) : null), [rows, enabled])`로 `enabled`(`featureOn`)에 의존한다. 사용자가 타이핑해 `pending`이 토글되거나 검색창을 비울 때마다 `enabled`가 `false ↔ true`로 바뀌어 **수만 건의 `MemberRow` 역색인(`buildMemberRecIndex`, `src/domain/memberRecommend.ts:16-29`)을 매번 새로 구축**한다. `rows`만으로 메모이제이션해야 한다.
- **멤버 검색 결과 DOM 상한 부재**: `src/controller/useSearchController.ts:58-59`에서 `shownClasses`는 `MAX_RENDER = 200`으로 제한하지만, `shownGroups`는 `moreMembers`일 때 `groups` 전체(`searchMembers` 기본 `limit: 1000`, `L52`)를 한 번에 렌더링한다(`src/shell/NameResults.tsx:95`).
- **코드 분할 부재 및 데이터 총량**: `src/App.tsx:2-18`이 `Detail`, `Abap`, `Concepts`, `Guide`, `Browse`, `Ask`, `Scope`를 정적 `import`한다(`React.lazy` 없음). 또한 `public/data/` 전체 크기가 **172.2 MB**(31개 UI5 버전)에 달하므로, 정적 호스팅 배포 시 버전별 온디맨드/CDN 분리 정책이 중요하다.
- **상속 체인 직렬 로딩**: `src/data.ts:82-86`의 `loadDetail`이 `while (cur)` 루프에서 부모 라이브러리를 한 단계씩 `await loadApi`로 순차 페치한다(서로 다른 라이브러리 상속 시 워터폴 발생).

---

## 4. 접근성 (키보드·대비·ARIA·스크린 리더)

### 색상 대비 (WCAG 2.1 AA 4.5:1 기준 실측)
- **다크 모드 선택 배지/순위 원형 대비 미달 (`03-detail-dark.png`)**: `src/styles.css:65`의 `.b-sel`과 `L150, 173`의 `.rank`가 `background: var(--accent); color: #fff;`를 사용한다. 다크 모드에서 `--accent`는 `#6fb0ff`(`L14`)이므로 `#fff` 글자와 대비가 **2.25:1**에 불과해 `선택됨`, `UI5 1.154.0` 배지(`Detail.tsx:74`, `Card.tsx:16`)가 매우 흐리게 보인다. `ThemeToggle` 버튼(`.tt-btn[aria-pressed="true"]`, `L20`)처럼 `color: var(--on-accent)`(`#0a1220`)로 맞춰야 한다.
- **다크 모드 가용성 "없음" 경고색 대비 미달**: `src/styles.css:145`의 `.life-no`가 라이트 기준 `#c0392b`로 하드코딩되어 있어 다크 모드 `--panel`(`#1a202b`) 위에서 대비가 **3.00:1**이다. `var(--dep)`(`#ff9aa2`)를 써야 한다.
- **라이트 모드 상단 크롬 보조 텍스트 경계 미달**: `src/styles.css:247`의 `.top` 배경(`--chrome: #e4e8ee`) 위 `--muted`(`#5f6b7e`) 텍스트(`.brand .tag`, `.ver-pick`, `.scope-chip`, 비활성 `.ptab`) 대비가 **4.39:1**로 4.5:1에 소폭 미달한다(`01-home.png`).

### ARIA 및 키보드 내비게이션
- **검색 콤보박스와 2개 `listbox` 연결 깨짐 (`02-candidates.png`)**: `src/App.tsx:178`의 `#q` 입력창은 `aria-controls="cands"`와 `aria-activedescendant="cand-${c.active}"`를 가리키지만, `src/shell/NameResults.tsx:79, 89`는 클래스 목록(`<ul id="cands" role="listbox">`)과 멤버 목록(`<ul role="listbox" className="member-results">`)을 **별도 `listbox` 2개**로 분리한다.
  - `active`가 멤버 영역으로 내려가면 `aria-activedescendant`가 `#cands` 밖의 노드를 가리키고, 필터(`kf`)가 `'m'`/`'p'`/`'e'`/`'a'`이면 `#cands` 자체가 DOM에서 사라져 `aria-controls="cands"`가 깨진다.
  - 게다가 `MemberCard`(`NameResults.tsx:25, 43-44`)는 `role="option"` 내부에 `<button className="chip">`과 접기/펼치기 `<button className="link">`을 중첩해 WAI-ARIA `option` 역할(대화형 자식 금지)에 위배된다.
- **탭 키보드/ARIA 미완성 (`Detail.tsx`, `MemberPage.tsx`, `ModeTabs.tsx`)**: `ProductTabs.tsx:16-38`과 `Abap.tsx:77-90`은 로빙 `tabIndex`와 좌우 화살표 이동을 구현했으나, `ModeTabs.tsx:25-30`, `Detail.tsx:101-114`, `MemberPage.tsx:90-94`는 `role="tablist"`/`role="tab"`만 있고 화살표 키 이동·로빙 `tabIndex`·`aria-controls`·`tabpanel`의 `aria-labelledby`가 빠져 있다.
- **`App.tsx`의 중복 `tabpanel` 연결**: `src/App.tsx:157`의 `#ctx`가 `role="tabpanel" aria-labelledby="ptab-${product}"`인데, `L170`의 `.list-pane`도 `role="tabpanel" aria-labelledby={mode === 'abap' ? 'ptab-abap' : 'mode-${mode}'}`를 중복 선언하고, `.detail-pane`(`L237`)은 탭 패널 밖에 있어 스크린 리더 구조가 어긋난다.
- **검색 단축키 `/` 오작동 및 `ArrowDown` 경계 버그**: `src/controller/useSearchController.ts:78-80`은 `browse`/`guide`/`concept`/`abap` 모드에서 `#q`가 마운트되지 않았을 때도 `/` 키에 `preventDefault()`를 건다. 또한 `L93`에서 `items.length === 0`일 때 `ArrowDown`을 누르면 `active`가 `-1`이 되며, `L95`의 `feature` 모드 `Enter`는 상단 `hybrid` 결과(`Ask.tsx:102`)를 무시하고 `recTop`만 연다.
- **`title` 툴팁 의존**: `ui.tsx:49, 63`, `NameResults.tsx:38`, `Landing.tsx:47` 등이 부가 설명을 `title` 속성에만 두어 키보드·터치 환경에서 읽을 수 없다.

---

## 5. UI 일관성 (캡처 + 코드 대조)

- **데스크톱 상세 탭 잘림과 스크롤 단서 부재 (`03-detail.png`)**: `src/styles.css:184`에서 `.tabs`가 `flex-wrap: nowrap; overflow-x: auto;`로 되어 있는데, `03-detail.png` 오른쪽 끝에서 `이벤트 Even...`이 잘리고 `메서드`·`상속`·`쓰기 전 확인`·`예제`·`버전·deprecated`가 보이지 않는다. `L300`의 `.ctx .mode-nav`에 둔 오른쪽 페이드 마스크(`mask-image`)가 `@media (max-width: 900px)` 안쪽에만 있어 데스크톱 `.tabs`에는 스크롤 가능 단서가 전혀 없다.
- **"자주 쓰는 API"의 어색한 `한` 접미사 (`01-home.png`, `01-home-dark.png`)**: `src/shell/Landing.tsx:47`이 `{a.split('.').pop()}{koSet.has(a) && <small ...> 한</small>}`으로 렌더링해 `Input 한`, `Button 한`처럼 단어 잘림이나 오타처럼 보인다. 배지(`.badge`) 스타일로 시각적으로 분리해야 한다.
- **선택 전 첫 후보의 과한 강조와 좌우 패널 상태 불일치 (`02-candidates.png`)**: `Table` 검색 직후 왼쪽 1번 카드 `sap.m.Table`에 `active` 파란 테두리·후광(`styles.css:54`)이 켜져 이미 선택된 것처럼 보이지만, 오른쪽 패널은 여전히 초기 `Landing` 화면(`이름을 알면 바로 찾기`)이 떠 있다.
- **다중 줄 필터 알약(분할 버튼) 모서리 깨짐 (`02-candidates.png`)**: `src/styles.css:278-279`가 `.pill:first-child`와 `.pill:last-of-type`에만 둥근 모서리를 주고 `margin: 0 0 -1px -1px`로 붙였으나, 결과 종류 알약이 2줄로 줄바꿈되면서 1줄 오른쪽 끝(`속성 31`)과 2줄 왼쪽 끝(`이벤트 5`)이 직각으로 잘린다.
- **ABAP 모드에서 "AI 초안" 배지의 색상 의미 충돌 (`04-abap-syntax.png`, `05-abap-tcode.png`)**: `src/styles.css:246`이 `.app[data-product="abap"]`일 때 `--accent`를 `--abap`(청록/초록 계열)으로 덮어쓰기 때문에, `Abap.tsx:165, 252, 357`의 `"AI 초안 · 사람 검토 안 함 · 실행 안 해 봄"` 배지(`.b-draft`)가 완료/검증됨(`.b-ok`)과 비슷한 청록·초록색으로 보인다. 반면 `Concepts.tsx:32`의 AI 초안 안내는 `.notice.warn`(주황)을 써서 제품 간에도 어조가 다르다.
- **검색창·목록 카드·코드 블록 스타일 불일치 (`01-home-dark.png` vs `04-abap-syntax-dark.png`)**:
  - UI5 검색창(`#q`, `styles.css:47`)은 `2px` 테두리와 `--bg` 배경을 쓰는 반면, ABAP 3개 검색창(`Abap.tsx:121, 208, 319`)은 `.inline-search`(`1px` 테두리, `--panel` 배경)를 써서 `04-abap-syntax-dark.png`에서 검색창이 패널 배경에 묻힌다.
  - `AbapList`/`TcodeList`/`CompareList`(`Abap.tsx:131-136, 219-224, 326-331`)는 멤버 아코디언용 `.members`/`.member-head` 그리드와 `.open`(테두리만 강조)을 재활용해, `Card.tsx`(`.selected` 면 색 강조)나 `Browse.tsx`(`.class-row.sel`)와 선택 피드백이 다르다.
  - `04-abap-syntax.png`·`05-abap-tcode.png`의 코드 블록(`.code`, `styles.css:118`)은 라이트 모드에서도 어두운 `#0f1722` 배경을 쓰지만 인라인 `.rich code`(`L97`)는 밝은 `--bg`를 쓴다.

---

## 6. 데이터 파이프라인 (`scripts/*`, 캐시, 검증)

- **원본 API 캐시 무효화 부재 (`scripts/fetch-api.mjs`)**: `L37`에서 `${lib}.api.json.gz` 파일이 존재하면 무조건 건너뛴다(`if (await exists(f)) { done++; return; }`). 공식 사이트에서 동일 마이너의 패치 버전(`sap-ui-version.json`의 `version`)이 올라가거나 `api.json`이 수정돼도 로컬 캐시를 수동 삭제하기 전까지 갱신되지 않는다. 또한 `L29, 41`에서 `await get(...)`이 404로 `null`을 반환할 때 방어 없이 `JSON.parse(null)`로 진입해 `verJson.libraries`에서 예외가 발생한다.
- **부분 빌드(`only`) 시 정합성 깨짐 (`scripts/build-data.mjs`)**:
  - `node scripts/build-data.mjs 1.154`처럼 특정 버전만 빌드하면 `avail`(`L171, 192`)에는 해당 버전 심볼만 담긴다. 그런데 `L275`는 `symbolsOut`(기존 `availability.json` 병합본)이 아니라 `avail`로 `ko.overview.related`를 검사하고, `L278`은 `koHashes`에 빌드한 버전의 해시만 담아 `public/data/ko/*.json`을 덮어쓴다.
  - `L180-181`에서 라이브러리를 `readdirSync` 순서로 순회하며 `if (!symbols.has(s.name))`로 선착순 등록하므로, 만약 두 라이브러리에 동일 심볼이 있으면 OS 파일 시스템 순서에 따라 결과가 달라질 수 있다.
- **HTML 정화 방식 이원화와 해시 민감도**: `scripts/build-data.mjs:28-48`의 정규식 `cleanHtml` 출력으로 `officialHash`(`L149`)를 계산한다. `cleanHtml` 규칙을 조금만 고쳐도 96개 `data/ko/*.json`의 `basedOn.officialHash`가 전부 어긋나 `stale` 판정이 발생한다.
- **자동 번역 단위 일치 및 잔존 리스크**: `scripts/mt-unit.mjs`를 `translate-descriptions.mjs:10`과 `build-data.mjs:8`이 공유해 해시 불일치를 막은 점은 우수하다. 다만 `build-data.mjs:108`과 `translate-descriptions.mjs:38`은 `ko.jsonl`에서 깨진 줄을 조용히 무시(`catch {}`)하며, 영문 설명이 300자를 넘으면 `mtUnit`(`mt-unit.mjs:19`)이 `…`로 자르기 때문에 추후 자동 번역 교차 검증 시 원문 전체가 아닌 잘린 첫 문장만 대조하지 않도록 주의해야 한다.
- **검증 스크립트 품질 및 UI5 권장 API 구버전 사용**:
  - `scripts/check-abap.mjs`, `scripts/check-ui5-concepts.mjs`, `scripts/verify-examples.mjs`가 구조·금칙어·실제 렌더링을 꼼꼼히 검사한다.
  - 다만 `public/example-runner.html:36`은 `sap.ui.getCore().attachInit(...)`으로 UI5 `1.154.0` 예제를 부팅한다. 공식 UI5 1.154 API 문서(`https://ui5.sap.com/1.154.0/#/api/sap.ui.core.Core`, `methods/attachInit`)에 따르면 `attachInit`은 **1.118부터 deprecated**이며 `Core.ready` 사용을 권장한다.

---

## 7. 교차 검증 결과를 화면에 보여 주는 방법

`docs/cross-check/design.md`와 `docs/cross-check/mockups/a-three-state.html`의 3단 배지(`교차 검증됨` / `확인 필요` / `AI 초안`)를 실제 앱(`src/ui.tsx`, `src/shell/Card.tsx`, `src/detail/Detail.tsx`, `src/detail/Overview.tsx`, `src/detail/MemberTab.tsx`, `src/detail/MemberPage.tsx`)에 통합할 때 해결해야 할 설계·UI 쟁점은 다음과 같다.

1. **문장 단위 판정 vs API 단위 `KoBadge` 불일치 해소**
   - 현재 `Card.tsx:20`과 `Detail.tsx:76`의 `KoBadge`는 API 파일 1개당 하나의 `KoStatus`(`none | draft | reviewed | stale`, `src/domain/ko.ts:4-8`)만 표시한다. 반면 교차 검증(`design.md:29-43, 158-167`)은 문장 단위(`overview.summary`, `whenToUse[i]`, `members.<kind:name>.text`)다.
   - **제안**: 문장별 배지는 `Overview.tsx`와 `MemberTab.tsx`/`MemberPage.tsx`에 붙이고, 상단 `Detail.tsx:76`과 검색 카드 `Card.tsx:20`의 API 수준 배지는 문장 상태의 집계(예: `확인 필요`가 1개라도 있으면 `확인 필요 N건`, 모두 통과면 `교차 검증됨`, 혼합이면 `교차 검증 M/N`)로 계산해 문장 배지와 상단 배지가 모순되지 않게 맞춘다.
2. **기존 `reviewed`("사람 검토 완료") 및 `Origin` 배지와의 충돌 제거**
   - `design.md:11, 233`의 원칙대로 `src/ui.tsx:53`, `Overview.tsx:112`, `Landing.tsx:60`, `Scope.tsx:19`의 `"사람 검토 완료"` / `"검토 완료"` 문구를 제거해야 한다.
   - `03-detail.png`의 `whenToUse` 항목에는 이미 `Origin` 배지(`ERP Lens가 씀 (공식 아님)`, `ui.tsx:68`)가 붙어 있다. 여기에 3단 배지를 그대로 얹으면 한 문장에 배지가 2개씩 붙어 산만하므로, `Origin`과 교차 검증 상태를 하나의 그룹 또는 일관된 위치(문장 끝 또는 왼쪽 메타 줄)로 정렬할 필요가 있다.
3. **목록 행(`MemberTab.tsx`)의 배지 과밀 및 `fix` 제안 노출 방식**
   - `MemberTab.tsx:53-58`의 `.member-head`에는 이미 `이 클래스에 있음`/`상속`, `deprecated`, `since`, `AI 번역`/`영문` 배지가 들어가며 모바일(`styles.css:131`)에서는 한 줄씩 쌓인다. 목업 `a-three-state.html:17`처럼 `fix` 제안 문장을 목록 행에 바로 펼치면 행 높이가 급격히 커진다.
   - **제안**: 접힌 목록 행(`.member-head`)에는 3단 배지 1개만 추가하고, `확인 필요`의 사유·교차 검증 상세(모델별 판정 일치 여부, 인용된 공식 근거 문장 확인 여부, `fix` 제안)는 **펼친 상태(`.member-body` / `MemberPage` / `Overview` 내 접이식 `<details>`)** 안에 두는 편이 학습자 가독성과 검증 투명성을 모두 지킨다.
4. **`title` 속성 의존 탈피(접근성)**
   - `a-three-state.html:14`와 `_data.js:18-22`는 상태 설명을 `<span title="...">`에만 넣는다. 터치 기기와 키보드 포커스 사용자도 확인할 수 있도록 상단 안내 공지(`.notice`), 하단 범례(`.legend`), 또는 `aria-describedby`/토글 가능한 안내 문구로 제공해야 한다.
5. **버전 전환 시 `stale` 상태와 `AI 초안` 복귀의 공존**
   - `design.md:176-177`은 `officialHash`나 `textHash`가 다르면 `draft`(`AI 초안`)로 되돌리자고 정했으나, 사용자가 `1.71` 같은 구버전으로 바꿀 때는 기존 `koStatusFor`(`src/domain/ko.ts:6`)의 `'stale'` 판정이 매우 유용하다(`03-detail.png`→`e2e.mjs:236`). 따라서 해시 불일치 시 문장 배지는 `AI 초안`으로 내리되, `Overview.tsx:106-115`의 `ProvenanceNote` 경고("UI5 1.154 원문 기준이라 현재 버전과 다름")는 그대로 유지해 원인을 설명해야 한다.
6. **ABAP 모드 색상 충돌 방지**
   - 추후 `design.md:215`의 5단계로 ABAP(`04-abap-syntax.png`, `05-abap-tcode.png`)에도 3단 배지를 적용할 경우, `styles.css:246` 때문에 `.b-draft`가 청록색으로 바뀌어 `.b-ok`(초록색 `교차 검증됨`)와 시각적으로 섞인다. `.b-draft`는 제품 강조색(`--accent`)이 아니라 중립 회색/파랑 고정 토큰으로 분리해야 한다.
7. **리뷰 JSON 로딩 경량화**
   - `design.md:148`의 `data/review/ko/<api>.review.json`을 런타임에 별도 `fetch`하면 상세 진입 시 요청이 하나 늘어난다. `scripts/build-data.mjs:278`이 이미 `public/data/ko/<api>.json`을 생성하므로, 빌드 시 `review` JSON을 읽어 문장별 `{ status, fix?, officialHashMatch }` 요약만 `public/data/ko/<api>.json`에 병합하고 `index.json.gz`의 `ko` 상태도 함께 갱신하면 런타임 추가 요청 없이 3단 배지를 즉시 그릴 수 있다.

---

## 8. 우선순위 상위 10개 개선안 표

| 번호 | 제안 | 근거(파일:줄 또는 캡처 이름) | 영향(기말 시연 경로에 영향 있음/없음) | 예상 작업량(S/M/L) |
|---|---|---|---|---|
| 1 | 다크 모드 `.b-sel`·`.rank` 및 `.life-no` 대비 수정(`--on-accent`, `var(--dep)` 적용) | `src/styles.css:65, 145, 150, 173`, `03-detail-dark.png` | 있음 (다크 모드 시연 시 배지 가독성 직접 개선) | S |
| 2 | `Overview`·`MemberTab`·`Card`·`Detail`에 교차 검증 3단 배지 및 `"사람 검토"` 문구 제거 반영(집계+문장 상세 접이식) | `src/ui.tsx:50-57`, `src/detail/Overview.tsx:19-35, 112`, `src/detail/MemberTab.tsx:53-58, 89`, `docs/cross-check/mockups/a-three-state.html` | 있음 (교차 검증 결과 시연 핵심 경로) | M |
| 3 | `build-data.mjs`에서 `data/review/` 결과를 `public/data/ko/*.json`과 `index.json.gz`에 정적 병합(해시 불일치 시 `draft` 강등) | `scripts/build-data.mjs:198-210, 267-279`, `src/domain/ko.ts:4-8`, `docs/cross-check/design.md:148-179` | 있음 (교차 검증 배지 데이터 공급 경로) | M |
| 4 | 데스크톱 `.tabs` 잘림 완화(오른쪽 스크롤 마스크 추가 또는 줄바꿈 허용) 및 `03-detail.png` 탭 접근성(`tablist`/화살표 키) 보완 | `src/styles.css:184-185, 300`, `src/detail/Detail.tsx:101-114`, `03-detail.png` | 있음 (`03-detail` 탭 탐색 시연 시 `메서드`·`예제`·`버전` 가시성) | S |
| 5 | `Landing.tsx`의 `"자주 쓰는 API"` 칩 `한` 접미사를 명확한 배지/아이콘으로 개선하고, 검색 직후 1번 카드의 과한 `active` 테두리 완화 | `src/shell/Landing.tsx:47`, `src/styles.css:54`, `01-home.png`, `02-candidates.png` | 있음 (`01-home`, `02-candidates` 첫인상) | S |
| 6 | ABAP 모드 `.b-draft` 색상 토큰 분리(청록 `--abap`와 분리) 및 ABAP 검색창(`.search-box`)·선택 카드(`.selected`) 스타일 통일 | `src/styles.css:246`, `src/shell/Abap.tsx:121, 131, 165, 208, 252, 319, 357`, `04-abap-syntax.png`, `05-abap-tcode.png` | 있음 (`04-abap-syntax`, `05-abap-tcode` 시연 일관성) | M |
| 7 | `useMemberRec.ts`의 `buildMemberRecIndex` 메모이제이션 의존성을 `[rows]`로 축소해 타이핑마다 4만+ 행 재색인 제거 | `src/controller/useMemberRec.ts:17`, `src/controller/useSearchController.ts:65` | 있음 (`하고 싶은 일로 찾기` 입력 반응성) | S |
| 8 | `NameResults.tsx`의 2개 `listbox`와 `aria-controls="cands"`/`option` 내 버튼 중첩 수정 및 `ModeTabs` 키보드 탐색 추가 | `src/App.tsx:178`, `src/shell/NameResults.tsx:25, 43-44, 79, 89`, `src/shell/ModeTabs.tsx:25-30` | 없음 (키보드·스크린 리더 접근성 경로, UI 외형 변화 없음) | M |
| 9 | `availability.json` gzip 압축 및 `loadHybrid`의 `index.json.gz` 중복 페치 제거, `#?m=abap` 직접 진입 시 UI5 인덱스 블로킹 해제 | `src/data.ts:33, 203`, `scripts/build-data.mjs:291`, `src/App.tsx:33-61` | 없음 (초기 로딩 속도 개선, 기능 동일) | M |
| 10 | `scripts/build-data.mjs` 부분 빌드(`only`) 버그 수정, `fetch-api.mjs` 패치 버전 변경 감지, `example-runner.html`의 deprecated `attachInit`→`Core.ready` 전환 | `scripts/build-data.mjs:180-181, 275, 278`, `scripts/fetch-api.mjs:29, 37, 41`, `public/example-runner.html:36` | 없음 (파이프라인 안정성 및 UI5 1.154 권장 API 준수) | M |

