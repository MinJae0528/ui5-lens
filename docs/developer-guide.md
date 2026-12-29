# ERP Lens 개발자 안내서

기준일: 2026-12-03. 대상: 컴퓨터정보 전공, 개발 경험이 조금 있는 개발자(저장소 운영자).

이 문서는 코드를 읽고 확인한 내용을 적었다. 확인하지 못한 것은 **(미확인)** 으로 표시했다.

모르는 용어는 [용어집](glossary.md)에서 찾는다.

## 목차

- [0. 한 장 요약](#0-한-장-요약)
- [1. 용어](#1-용어)
- [2. MVC를 어디에서 어떻게 쓰나](#2-mvc를-어디에서-어떻게-쓰나)
- [3. 흐름 다이어그램](#3-흐름-다이어그램)
- [4. 설계서](#4-설계서)
- [5. 추후 방향성](#5-추후-방향성)
- [6. 기존 문서의 낡은 부분](#6-기존-문서의-낡은-부분)

## 0. 한 장 요약

- ERP Lens는 **정적 웹앱**이다. 정적 웹앱은 서버 프로그램 없이 미리 만들어 둔 파일만 내려 주는 사이트다. 데이터베이스와 로그인이 없고, 실행 중에 AI를 부르지 않는다.
- 일은 두 시점에 나뉜다. **빌드 시점**(내 PC에서 Node 스크립트가 자료를 가공)과 **실행 시점**(방문자의 브라우저에서 React가 검색하고 그림).
- 기술: React 19(화면 라이브러리), TypeScript(자료형이 있는 JavaScript), Vite 8(개발 서버와 묶음 도구).

처음 읽는 순서: `src/main.tsx` → `src/App.tsx` → `src/controller/useSearchController.ts` → `src/data.ts` → `src/domain/search.ts`.

## 1. 용어

| 용어 | 뜻 | 이 프로젝트의 예 |
| --- | --- | --- |
| MVC | 자료(Model), 화면(View), 둘 사이 조율(Controller)을 나누는 설계 방식 | 아래 2장 |
| 컴포넌트 | 화면 조각을 돌려주는 함수 | `AbapList` |
| 훅(hook) | `use`로 시작하는 함수. 컴포넌트가 상태나 동작을 빌려 쓰는 방법 | `useRoute` |
| 상태(state) | 바뀌면 화면을 다시 그리게 하는 값 | 입력창의 글자 |
| 순수 함수 | 같은 입력이면 늘 같은 결과. 화면·네트워크를 건드리지 않음 | `search()` |
| URL 해시 | 주소의 `#` 뒤 부분. 서버로 보내지지 않음 | `#?m=abap&ab=select` |
| 디바운스 | 입력이 잠깐 멈출 때까지 기다렸다가 처리 | 120ms |
| CSP | 브라우저에 "이 출처의 코드만 실행해"라고 알리는 보안 규칙 | `src/security/csp.ts` |
| E2E | 브라우저를 자동으로 눌러 보는 처음부터 끝까지 시험 | `scripts/e2e.mjs` |

## 2. MVC를 어디에서 어떻게 쓰나

### 2.1 파일 대응

| 역할 | 위치 | 하는 일 |
| --- | --- | --- |
| **Model: 자료 모양** | `src/types.ts` | `ApiDoc`, `KoDoc`, `AbapEntry`, `Tcode`, `CompareEntry` 같은 타입 |
| **Model: 자료 가져오기** | `src/data.ts` | 정적 파일을 내려받고, gzip을 풀고, 메모리에 캐시 |
| **Model: 규칙** | `src/domain/` | 검색 `search.ts`, 멤버 검색 `memberIndex.ts`, 추천 `recommend.ts`·`memberRecommend.ts`·`hybrid.ts`·`nameAnchor.ts`·`recipeModel.ts`, 상속 병합 `members.ts`, 버전 해석 `life.ts`, 한국어 상태 `ko.ts` |
| **Controller** | `src/controller/` | `route.ts`(주소와 상태 연결), `routeState.ts`(주소 해석·검증), `useSearchController.ts`(검색 화면 총괄), `useRec.ts`·`useMemberRec.ts`·`useHybrid.ts`·`useMemberRows.ts`(추천 자료 로딩), `useTheme.ts`(라이트·다크), `tcodeSearch.ts`(tcode 검색) |
| **View** | `src/App.tsx`, `src/shell/`, `src/detail/`, `src/Ask.tsx`, `src/ui.tsx` | 목록, 상세 탭, 추천 결과, 공통 부품 |

### 2.2 클릭 한 번이 흐르는 길

```mermaid
flowchart LR
  U[사용자] -->|입력·클릭| V[View<br/>App · shell · detail]
  V -->|함수 호출| C[Controller<br/>useSearchController · useRoute]
  V -.->|일부 화면은 직접 요청| M
  C -->|주소 갱신| H[(URL 해시)]
  H -->|route 값| C
  C -->|계산 요청| D[Model 규칙<br/>domain]
  C -->|자료 요청| M[Model 로딩<br/>data.ts]
  M -->|fetch| F[(public/data 정적 파일)]
  D -->|결과| C
  C -->|값 돌려줌| V
  V -->|다시 그림| U
```

점선은 View가 Controller를 거치지 않고 Model 로딩 함수를 직접 부르는 경로다(2.3에 파일 목록). 핵심은 **주소(URL 해시)가 화면 상태의 기준**이라는 점이다. 그래서 새로고침, 뒤로 가기, 링크 공유가 같은 화면을 연다.

### 2.3 교과서 MVC와 다른 점

- **Controller 객체가 없다.** React 훅(함수)이 그 역할을 한다. View가 Controller를 호출하고, 값이 바뀌면 React가 View를 다시 실행한다. Model이 View에 직접 알리는 구조(관찰자 패턴)는 없다.
- **분리가 완전하지 않다.** 아래는 화면 파일이 자료를 직접 불러오는 곳이다(2026-12-15 파일을 열어 확인, 줄 번호는 그날 기준).
  - `src/App.tsx:37,50`: `loadGlobal`·`loadVersion`으로 버전 목록과 버전 인덱스 로딩. `:23-24`에서 선택 버전을 localStorage에 읽고 쓴다
  - `src/detail/Detail.tsx:33`: `loadDetail`로 상세 자료 로딩
  - `src/detail/Life.tsx:9`: `loadMemberLife`로 멤버 버전 이력 로딩
  - `src/shell/Abap.tsx:13,25,37`: `loadAbap`·`loadTcodes`·`loadCompare` 로딩 훅. `matchAbap`(43줄)·`matchCompare`(305줄) 검색 규칙까지 한 파일에 있다(376줄)
  - `src/shell/Guide.tsx:13`: `loadTopics`
  - `src/shell/Concepts.tsx:12`: `loadConcepts`
  - `src/Ask.tsx:22,74,109`, `src/shell/Landing.tsx:11`: 추천 평가 수치 로딩
- **경계가 어긋난 파일:** `src/controller/tcodeSearch.ts`는 순수 함수라 성격상 `domain/`에 가깝다.
- **`src/domain/`은 대체로 지켜진다.** React·`fetch`·`../data`를 가져오는 파일이 없고 브라우저 없이 `test/`에서 시험한다(2026-12-15 `import` 줄 확인). 예외 하나: `src/domain/help.ts:2`가 `controller/routeState.ts`를 가져온다(도메인이 컨트롤러에 기대는 방향). `src/domain/theme.ts`의 `localStorage`는 주석에만 있다.
- **Model은 자료를 화면에 알리지 않는다.** 로딩 결과는 훅의 `useState`에 담겨 React가 화면을 다시 그린다. 교과서의 "Model이 View에 변화를 알림"과 다른 점이다.

### 2.4 UI5의 MVC와 비교

수업에서 배우는 UI5 MVC와 이 앱(React)의 대응이다. UI5 쪽 설명은 일반 지식이며 이 저장소 코드로 확인한 것이 아니다.

| UI5 | 이 앱 |
| --- | --- |
| XML View | `.tsx` 컴포넌트(화면과 코드가 한 파일) |
| `Controller.controller.js`의 `onPress` | `useSearchController`가 돌려주는 `select`, `onKey` |
| `JSONModel` + 데이터 바인딩 | `useState` + props 전달. 입력값은 직접 `onChange`로 반영 |
| `manifest.json` 라우팅 | `routeState.ts`의 `parse`/`serialize` |

## 3. 흐름 다이어그램

### 3.1 검색 → 추천 → 상세

```mermaid
sequenceDiagram
  actor U as 사용자
  participant V as App(Shell)
  participant C as useSearchController
  participant R as useRoute
  participant D as domain
  participant M as data.ts
  U->>V: 검색창 입력
  V->>C: setDraft(글자)
  C->>R: 120ms 뒤 setRoute(q)
  alt 이름 검색 (m=name)
    C->>D: search(색인, 별칭, q)
    C->>M: loadMemberRows(버전)
    C->>D: searchMembers(멤버, q)
  else 하고 싶은 일로 찾기 (m=feature)
    C->>M: loadRecIndex, loadIntents, loadHybrid
    C->>D: recommend · recommendMembers · recommendHybrid
  end
  C-->>V: 후보 목록
  U->>V: 후보 선택
  V->>C: select(API 이름)
  C->>R: setRoute(api), 방문 기록 추가
  V->>M: Detail → loadDetail(버전, 이름)
  M-->>V: 자기 API + 부모 체인 + 한국어 설명
```

- 이름 검색 순위(`src/domain/search.ts`): 전체 이름 일치 → 마지막 이름 일치 → 일부·한국어 별칭 일치.
- 추천 세 갈래: 질문에 적힌 영어 이름과 일치(`nameAnchor.ts`) 또는 레시피 분류(`hybrid.ts`, 기준 점수 0.35, 격차 0.03), 클래스 추천(`recommend.ts`), 멤버 추천(`memberRecommend.ts`). 모두 브라우저 안에서 계산한다.

### 3.2 ABAP 탭

```mermaid
flowchart TD
  H["#?m=abap&az=…&ab=…&ag=…"] --> P[routeState.parse<br/>형식 검증]
  P --> A[App Shell]
  A --> L[useAbap · useTcodes · useCompare]
  L --> DT[data.ts loadAbap · loadTcodes · loadCompare]
  DT --> J[(public/data/abap/*.json)]
  A --> Z{az}
  Z -->|빈 값| S[AbapList / AbapDetail<br/>문법 사전]
  Z -->|tcode| T[TcodeList / TcodeDetail]
  Z -->|compare| C[CompareList / CompareDetail]
  S -->|관련 tcode 칩| T
  S -->|헷갈리는 짝 칩| C
  T -->|개념 칩| S
  C -->|자세히 보기| S
```

주소 변수: `m` 모드, `az` 구역, `ab` 선택 항목 id, `ag` 그룹.

### 3.3 자료 수집 → 빌드 → 배포

```mermaid
flowchart LR
  SAP[ui5.sap.com 공개 자료] -->|discover:versions| VJ[data/versions.json]
  SAP -->|fetch:api · fetch:topics| CA[(PC 캐시<br/>LOCALAPPDATA/ui5-lens-cache)]
  VJ --> B[scripts/build-data.mjs]
  CA --> B
  KO[data/ko · aliases · intents · recipes] --> B
  MT[data/mt 자동 번역 캐시] --> B
  AB[data/abap] -->|check-abap.mjs 점검| B
  B --> PD[(public/data)]
  PD --> VITE[vite build] --> DIST[dist/]
  DIST --> HOST[정적 호스트 Vercel]
```

`public/data`는 git에 없다(`.gitignore`). 약 177MB다.

## 4. 설계서

### 4.1 폴더 구조

```text
src/          앱 코드 (controller, domain, shell, detail, security, data.ts, types.ts)
scripts/      Node 스크립트 (수집, 빌드, 점검, 평가, E2E, 문서 캡처)
data/         직접 관리하는 자료 (ko, abap, ui5 개념, 별칭, 추천표, 번역 캐시, 평가)
public/       그대로 배포되는 파일 (example-runner.html, _headers, data/는 생성물)
test/         단위 테스트 (Node 내장 실행기)
docs/         문서와 목업
```

### 4.2 데이터

| 자료 | 원본 | 화면용 | 규모(2026-12-03) |
| --- | --- | --- | --- |
| UI5 API (1.154.0) | PC 캐시 | `public/data/v/1.154/` | 라이브러리 61, 검색 3,554, 멤버 49,611, 목차 1,546 |
| 한국어 API 설명 | `data/ko/*.json` | `public/data/ko/` | 96개(상세 2, 간단판 94), 사람 검토 0 |
| ABAP 문법 | `data/abap/basics.json` | `public/data/abap/` | 100개, 10개 그룹 |
| tcode | `data/abap/tcodes.json` | 같음 | 20개(개발 도구 14, 이관·설정 5, 명령 1) |
| 헷갈리는 짝 | `data/abap/compare.json` | 같음 | 15쌍 |
| UI5 개념 | `data/ui5/concepts.json` | `public/data/ui5/` | 12개, 링크 16개(AI 초안, 사람 검토 0) |
| 한국어 별칭 / 용어 사전 / 레시피 | `data/aliases.json`, `intents.json`, `recipes.json` | `public/data/` | 15 / 219 / 84 |

로딩 시점(`src/data.ts`): 시작할 때 버전 목록·가용성·별칭, 버전을 고르면 색인, 나머지는 처음 필요할 때. 대부분의 로더는 실패한 Promise를 캐시에서 지워 다시 시도할 수 있다.

### 4.3 주요 결정과 이유

| 결정 | 이유 | 대가 |
| --- | --- | --- |
| 서버 없이 정적 파일 | 비용 0, 배포 단순, 지킬 서버가 없음 | 자료 갱신은 다시 빌드·배포 |
| 공식 사실과 한국어 설명 분리 | AI 설명이 자료형·기본값을 덮어쓰지 못하게 | 파일 두 층을 맞춰야 함 |
| `officialHash`로 한국어 대조 | 원문이 바뀐 버전에는 "재검토 필요" 표시 | 일부 부가 정보는 해시 밖 |
| 상태를 URL 해시에 | 공유·뒤로 가기 | 모든 값을 `routeState.ts`에서 검증해야 함 |
| 라우터 라이브러리 없음 | 운영 의존성이 `react`, `react-dom` 둘뿐 | 주소 변수를 직접 관리 |
| 실행 중 AI 호출 없음 | 비용·키 유출 위험 없음 | 자유로운 질문의 추천 정확도가 낮음 |
| 링크는 확인 목록에 있는 것만 | 지어낸 주소 방지 | 새 주소는 목록에 먼저 추가 |

### 4.4 보안 (쉬운 설명)

- **남의 HTML을 그대로 믿지 않는다.** SAP 설명에 위험한 코드가 섞여도 실행되지 않게, 빌드에서 한 번, 브라우저에서 `src/security/sanitize.ts`로 한 번 더 허용한 태그만 남긴다.
- **CSP.** 앱은 자기 사이트의 코드만 실행한다. 같은 문자열이 `csp.ts`, `vercel.json`, `public/_headers`, `example-runner.html`에 있고 `test/csp.test.ts`가 서로 같은지 검사한다. 하나를 바꾸면 전부 바꿔야 한다.
- **예제 실행은 격리 창에서.** `sandbox="allow-scripts"` iframe이라 앱의 저장소와 화면에 손댈 수 없다.
- **공개 저장소 규칙 (직접 지켜야 함).** 수업 서버의 계정 형식, 시스템 ID, 주소, 비밀번호, 설치 경로, 학번이 붙은 객체명, 강사 이메일을 커밋하지 않는다. `check-abap.mjs`는 `data/abap/*.json`만 검사한다. 문서와 다른 폴더는 사람이 확인해야 한다. 실제 금지어 목록 `data/abap/forbidden.local.txt`는 PC에만 두고, **없으면 점검이 약해진 채로 통과**한다. CI에도 이 파일이 없다.

### 4.5 테스트

| 종류 | 명령 | 2026-12-03 결과 |
| --- | --- | --- |
| ABAP 점검 | `node scripts/check-abap.mjs` | 135개 통과(문법 100 + tcode 20 + 비교 15) |
| 타입 검사 | `npm run typecheck` | 통과 |
| 개념 점검 | `node scripts/check-ui5-concepts.mjs`(데이터 빌드 뒤) | 12개 통과 |
| 단위 테스트 | `npm test` | 121/121 (2026-12-15 현재 158/158, 직접 실행) |
| E2E(빌드 미리보기) | `npx vite preview` 후 `node scripts/e2e.mjs <주소>` | 209/209 (2026-12-15 현재 285/285, 개발 기록 `dev-changelog.md` 기준. 이번에 다시 돌리지 않음) |
| E2E(개발 서버) | `npm run dev` 후 `npm run test:e2e` | 208/208(빌드 전용 CSP 항목 1개가 빠짐) |
| 의존성 취약점 | `npm audit` | 0개 |

- E2E는 Windows의 Edge를 쓴다. 인터넷이 필요한 예제 실행 항목이 있다.
- CI(`.github/workflows/ci.yml`)는 타입 검사, 단위 테스트, `vite build`, 정화기 공격 시험(`test-sanitize.mjs`), `npm audit`만 한다. E2E와 `check-abap.mjs` 직접 실행은 없다(ABAP 모양은 단위 테스트가 일부 확인).
- 이번에 다시 돌리지 않은 것: 예제 재실행(`verify:examples`), 정화기 공격 시험(`test-sanitize.mjs`), 추천 정확도 평가.

저장된 추천 평가(2026-12-14, `holdout-codex.json`): 컨트롤 120문항 상위 3개 75개, 멤버 79문항 상위 3개 28개. 이전 측정값: 클래스 추천 fresh 40문항 상위 3개 22개(`data/recommend-eval-result.json`), 멤버 추천 fresh2 20문항 상위 3개 3개(`data/recommend-members-eval-result.json`).

### 4.6 배포

- `main`에 push하면 Vercel이 자동 배포한다(배포 설정 기준). 주소: https://ui5-lens-ten.vercel.app/
- `vercel.json`에는 **헤더만** 있고 빌드 명령이 없다. 그래서 Vercel에서 `public/data`를 어떻게 만드는지는 저장소만으로 확인되지 않는다.
- 배포 설정 기준 값(2026-12-15, 대시보드 화면은 이 문서 작성자가 직접 보지 못함): Vercel의 Build Command는 `npm run fetch:api && npm run fetch:topics && npm run build`. 배포 때마다 공식 자료를 새로 받아 빌드한다는 뜻이다. **(미확인: 대시보드의 실제 값)**
- 배포 서버의 헤더는 2026-12-29 에 운영(https://ui5-lens-ten.vercel.app)에서 `curl -I` 로 `/`, `/nope`, `/example-runner.html`, `/data/versions.json` 을 확인했습니다: X-Content-Type-Options·Referrer-Policy·Permissions-Policy 는 네 경로 모두, 예제 러너는 Referrer-Policy 가 no-referrer 로 유지, CSP·X-Frame-Options 는 `/` 에만(러너는 전용 CSP).

### 4.7 처음 실행하기

```bash
npm install
npm run discover:versions   # 처음 또는 버전 갱신 때
npm run fetch:api           # 공식 자료 내려받기(원본 약 1GB, 캐시 약 110MB. README 기록)
npm run fetch:topics
npm run dev                 # 자료 빌드 후 http://localhost:5173
```

### 4.8 새 ABAP 항목 추가

1. `data/abap/basics.json`의 `entries`에 추가한다. 필수: `id`(소문자·숫자·하이픈 40자 이내), `term`, `group`, `summary`, `whenToUse`, `syntax`, `notes`, `links` 또는 `basis`(링크를 못 찾은 이유).
2. 링크는 `data/abap/verified-links.txt` 또는 `note-links.txt`에 있는 주소만 쓴다. `site`는 파일 위쪽 `sites`에 있어야 한다.
3. tcode(`tcodes.json`)는 `code`, `name`, `group`(`groups`에 있는 것), `summary` 등. `related`와 `concept`의 id가 실제로 있어야 한다.
4. 비교 쌍(`compare.json`)은 `heads` 2~3개, 각 `rows`의 칸 수는 `heads`+1, `related`에 문법 id 1개 이상.
5. 객체명은 `zdemo_…` 같은 일반 이름. 수업 자료 문장을 길게 옮기지 않는다.
6. 고정 숫자를 고친다: `test/tcode.test.ts`, `test/compare.test.ts`, `scripts/e2e.mjs`(항목 수, 검색 결과 수). 새 항목의 글자가 기존 검색 시험에 걸릴 수 있다.
7. `node scripts/check-abap.mjs` → `npm run build` → E2E.
8. 수치를 적은 문서(README, 이 문서)를 갱신한다.

### 4.8-2 UI5 개념 항목 고치기·더하기

`data/ui5/concepts.json`만 고친다. 설명(`text`)에 `[[항목id|보일 글자]]`를 쓰면 가는 링크, 백링크, 맥락 문장, 작은 그림이 자동으로 나온다. 같은 id를 `next`에 관계 이름과 함께 적는다. 순환은 만들 수 없다. 고친 뒤 `npm run build:data`가 점검한다. 계산은 `src/domain/concepts.ts`, 화면은 `src/shell/Concepts.tsx`, 주소는 `m=concept&cp=<id>`다.

### 4.9 새 한국어 API 설명 추가(간단판)

1. `scripts/ko-brief-spec-N.mjs`에 원고를 추가한다. 멤버 키는 `property:이름`, `aggregation:이름`, `event:이름`.
2. `npm run build:data` 후 `node scripts/make-ko-brief.mjs`.
3. **주의:** 이 스크립트는 간단판 전체를 다시 써서 날짜가 모두 바뀐다. 새 파일만 남기고 기존 파일은 `git checkout -- data/ko`로 되돌린다(추적 중인 파일만 되돌아가고 새 파일은 남는다. 손으로 고친 미커밋 내용이 있으면 먼저 커밋).
4. `npm run build`가 멤버 이름과 해시를 검증한다.

### 4.10 새 화면(예: ABAP의 네 번째 구역) 추가

먼저 **기획 → TO DO → 목업(HTML 1파일) → 코드** 순서로 단계마다 승인한다.

| 순서 | 파일 | 할 일 |
| --- | --- | --- |
| 1 | `src/types.ts` | 자료 타입 |
| 2 | `data/…json`, `scripts/build-data.mjs`, `scripts/check-abap.mjs` | 자료, 복사, 점검 규칙(지금 점검 스크립트는 `data/abap`의 모든 json을 `entries`로 읽는다) |
| 3 | `src/data.ts` | `loadXxx` |
| 4 | `src/controller/routeState.ts` | `ABAP_ZONES`에 값 추가, 필요하면 변수 검증 |
| 5 | `src/domain/` | 검색 같은 순수 규칙 |
| 6 | `src/shell/` 새 파일 | 목록·상세 컴포넌트(`Abap.tsx`에 더 쌓지 않기) |
| 7 | `src/App.tsx` | `zone` 계산, `onZone`의 조건식, 목록·상세 분기, `AbapZones` 항목 |
| 8 | `test/`, `scripts/e2e.mjs` | 시험 |

## 5. 추후 방향성

크기: 작음(하루 이하), 중간(2~4일), 큼(1주 이상). 작업량은 추정이다.

| 순위 | 할 일 | 이유 | 크기 |
| --- | --- | --- | --- |
| 1 | ABAP 사전·한국어 설명 사람 검토 | 전부 AI 초안이고 검토 0건. 틀린 설명이 가장 큰 위험 | 큼(나눠서) |
| 2 | SAP 이용 조건 확인, 라이선스 결정 | 공개 배포 중인데 `data/mt`는 SAP 설명의 번역이고 코드 라이선스가 없음. SAP 웹사이트 이용 약관 제4항(자동 수집·대량 다운로드·저장·재배포·파생 저작물 금지, 비상업적 용도만)과 부딪힐 수 있음. api.json 이 OpenUI5(Apache 2.0) 범위인지, ui5.sap.com 에 별도 약관이 있는지 미확인, 발표(12/17) 뒤 확인하고 공개 범위 조정([자료 출처와 이용 조건](data-sources-and-terms.md)) | 작음~중간 |
| 3 | UI5 개념 12항목 사람 검토 | 구현은 끝났고 내용은 AI 초안. [설계](design-ui5-concepts.md) | 작음 |
| 4 | 시험의 고정 숫자 줄이기 | 자료를 늘릴 때마다 시험 여러 줄을 고친다. 자료에서 개수를 읽어 비교 | 작음 |
| 5 | 작은 시험 자료로 CI에서 E2E | 지금은 PC에서 직접 돌려야 함([테스트 문서](testing.md)) | 중간 |
| 6 | 로딩 훅과 검색 규칙을 `shell/Abap.tsx`에서 분리 | 2.3의 어긋난 경계. 화면 변화 없는 정리 | 작음 |
| 7 | 접근성·배포 헤더 점검 | 헤더는 2026-12-29 운영에서 확인(SECURITY.md), 접근성은 9라운드 진단 참고 | 낮음 |
| 8 | 기능 추천 정확도 개선 | 새 질문에서 낮음. 효과가 불확실해 뒤로 | 큼 |

## 6. 기존 문서의 낡은 부분

이번에 고친 것: README의 ABAP·시험 수치, `SECURITY.md`의 브라우저 저장 항목, `docs/README.md`의 문서 목록, `docs/testing.md`·`docs/development-process.md`·`docs/implementation-status.md`의 최신 수치.

고치지 않고 남긴 것(기준일이 적힌 과거 스냅샷):

| 문서 | 지금과 다른 점 |
| --- | --- |
| `docs/mvc-design.md`의 구조도 그림 | 그림에는 `useHybrid`, `useTheme`, `tcodeSearch`, ABAP 화면이 없음(본문 표는 2026-12-15에 고침). 이 문서 2장이 최신 |
| `docs/project-design.md` | 상태 표의 주소 변수에 `ab`, `ag`, `az`와 `abap` 모드가 없고, ABAP 87개로 적힘 |
| `docs/system-architecture.md` | localStorage를 버전만으로 적음(테마 `ui5lens.theme`도 저장), ABAP 자료 흐름 없음 |
| `docs/requirements.md` | ABAP 요구사항 없음 |
| `docs/implementation-status.md` 본문 | 한국어 65개 등 옛 수치. "작은 모델은 화면에 연결하지 않았다"고 적혔지만 지금 코드는 `useHybrid`로 연결함 |
| `docs/assets/screens/` | 2026-11-19 캡처. 헷갈리는 짝 화면 없음 |
