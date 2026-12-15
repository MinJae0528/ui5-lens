# ERP Lens

**바로 써 보기: https://ui5-lens-ten.vercel.app/** (설치 없이 브라우저에서 열림)

**SAP 개발을 처음 배우는 학생이 영어 공식 문서에서 길을 잃지 않게 돕는 한국어 사전입니다.** SAPUI5 공식 API 를 한국어로 찾아보고, ABAP 기본 문법과 자주 쓰는 tcode(SAP 화면 명령)를 한곳에서 확인합니다. SAP 와 무관한 학생 프로젝트입니다.

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/screens/01-home-dark.png"><img alt="첫 화면" src="docs/assets/screens/01-home.png"></picture>

## 목차

[누가 왜 쓰나](#누가-왜-쓰나) · [무엇을 할 수 있나](#무엇을-할-수-있나) · [바로 써 보는 법](#바로-써-보는-법) · [믿을 수 있게 만든 장치](#믿을-수-있게-만든-장치) · [자동 갱신 흐름](#자동-갱신-흐름) · [한계](#한계) · [문서 안내](#문서-안내) · [개발자용: 실행과 구조](#개발자용-실행과-구조) · [고지](#고지)

## 누가 왜 쓰나

| | |
| --- | --- |
| **문제** | UI5 공식 API 자료는 영어뿐이고 양이 많습니다. 처음 배우는 사람은 "`Table` 이 어느 `Table` 인지", "이 기능에 어떤 컨트롤을 쓰는지"부터 막힙니다. ABAP 도 문법과 tcode 를 여러 곳에서 찾아야 합니다 |
| **해결** | 이름이나 "하고 싶은 일"을 한국어로 입력하면 공식 API 후보를 보여 주고, 구조·사용 조건·예제를 한국어로 풀어 줍니다. 항목마다 공식 원문 링크가 붙어 있어 바로 대조할 수 있습니다 |
| **누구에게** | SAP UI5·ABAP 을 배우는 학생, 수업에서 학생에게 UI5 를 가르치는 사람 |
| **쓰는 법** | 가입도 설치도 없습니다. 주소를 열고 검색창에 입력하면 됩니다 |

## 무엇을 할 수 있나

| 탭 | 하는 일 | 규모 (2026-12-15 확인) | 예 |
| --- | --- | --- | --- |
| **UI5** | 클래스·메서드 이름이나 "하고 싶은 일"로 API 를 찾고, 구조·사용 조건·예제를 봅니다. 버전을 골라 그 버전의 공식 자료로 바꿔 봅니다 | UI5 31개 버전, 1.154 기준 검색 대상 3,554개·메서드/속성 등 멤버 49,611개·한국어 상세 96개 | `Table` 입력 후 `sap.m.Table` 상세 |
| **UI5 · 개념 익히기** | MVC, 바인딩, Fragment, 라우팅 같은 개념을 설명 속 링크와 백링크로 이어 읽습니다 | 개념 12개 | `바인딩 종류` |
| **ABAP · 문법 사전** | 한 줄 설명, 예제, 주의점, 공식 링크로 봅니다 | 문법 100개 | `DATA`, `LOOP AT` |
| **ABAP · 헷갈리는 짝** | 비슷해서 헷갈리는 개념을 나란히 놓은 표로 비교합니다 | 15쌍 | `PARAMETERS` vs `SELECT-OPTIONS` |
| **ABAP · tcode 사전** | "테이블 보기" 같은 하고 싶은 일이나 `/nse38` 같은 명령으로 찾습니다 | tcode 20개 | `SE38`, `SE37`, `SE91` |

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/screens/03-detail-dark.png"><img alt="검색 결과와 상세" src="docs/assets/screens/03-detail.png"></picture>

핵심 기능 세 가지:

1. **하나의 검색창으로 이름과 "하고 싶은 일"을 모두 찾습니다.** "댓글을 다는 기능"처럼 적으면 영어 이름 일치, 용도별 추천표를 학습한 작은 분류기, 공식 이름·설명과의 단어 일치 순서로 후보를 고르고 이유를 함께 보여 줍니다. 검색할 때 외부 AI 를 부르지 않아 사용 비용이 없고 느려지지 않습니다.
2. **공식 사실과 한국어 설명을 따로 둡니다.** 이름·자료형·기본값·상속·deprecated·since 는 공식 `api.json` 에서만 가져옵니다. 한국어는 별도 층이고, 어디서 왔는지 항목마다 표시합니다.
3. **버전을 넘나들며 봅니다.** 같은 클래스가 어떤 버전에서 생기고(since) 사라지는지, 상세의 "버전·deprecated" 탭의 표로 확인합니다. 회사 버전이 목록에 없으면 가장 가까운 버전을 고릅니다.

## 바로 써 보는 법

1. https://ui5-lens-ten.vercel.app/ 을 엽니다.
2. 위 탭에서 **UI5** 를 고르고 검색창에 `Button` 을 입력합니다. 후보 중 `sap.m.Button` 을 누릅니다.
3. 상세의 탭(개요, 생성자, 상속, 쓰기 전 확인, 예제, 버전·deprecated …)을 훑어보고, 예제 탭의 "실행해 보기" 버튼(인터넷 필요)으로 직접 돌려 봅니다.
4. 이번에는 "하고 싶은 일로 찾기"로 바꿔 "목록에서 항목을 고르는 기능"처럼 적어 봅니다. 정확도가 낮은 실험 기능이니 [한계](#한계)를 함께 보세요.
5. 화면은 컴퓨터의 라이트·다크 설정을 따르고, 오른쪽 위 해·달 버튼으로 직접 바꿉니다.

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/screens/04-abap-syntax-dark.png"><img alt="ABAP 문법 사전" src="docs/assets/screens/04-abap-syntax.png"></picture>

## 믿을 수 있게 만든 장치

| 장치 | 내용 | 확인한 값 |
| --- | --- | --- |
| 공식 출처 고정 | 사실 정보는 공식 `api.json` 에서만 옵니다. 한국어 설명이 가리키는 API·멤버가 공식 자료에 없으면 **빌드가 실패**합니다 | `scripts/build-data.mjs` |
| 표시 기준 | **AI 번역**: AI 가 공식 영어 설명 첫 문장을 옮긴 것(전체는 영어 원문). **AI 작성**: AI 가 직접 쓴 한국어 설명·ABAP·개념. **AI 검증 완료**: Claude 와 Codex 두 AI 가 공식 문서와 대조해 모두 통과한 문장에만 붙습니다(사람이 확인했다는 뜻이 아님). **사람 검토 완료**: 사람이 검토한 항목에만 붙습니다 | `src/domain/check.ts`, `src/shell/Landing.tsx` |
| 원문이 바뀌면 알림 | 한국어는 기준 버전(1.154)에서 대조합니다. 고른 버전의 영어 원문이 기준과 다르면 "원문과 다름 · 재검토 필요" 로 표시합니다 | 원문 해시 비교 |
| 예제 실행 격리 | 예제는 `sandbox` iframe 안 전용 문서에서만 실행되고, 앱 본체에는 CSP 를 적용합니다 | [SECURITY.md](SECURITY.md) |
| 자동 시험 | 단위 테스트 158개(2026-12-15 `npm test` 로 직접 실행, 전부 통과), 브라우저 자동 시험 E2E 285개(개발 기록 기준, 내 PC 에서만 실행) | [docs/testing.md](docs/testing.md) |
| CI | 코드를 올릴 때마다 타입 검사, 단위 테스트, 빌드, HTML 정화기 공격 시험(페이로드 30종, 개발 서버와 빌드 결과 두 번), `npm audit`(높음 이상이면 실패) | `.github/workflows/ci.yml` |
| 예제 실행 검증 | 검증된 예제는 실제 UI5 1.154.0 에서 실행해 기록합니다. 기계가 만든 호출 형태는 "실행 검증 안 함"으로 표시합니다 | `npm run verify:examples` |

## 자동 갱신 흐름

두 가지가 다릅니다. 하나는 배포마다 하는 일이고, 다른 하나는 아직 켜지 않은 설계입니다.

**1. 배포 때마다 공식 자료를 새로 받아 빌드합니다.** 배포 호스트(Vercel)의 Build Command 는 배포 설정 기준 `npm run fetch:api && npm run fetch:topics && npm run build` 입니다. 이 값은 공개 저장소의 `vercel.json` 에 없어서 저장소만으로는 확인되지 않습니다([개발자 안내서 4.6](docs/developer-guide.md)).

| 단계 | 하는 일 |
| --- | --- |
| `fetch:api` | ui5.sap.com 에서 버전별 `api.json` 을 받음 |
| `fetch:topics` | 버전별 공식 문서 목차를 받음(본문은 받지 않음) |
| `build` | 자료 변환, 타입 검사, 단위 테스트, 정적 파일 만들기 |

**2. 수업 노트가 새로 생기면 한국어 자료를 늘리는 흐름(설계안).** 개발자 PC 의 Orca(여러 AI 작업을 나눠 돌리는 개발 도구)에서 도는 자동화로 설계했습니다. **현재는 꺼져 있고, 운영자가 켜기로 정하면 평일 밤 10시에 돌게 하려는 계획입니다. 이미 돌고 있는 것이 아닙니다.**

```mermaid
flowchart LR
  A[수업 노트가 새로 생김] --> B[노션·정리본과 대조<br/>빠진 내용 표]
  B --> C[초안 작성]
  C --> D[점검]
  D --> E[별도 검토]
  E --> F{운영자 승인}
  F -->|승인| G[push 와 배포]
  F -->|반려| C
```

- 자동으로 하는 것은 작업 브랜치에 커밋하는 데까지입니다. **push 와 배포는 항상 운영자가 승인한 뒤에만** 합니다.
- 노트와 노션은 개발자 개인 자료라 이 저장소에 없습니다. 공개 저장소에서는 이 흐름을 확인할 수 없고, 설명만 둡니다.

## 한계

숨기지 않고 적습니다.

| 한계 | 현재 상태 |
| --- | --- |
| **하고 싶은 일로 찾기 정확도** | 개선에 쓰지 않은 새 질문에서 상위 3개 안에 정답이 있는 비율: 컨트롤 **63%**(120개 중 75개), 메서드·이벤트 **35%**(79개 중 28개)(2026-12-14, `node scripts/eval-holdout.mjs`). 질문과 정답은 다른 AI 가 만들었습니다. 표에 없는 작업은 못 찾거나 엉뚱한 답을 낼 수 있어 화면에 "정확도가 낮은 실험적 기능"으로 표시합니다 |
| **사람 검토** | 한국어 상세 96개 중 "사람 검토 완료" 표시는 0개(1.154 빌드, 2026-12-15). 모든 한국어 설명은 AI 가 쓰거나 옮긴 것이니 항목마다 있는 공식 원문 링크로 대조하세요 |
| **한국어 범위** | 한국어 상세는 96개 항목뿐입니다. 나머지 3,458개(검색 대상 3,554개 중)는 영어 원문과 AI 번역 첫 문장입니다 |
| **버전** | ui5.sap.com 에 호스팅된 31개 버전만 됩니다(마이너 112개 중). 한국어는 1.154 기준으로 대조합니다 |
| **SAP 이용 조건** | **충돌할 수 있고 확인이 끝나지 않았습니다.** SAP 웹사이트 약관에 비상업적 사용 조건과 자동 데이터 추출(스크래핑·텍스트/데이터 마이닝) 금지 조항이 있다고 검색 요약으로 확인했습니다(원문은 sap.com 403 으로 못 읽었고, ui5.sap.com API 자료에 적용되는지도 모릅니다). 이 프로젝트는 배포 때 `api.json` 을 자동으로 받아 옵니다. 법률 자문이 아닙니다. 자세히: [자료 출처와 이용 조건](docs/data-sources-and-terms.md) |
| **예제** | 데이터 파일의 예제만 실행됩니다. 예제 실행은 UI5 CDN 에서 스크립트를 SRI 없이 불러옵니다([SECURITY.md](SECURITY.md)) |
| **시험 범위** | E2E 는 내 PC 에서만 돌고 CI 에는 없습니다. 배포 서버의 보안 헤더 적용은 직접 확인하지 않았습니다 |
| **라이선스** | 코드 라이선스는 아직 정하지 않았습니다 |

## 문서 안내

- 자료가 어디서 오고 SAP 이용 조건이 어디까지 확인됐는지: [docs/data-sources-and-terms.md](docs/data-sources-and-terms.md)
- **용어가 어렵다면:** [용어집](docs/glossary.md) (정적 사이트, 빌드, 정규화, E2E, CSP, sandbox iframe, 해시, 디바운스, MVC, api.json …)
- 코드를 고치려는 개발자용 안내(MVC, 흐름 다이어그램, 설계, 방향): [docs/developer-guide.md](docs/developer-guide.md)
- 설계·목업·개발 흐름: [docs/development-process.md](docs/development-process.md)
- 테스트와 E2E 를 왜, 어디서, 얼마에 쓰는지: [docs/testing.md](docs/testing.md)
- 요구사항·구조·설계서 전체: [docs/](docs/README.md)
- 보안 설계와 알려진 한계: [SECURITY.md](SECURITY.md)
- 변경 내역: [CHANGELOG.md](CHANGELOG.md)

---

## 개발자용: 실행과 구조

### 실행

```bash
npm install
npm run discover:versions   # ui5.sap.com 에 실제 호스팅된 버전 탐색, data/versions.json 갱신 (최초/갱신 시)
npm run fetch:api           # 전 버전 api.json 다운로드 (약 1GB 원본, gzip 캐시 약 110MB, 이어받기 가능)
npm run fetch:topics        # 버전별 공식 문서 목차(약 140KB/버전). "공식 문서 목차" 화면이 쓴다. 본문은 받지 않는다
npm run dev                 # 데이터 빌드(약 1~2분) + 개발 서버 http://localhost:5173
npm run build               # 데이터 빌드 + 타입 검사 + 단위 테스트 + 정적 배포물 dist/ (약 170MB)
npm run app                 # (데이터가 이미 있을 때) 빌드 후 미리보기 서버를 띄우고 브라우저를 자동으로 연다
```

Windows 에서는 `open-ui5-lens.cmd` 를 더블클릭해도 같은 일을 합니다.

원본 캐시는 OneDrive 동기화를 피해 `%LOCALAPPDATA%\ui5-lens-cache` 에 저장됩니다(`UI5_LENS_CACHE` 환경변수로 변경). 일부 버전만 빠르게 빌드하려면 `node scripts/build-data.mjs 1.120 1.71`.

### 검증

```bash
npm run typecheck           # 앱 + 테스트 타입 검사
npm test                    # 도메인 단위 테스트(브라우저 불필요, 1초 이내)
npm run test:e2e            # (Edge + 서버 필요) 사용자 흐름 시험. 개발 서버 또는 vite preview 주소를 인자로
node scripts/test-sanitize.mjs   # (개발 서버 필요) HTML 정화기 공격 페이로드 30종. CI 에서도 자동 실행
npm run verify:examples     # 예제를 실제 UI5 1.154.0 에서 실행(인터넷 필요), data/verification.json 에 기록
npm run docs:mockups        # docs/mockups/screens.html 을 docs/assets/mockups/*.png 로 캡처 (서버 불필요)
npm run docs:screens        # (개발 서버 필요) 실제 화면을 docs/assets/screens/ 에 캡처
```

### 하고 싶은 일로 찾기: 만드는 방식과 평가

영어 이름 일치, 직접 만든 용도별 추천표를 학습한 작은 분류기, 공식 이름·설명(한국어 번역 포함)과의 단어 일치 순서로 후보를 고릅니다. 이유를 함께 보여 주며 검색할 때 외부 AI 를 호출하지 않습니다. 정확도 수치는 앱의 해당 화면에도 공개합니다.

```bash
node scripts/eval-recommend.mjs        # 이전 방식(단어 일치)의 dev / test / fresh 적중률
node scripts/eval-model.mjs            # 분류기 + 이름 앵커 평가(dev 질문). test 는 한 번만 측정하는 보호 장치가 있다
```

한국어와 영어를 짝지은 용어 사전(`data/intents.json`)과 추천표(`data/recipes.json`)는 서비스가 작성한 것이며, 빌드 때 모든 영어 용어·정답 API 가 공식 자료에 실제로 있는지 검증합니다.

### 버전 범위

- `versionoverview.json` 의 마이너 112개 중 **31개만 ui5.sap.com 에 호스팅**되어 있습니다(1.38, 1.52, 1.71, 1.84, 1.96, 1.102, 1.108, 1.114, 1.120, 1.124, 1.129 … 1.154). 서버에 없는 나머지 81개(예: 1.78, 1.100)는 받을 방법이 없습니다.
- 1.154 는 라이브러리 61개입니다(`public/data/v/1.154/meta.json`). 고유 심볼은 전 버전 합쳐 5,137개(2026-12 이전 기록, 이번에 다시 세지 않음).
- 버전을 바꾸면 검색 결과·상세·상속이 그 버전의 공식 자료로 바뀝니다. 마지막 선택은 브라우저에 기억됩니다.
- 상세의 "버전·deprecated" 탭에 **심볼 × 버전 존재 여부 표**(있음/deprecated/없음)가 있습니다.

### 구조

화면(View) · 컨트롤러 · 도메인/모델을 나눴습니다. 도메인은 화면·네트워크를 모르는 순수 함수라 브라우저 없이 테스트합니다. 이 앱은 React 라서 교과서 MVC 와 다릅니다. 일부 화면 파일(`App.tsx`, `detail/Detail.tsx`, `shell/Abap.tsx` 등)이 자료 로딩도 직접 합니다. 정확한 대응과 어긋난 곳은 [개발자 안내서 2장](docs/developer-guide.md)을 보세요.

| 경로 | 층 | 역할 |
| --- | --- | --- |
| `scripts/*.mjs` | 데이터 파이프라인 | 호스팅된 버전 탐색, 전 버전 `api.json` 수집(출처 manifest), 정규화·한국어 층 검증·가용성 계산. 한국어 층이 없는 항목을 가리키면 **빌드 실패** |
| `data/ko/<API>.json` | 데이터 | 한국어 설명 층(출처·AI 여부·검토 상태·예제). 사실(타입·기본값 등)은 담지 않음 |
| `data/aliases.json`, `data/intents.json` | 데이터 | 한국어 별칭 / 기능 추천용 한국어와 영어를 짝지은 용어 사전(빌드 때 공식 자료에 실제로 나오는지 검증) |
| `data/recipes.json`, `data/recipe-model.json`, `data/external/` | 데이터 | 용도별 추천표 / 작은 분류기 / 외부 AI 가 만든 학습·평가 질문과 측정 결과 |
| `data/mt/ko.jsonl` | 데이터 | 공식 설명 첫 문장의 AI 자동 번역 캐시(`node scripts/translate-descriptions.mjs`, Anthropic API 키 필요) |
| `data/abap/` | 데이터 | ABAP 기본 문법 사전과 공식 링크 목록(`node scripts/check-abap.mjs` 가 링크·필수 칸 점검) |
| `data/recommend-eval*.json`, `data/verification.json` | 데이터 | 추천 평가 질문과 결과 / 예제 실행 검증 기록 |
| `src/domain/` | **도메인(Model 의 규칙)** | `life`(버전별 존재·도입·제거 해석) · `members`(상속 병합·필터·시그니처) · `search` · `recommend` · `ko`(한국어 상태) · `snippets` · `example` · `text` |
| `src/data.ts`, `src/types.ts` | **모델(자료 접근)** | gzip 번들 로드·캐시, 타입 |
| `src/controller/` | **컨트롤러** | `route`(URL 해시 상태) · `useSearchController`(입력 디바운스·검색·추천·키보드·선택) · `useRec` 등 |
| `src/App.tsx`, `src/shell/`, `src/detail/`, `src/Ask.tsx`, `src/ui.tsx` | **뷰** | 조립과 그리기. 일부는 자료 로딩도 함. 상세는 탭별 파일(`Overview`, `MemberTab`, `Life`, `Versions`, `Examples` …) |
| `src/security/` | 보안 | `sanitize`(브라우저 HTML 정화) · `csp`(CSP 단일 출처) |
| `public/example-runner.html` | 보안 | 예제 실행 전용 문서(자체 CSP, sandbox iframe 안에서만 열림) |
| `public/_headers`, `vercel.json` | 보안 | 배포 호스트용 보안 헤더(값은 `test/csp.test.ts` 가 `csp.ts` 와 일치 검사) |
| `test/` | 테스트 | 도메인·보안 설정 단위 테스트(Node 내장 러너) |

### 데이터 원칙

- 이름·자료형·기본값·상속·deprecated·since 는 **공식 api.json 에서만** 옵니다.
- 한국어는 별도 층입니다. 직접 정리한 설명(`data/ko`)이 없으면 자동 번역(`data/mt`)의 첫 문장만 보여 주고 "AI 번역" 배지를 붙입니다. 첫 문장만이고 전체는 영어 원문이라는 안내는 툴팁과 상세 안내문에 있습니다. AI 가 직접 쓴 내용(한국어 설명 초안, 개념, ABAP)은 "AI 초안"·"AI 작성" 으로 따로 표시합니다. 항목마다 `kind`(official = 공식 문장 옮김 / service = 서비스 작성), AI 여부, 검토 상태를 가집니다.
- 한국어는 기준 버전(1.154)에서 대조합니다. 선택한 버전의 원문 해시가 기준과 다르면 **"원문과 다름 · 재검토 필요"** 로 표시합니다.
  - 대조를 마친 뒤: `npm run ko:stamp -- sap.m.Table`
  - 사람이 검토했으면 해당 파일의 `provenance.review` 를 `"reviewed"` 로 바꿉니다.
- 호출 형태(`o….setX()` 등)는 공식 메타데이터로 기계 생성한 것이며 "실행 검증 안 함"으로 표시합니다. 실행 검증된 예제는 `data/ko` 의 `examples` 뿐입니다.

## 고지

- ERP Lens(이전 이름 UI5 Lens, SAP Lens) 는 SAP 와 무관한 학생 프로젝트이며, SAP 가 보증하거나 후원하지 않습니다. SAP, SAPUI5, OpenUI5 는 SAP SE 의 상표입니다.
- 화면의 API 구조·영문 설명은 ui5.sap.com 이 공개한 `api.json` 에서 가져옵니다(이 저장소에는 그 원본을 담지 않고, `npm run fetch:api` 로 직접 받습니다). 원본의 저작권과 이용 조건은 SAP 에 있습니다. 이 저장소의 자동 번역 캐시(`data/mt`)는 그 설명의 번역본이고, 배포되는 빌드 결과에도 공식 자료 내용이 들어 있습니다. SAP 이용 조건은 확인이 끝나지 않았습니다(확인한 것과 못 한 것, 발표 12/17 뒤 확인 계획은 [자료 출처와 이용 조건](docs/data-sources-and-terms.md), 법률 자문 아님). 문제가 있으면 알려 주세요(바로 조치하겠습니다).
- 한국어 설명과 ABAP 사전은 AI 가 작성했습니다. 틀릴 수 있으니 항목마다 있는 공식 원문 링크로 확인하세요.
- 예제는 데이터 파일(`data/ko`)에 있는 코드만 격리된 iframe(`sandbox="allow-scripts"`)의 전용 문서에서 실행합니다. 보안 설계와 알려진 한계는 [SECURITY.md](SECURITY.md) 를 보세요.
- 코드 라이선스는 아직 정하지 않았습니다(라이선스 파일이 없으면 기본적으로 모든 권리가 작성자에게 있습니다).
