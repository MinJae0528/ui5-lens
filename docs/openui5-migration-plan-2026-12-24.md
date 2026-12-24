# SAP 이용 약관 대응: OpenUI5 로 자료 출처를 옮기는 조사와 계획

작성일: 2026-12-24 · 이번 단계는 **조사와 계획**입니다. 코드, 사이트, Vercel 설정은 바꾸지 않았습니다.
법률 판단은 하지 않습니다. 확인한 사실과 확인하지 못한 것만 적습니다. 이 문서는 팀원이나 다른 AI 에게 그대로 전달해도 되도록 독립적으로 썼습니다.

## 0. 한눈에 보기

- **된다**: OpenUI5 의 npm 패키지(`@openui5/*`)와 GitHub 소스에서 `api.json` 을 직접 만들 수 있습니다. 1.154 의 OpenUI5 라이브러리 21개를 만들어 ui5.sap.com 에서 받은 것과 비교하니, 겹치는 클래스 2,447개는 **내용이 한 글자도 다르지 않았습니다**.
- **대가**: OpenUI5 에 없는 SAPUI5 전용 라이브러리 51개(심볼 0개인 것 포함, `sap.ushell`, `sap.suite`, `sap.fe`, `sap.gantt`, `sap.ui.comp` 등)는 만들 수 없어서 화면에서 빠집니다. 1.154 기준 공개 클래스(심볼) 수는 3,554개에서 1,909개(54%)로 줄어듭니다.
- **npm 패키지에는 `api.json` 이 없습니다.** 소스(JSDoc 주석)만 들어 있어서 UI5 CLI(`ui5 build jsdoc`)로 직접 만들어야 합니다. 1.154 에서 21개 라이브러리 전부 만드는 데 이 PC 에서 약 8분이 걸렸습니다.
- **과거 버전은 일부만 확인**: 1.154, 1.148, 1.139, 1.130 은 만들어졌고, 1.120 과 1.71 은 UI5 CLI 4.1.0 에서 실패했습니다(1.120 은 CLI 3.11.14 에서도 실패). 현재 앱이 지원하는 31개 버전 중 어디까지 되는지는 확인하지 못했습니다.
- **문서 가이드 목차(`topics`)는 OpenUI5 쪽 대체 자료가 불완전합니다.** UI5/docs 저장소의 목차가 현재 1,586개 항목 중 일부(약 620개, 7글자 접두사 기준)만 맞습니다.

## 1. 이 앱이 쓰는 SAP 유래 데이터 목록

### 1.1 ui5.sap.com 에서 받는 것 (배포 때마다 자동)

배포 호스트(Vercel)의 Build Command 는 `npm run fetch:api && npm run fetch:topics && npm run build` 로 알려져 있습니다(README 66행). 이 값은 저장소(`vercel.json`)에 없어서 저장소만으로는 확인되지 않습니다. 이번에도 Vercel 설정은 열어 보지 못했습니다.

| 스크립트 | 요청 주소 | 받는 것 | 규모(확인한 값) |
| --- | --- | --- | --- |
| `scripts/fetch-api.mjs` | `https://ui5.sap.com/<버전>/resources/sap-ui-version.json` | 버전별 라이브러리 목록 | 1.154 에서 라이브러리 72개 |
| 같은 스크립트 | `https://ui5.sap.com/<버전>/test-resources/<라이브러리 경로>/designtime/api.json` | 라이브러리별 API 원본 | 1.154: api.json 62개(10개는 없음), 클래스·네임스페이스 등 4,311개, 선언된 멤버 54,122개. 지원 버전 31개 전체 캐시는 로컬 gzip 약 155MB(캐시 폴더 전체 크기, 다른 작업 폴더 포함) |
| `scripts/fetch-topics.mjs` | `https://ui5.sap.com/<버전>/docs/topics/index.json` | 문서 가이드 목차(제목과 id 만, 본문 없음) | 1.154: 항목 1,586개(최상위 11개) |
| `scripts/discover-versions.mjs` (배포 때가 아니라 수동 실행) | `https://ui5.sap.com/versionoverview.json`, `.../<버전>/resources/sap-ui-version.json` | 버전 목록, 지원 기간 | 결과가 `data/versions.json` 에 커밋됨(112개 항목, 그중 31개가 ui5.sap.com 에서 호스팅) |

받은 파일은 캐시 폴더(`%LOCALAPPDATA%\ui5-lens-cache`, 없으면 `~/.cache/ui5-lens-cache`)에 gzip 으로 저장됩니다(`scripts/paths.mjs`).

### 1.2 사용자의 브라우저가 실행할 때 요청하는 것

- `public/example-runner.html` 30행이 `https://ui5.sap.com/<버전>/resources/sap-ui-core.js` 를 불러옵니다. 예제를 실행할 때 방문자의 브라우저가 SAP 서버에서 UI5 런타임을 받습니다. CSP(`vercel.json`, `public/_headers`, `src/security/csp.ts`)도 이 주소를 허용합니다.
- 화면의 "공식 페이지" 링크(`docBase`, `src/detail/*.tsx`, `src/domain/members.ts`)는 ui5.sap.com 으로 가는 하이퍼링크입니다(받아 오는 것이 아니라 이동).

### 1.3 번들(`public/data`, 빌드 결과)에 들어가는 것

`scripts/build-data.mjs` 가 위 캐시에서 만듭니다(`public/data` 는 `.gitignore` 대상이라 저장소에는 없고 빌드 때 생김). 버전마다:
`meta.json`, `index.json.gz`(클래스 색인, 공식 설명 첫 문장 포함), `lib/<라이브러리>.json.gz`(클래스 전체: 속성·메서드·이벤트·설명·예제·참고), `intent.json.gz`(추천용 말뭉치: 설명 앞 420자와 멤버 이름), `members.json.gz`(멤버 색인), `topics.json.gz`(문서 목차). 그 밖에 `availability.json`, `members/*.json.gz`(버전별 존재 여부).
즉 **공식 영문 설명 대부분이 가공되어 배포 파일에 들어갑니다.**

### 1.4 저장소에 이미 커밋된 SAP 유래 데이터

| 경로 | 크기·개수 | SAP 자료와의 관계 |
| --- | --- | --- |
| `data/ko/*.json` | 96개 파일, 508KB | 공식 api.json(1.154) 설명을 바탕으로 AI 가 쓴 한국어 설명(`provenance.generator: AI(Claude) 간단 설명 초안`). 공식 해시(`basedOn.officialHash`)를 함께 저장 |
| `data/mt/ko.jsonl` | 44,877줄, 5.3MB | 공식 설명 첫 문장의 한국어 번역. 줄 형식은 `{"k":"<해시>","t":"<번역>"}` 이라 **영어 원문은 들어 있지 않음**(해시만). 1.154 기준 약 25,246개가 쓰이고, 나머지는 다른 버전용 |
| `data/recipes.json` | 84개 레시피, 52KB | 사용자 질문에 맞는 API 정답. 13곳에 공식 영문 설명을 `"en"` 으로 인용하고 한국어 번역을 병기 |
| `data/recipe-model.json` | 2.5MB | 레시피 분류 모델(키 `v`, `vocab`, `idf`, `classes`). 학습 자료의 출처 구성은 확인하지 못함 |
| `data/recipe-train.json`, `data/intents.json`, `data/aliases.json` | 20KB, 44KB, 4KB | 학습·검색용 사전. 클래스 이름 참조 |
| `data/external/*` | 9개 파일, 321KB | 외부 AI 가 만든 평가·학습 세트. 클래스 이름 참조(`sap.viz`, `sap.suite` 등 일부 포함) |
| `data/ui5/concepts.json` | 12개 개념 | AI 가 쓴 초안, 공식 문서 링크 |
| `data/versions.json` | 112개 항목 | SAP 의 `versionoverview.json` 에서 옮긴 버전·지원 기간 |
| `docs/cross-check/` | 9.2MB | 교차 검증 기록. 안에 SAP 원문이 얼마나 들어 있는지는 **확인 못 함** |
| `src/main.tsx` 11행 | 한 줄 | 화면 하단 "SAP 공식 자료: © 2026 SAP SE ..." 표시 |

## 2. OpenUI5 에서 같은 자료를 얻을 수 있나

### 2.1 확인한 것

1. **npm 패키지에 `api.json` 은 없습니다.** `@openui5/sap.m@1.154.0` 압축 파일(4.9MB, 1,799개 파일)을 받아 목록을 확인했습니다. `designtime/api.json` 도 `test-resources` 도 없고, 소스(`src/sap/m/**`)와 `ui5.yaml`, `LICENSE.txt`, `THIRDPARTY.txt`, `REUSE.toml` 만 있습니다. `license` 항목은 `Apache-2.0` 입니다.
2. **UI5 CLI 로 만들 수 있습니다.** 패키지 폴더에서 `npm install @ui5/cli` 후 `ui5 build jsdoc` 를 실행하면 `dist/test-resources/sap/m/designtime/api.json` 이 생깁니다. 참고로 같은 폴더의 `apiref/api.json` 은 문서 화면용으로 변환한 다른 형식이라 쓰지 않았습니다.
3. **버전 1.154 가 있습니다.** `@openui5/sap.m` 의 npm 버전 755개 중 최신이 1.154.0 입니다. 앱이 지원하는 31개 마이너 중 **30개는 npm 에 있고, 1.38 만 없습니다**(1.52 는 1.52.48 까지). 단, 패치 번호가 다를 수 있습니다: ui5.sap.com 은 1.148.13·1.139.4·1.130.9·1.120.53·1.71.85 를 서비스하고, npm 은 1.148.12·1.139.3·1.130.8·1.120.51·1.71.82 가 가장 최신입니다.
4. GitHub `UI5/openui5` 에 태그 `1.154.0` 이 있고(`f6c33cf...`), `src/` 에 라이브러리 폴더가 있습니다. 이번 조사의 모든 요청은 npm 레지스트리와 GitHub 로만 보냈고 `ui5.sap.com` 으로는 보내지 않았습니다.

### 2.2 1.154 비교 결과 (OpenUI5 로 만든 것 vs ui5.sap.com 에서 받은 것)

OpenUI5 에서 npm 에 올라온 라이브러리 21개를 한꺼번에 만들어(`ui5 build jsdoc --all`, 약 8분) 현재 캐시와 비교했습니다. 라이브러리는 `sap.f, sap.html, sap.m, sap.tnt, sap.ui.codeeditor, sap.ui.commons, sap.ui.core, sap.ui.documentation, sap.ui.dt, sap.ui.fl, sap.ui.integration, sap.ui.layout, sap.ui.mdc, sap.ui.rta, sap.ui.suite, sap.ui.support, sap.ui.table, sap.ui.testrecorder, sap.ui.unified, sap.ui.ux3, sap.uxap` 입니다.

| 항목 | ui5.sap.com 캐시(같은 21개 라이브러리) | OpenUI5 로 만든 것 |
| --- | --- | --- |
| 클래스·네임스페이스(심볼) 수 | 2,450 | 2,612 |
| 선언된 멤버 수 | 27,818 | 29,896 |
| 두 쪽에 모두 있는 심볼 | 2,447 | 2,447 |
| 그중 내용이 완전히 같은 심볼 | **2,447 (100%)** | |

차이는 두 가지뿐입니다.
- **만든 쪽에만 있는 165개**: 모두 `sap.f` 의 `module:sap/f/gen/ui5/webcomponents/dist/...` 이고 `visibility` 가 `restricted` 입니다(UI5 웹 컴포넌트 래퍼, 멤버 2,097개). 현재 앱 데이터에는 없던 항목이라, 반영하면 목록에 새로 나옵니다(제외 여부는 앱 규칙으로 정할 수 있음).
- **캐시에만 있는 3개**: `sap.ui.app`, `sap.ui.app.Application`, `sap.ui.app.MockServer`(`sap.ui.core` 안). OpenUI5 소스에서 이미 제거된 것으로 보이나 이유는 확인하지 못했습니다.

### 2.3 OpenUI5 에 없는 것 (SAPUI5 전용)

현재 1.154 캐시에는 위 21개 외에 api.json 이 있는 라이브러리가 51개 더 있습니다(그중 심볼이 0개인 라이브러리 포함). 지금 앱의 1.154 데이터를 "공개(public) 심볼 + 공개·보호 멤버" 기준으로 나누면:

| 구분 | 라이브러리 | 공개 심볼 | 그중 클래스 | 공개·보호 멤버 |
| --- | --- | --- | --- | --- |
| OpenUI5 에 있음 | 21 | 1,909 | 938 | 24,274 |
| SAPUI5 전용 | 51 | 1,645 | 1,051 | 25,195 |

즉 OpenUI5 만 쓰면 **공개 심볼의 46%, 멤버의 51%** 가 사라집니다. 큰 것: `sap.suite.ui.commons` 200, `sap.gantt` 194, `sap.viz` 174, `sap.ushell` 107, `sap.ui.vk` 141, `sap.ui.geomap` 136, `sap.ui.comp` 102, `sap.fe.*` 약 184(macros 69, core 35, test 55 등), `sap.ca.ui` 55, `sap.ui.vbm` 54, `sap.ui.vtm` 58.

### 2.4 과거 버전 (샘플 확인)

| 버전 | 도구 | 결과 |
| --- | --- | --- |
| 1.154.0 | UI5 CLI 4.1.0 | 21개 라이브러리 성공, 위 비교 |
| 1.148.12 | 4.1.0 | `sap.m` 만 시험, 성공. ui5.sap.com(1.148.13)과 심볼 533·멤버 10,735 같음, 심볼 532개 같고 1개 다름 |
| 1.139.3 | 4.1.0 | `sap.m` 성공. 심볼 521·멤버 10,632 같음, 510개 같고 11개 다름(ui5.sap.com 은 1.139.4) |
| 1.130.8 | 4.1.0 | `sap.m` 성공. 심볼 503·멤버 10,430 같음, 487개 같고 16개 다름(ui5.sap.com 은 1.130.9) |
| 1.120.51 | 4.1.0 과 3.11.14 | **둘 다 실패**. 오류 줄: `ERROR: sap.ui.core.hyphenation.Hyphenation: Inconsistent visibility settings detected...` 뒤 `JSDoc reported an error (exit code: 1)` |
| 1.71.82 | 4.1.0 | **실패**(같은 종류의 JSDoc 오류) |

다른 점이 있는 심볼은 패치 번호 차이(npm 이 한 패치 아래) 때문일 가능성이 높지만 개별 원인은 확인하지 못했습니다. 1.130 과 1.120 사이 어느 버전부터 실패하는지, 다른 버전의 `sap.ui.core` 외 라이브러리가 되는지는 **확인 못 함**입니다. 1.120 실패는 소스 내부의 가시성 불일치가 원인으로 보이지만, 오류를 무시하는 방법이 있는지는 시험하지 못했습니다.

### 2.5 문서 가이드 목차(`topics`) 대체 자료

- OpenUI5 저장소 `docs/` 에는 개발 안내 문서 10개 항목뿐이고 Demo Kit 문서 목차는 없습니다.
- 별도 저장소 **`UI5/docs`**(옛 이름 `SAP/openui5-docs`)에 OpenUI5 문서가 마크다운으로 있습니다(`docs/` 아래 860개 `.md`, 목차 `docs/index.md` 651개 항목). 현재 개발 상태 한 가지뿐이고 **버전별 목차는 없습니다**(저장소 설명: "현재 개발 상태를 반영하며 Demo Kit 내용과 같지 않다"). 브랜치는 `main` 하나, 태그는 확인되지 않았습니다.
- 라이선스 표기가 두 곳에서 다릅니다. GitHub API 는 `CC-BY-4.0`, README 본문은 "Creative Commons Attribution-ShareAlike 4.0"(CC-BY-SA)이라고 적습니다. 어느 것이 맞는지는 `LICENSE` 파일을 읽어 확인하지 못했습니다. 법률 판단은 이 문서 범위 밖입니다.
- 현재 1.154 목차(1,586개)와 `UI5/docs` 목차의 일치: 파일 이름 끝 7글자와 항목 id 앞 7글자가 같은 것이 620개, 못 맞춘 것이 966개입니다(이 7글자 기준이 맞는지 자체는 추정이며 확인하지 못했습니다). 항목 id 전체(32자)는 이 저장소 쪽에서 얻을 수 없었습니다.
- 참고: `SAP-docs/sapui5`(SAPUI5 문서, CC-BY-4.0 로 표시)도 있으나, SAPUI5 전용 내용이라 이번 범위 밖입니다.

## 3. SAPUI5 전용 라이브러리에 대한 앱의 의존

코드를 읽어 보니 빌드 검사에 걸리는 곳은 **한 곳**입니다(빌드를 실제로 돌려 확인한 것은 아님). 확인 방법: OpenUI5 로 만든 21개 라이브러리를 기준으로, 저장소 자료가 가리키는 클래스가 있는지 대조했습니다.

| 자료 | 개수 | OpenUI5 에 없는 것을 가리키는 수 |
| --- | --- | --- |
| `data/ko` 한국어 상세 | 96개 클래스, 관련 링크 159개 | **0** (모두 `sap.m`, `sap.f`, `sap.ui.core` 등 OpenUI5 안) |
| `data/aliases.json` 별칭 | 전체 | **0** |
| `data/recipes.json` 레시피 | 84개, 정답 181개 | **2개 정답, 레시피 1개**(`chart`: `sap.viz.ui5.controls.VizFrame`, `sap.chart.Chart`) |
| `data/ui5/concepts.json` | 12개 | 0 (이름 검색으로는 없음) |
| `data/external/` 평가 세트 | 4개 파일에서 23번 언급 | `sap.viz`, `sap.suite.ui.microchart/commons`, `sap.ui.comp.smarttable` 등. 평가용이라 화면에는 직접 나오지 않으나 정확도 평가에 쓰임 |
| `data/mt/ko.jsonl` 번역 캐시 | 1.154 에서 쓰이는 25,246개 | OpenUI5 만 쓰면 13,639개만 쓰임. **나머지 11,607개는 SAPUI5 전용 클래스의 번역** |
| `src/` 코드 | | `src/domain/recommend.ts:69` 의 `CORE_PREFIXES` 에 `sap.viz.`, `sap.chart.` 등이 들어 있음(추천에서 "핵심" 구분). `sap.ushell` 등 이름이 코드에 박힌 곳은 확인 못 함(검색에서 0) |
| `test/` | | 가짜 데이터 안의 `sap.ui.vk.Viewer`, `sap.collaboration...` 이름이 테스트 기대값에 있음(`test/browse-topics-snippets.test.ts`, `test/members-search.test.ts`, `test/recommend.test.ts`). 코드 수정 시 같이 바꿔야 함 |

**빌드 규칙으로 인한 실패**: `scripts/build-data.mjs` 는 레시피 정답이 기준 버전(1.154) 공식 자료에 없으면 `errors` 에 넣고 빌드를 끝냅니다(`process.exit(1)`). 그래서 `chart` 레시피를 그대로 두고 SAPUI5 전용 자료를 빼면 빌드가 실패합니다. 반대로 한국어 상세 96개와 별칭은 영향이 없습니다.

화면·예제·번역 의존 정리:
- **예제 실행**은 `ui5.sap.com` 의 UI5 런타임을 씁니다(SAPUI5 전체). 예제가 OpenUI5 라이브러리만 쓰는지는 이 저장소 예제를 전부 점검해야 알 수 있고, 이번에는 **확인 못 함**입니다. OpenUI5 의 공개 런타임 주소(`sdk.openui5.org`)로 바꿀 수 있는지도 **확인 못 함**(저장소 문서에 `sdk.openui5.org` 가 OpenUI5 Demo Kit 으로 적혀 있음. 실제 접속은 이번 범위 밖이라 시도하지 않음).
- **화면 문구**: `src/shell/Landing.tsx`, `Scope.tsx`, `Guide.tsx` 가 "ui5.sap.com 의 API Reference/Documentation 처럼"이라고 적고, `Scope.tsx` 27행은 "ui5.sap.com 이 호스팅하는 버전만 받을 수 있습니다"라고 씁니다. 출처를 바꾸면 이 문구들도 바꿔야 합니다.
- **링크**(`docBase`): OpenUI5 에 있는 클래스 링크를 `sdk.openui5.org` 로 바꿀 수 있는지는 **확인 못 함**.

## 4. 대체 방안

### 방안 A. 로컬에서 한 번 만들어 저장소에 넣기 (추천)

OpenUI5 npm 패키지에서 개발 PC 에서 `api.json` 을 만들고, gzip 으로 줄여 저장소(예: `data/openui5/<마이너>/<라이브러리>.api.json.gz`)에 커밋합니다. 배포 때는 인터넷에서 아무것도 받지 않고 저장소 안 파일로만 빌드합니다.
- 장점: 배포 때 외부 요청이 없습니다. Vercel 빌드가 가볍고 빨라집니다(빌드 시간 한도는 **확인 못 함**). 저장소에 있는 것이 출처(OpenUI5, Apache-2.0)로 분명합니다.
- 단점: 새 버전이 나올 때 주인이 한 번 더 만들어 커밋해야 합니다. 저장소가 커집니다(1.154 의 21개 라이브러리 gzip 합계 약 2.4MB, 25개 버전이면 약 60MB로 **추정**, 실제 합계는 만들어 본 뒤 확인 필요).
- 필요한 코드 변경: 새 스크립트 `scripts/gen-openui5-api.mjs`(패키지 설치, `ui5 build jsdoc`, gzip 저장), `scripts/paths.mjs`(캐시 위치를 저장소 `data/openui5` 로), `scripts/build-data.mjs`(기준 폴더 변경, 매니페스트 읽기 조정, 웹 컴포넌트 `module:...` 심볼 제외 여부 정하기), `scripts/fetch-api.mjs` 와 `scripts/fetch-topics.mjs` 는 삭제하거나 안내만 남김, `package.json`(`fetch:*` 스크립트 제거, `devDependencies` 에 `@ui5/cli` 추가는 생성용이라 선택), `data/versions.json`(지원 버전을 OpenUI5 로 만들 수 있는 것만으로 줄이고 `hosted` 의미 재정의), `data/recipes.json`(`chart` 레시피의 정답 2개를 OpenUI5 안의 대체 클래스로 바꾸거나 레시피를 삭제. 어느 클래스가 맞는지는 이번에 정하지 않음), `src/domain/recommend.ts`(CORE_PREFIXES 에서 SAPUI5 전용 접두사 제거), `src/shell/*.tsx`(출처 문구), `public/example-runner.html`, `vercel.json`, `public/_headers`, `src/security/csp.ts`(예제 런타임 주소 변경 시), `test/*.test.ts`(위 3개 파일의 이름 기대값), `README.md`, `docs/data-sources-and-terms.md`, `docs/developing.md`, 새 `NOTICE` 와 `LICENSE` 관련 파일.
- 주인이 할 일: ① 지원 버전 범위 결정(아래 6장 질문 1) ② Vercel Build Command 를 `npm run build` 로 변경 ③ 새 버전 때마다 로컬에서 만들어 커밋 ④ `chart` 레시피 처리 결정.

### 방안 B. 빌드 때 npm 에서 받아 생성

배포 때마다 Vercel 에서 `npm install` 로 `@openui5/*` 를 받고 `ui5 build jsdoc` 으로 `api.json` 을 만듭니다.
- 장점: 저장소가 커지지 않고, 새 패치가 나오면 자동 반영됩니다.
- 단점: 1.154 한 버전에 21개 라이브러리를 만드는 데 이 PC 에서 약 8분이었습니다. 지원 버전이 여러 개면 훨씬 길어집니다. Vercel 빌드 시간 한도와 비교한 값은 **확인 못 함**. 이 방식은 `ui5.sap.com` 이 아니라 npm 레지스트리에서 받는 점만 다릅니다(npm 패키지 이용 조건은 확인하지 못함).
- 필요한 코드 변경: 방안 A 의 항목에 더해 `package.json` 에 버전별 `@openui5/*` 별칭 의존성(예: `"@openui5-1-154/sap.m": "npm:@openui5/sap.m@1.154.0"` 형식) 추가, Build Command 변경.
- 주인이 할 일: Vercel Build Command 를 `npm run gen:api && npm run build` 로 변경(스크립트 이름은 제안), 빌드 시간 한도 확인.

### 방안 C. 출처는 그대로 두고 받는 범위만 줄이기

`ui5.sap.com` 에서 받는 것을 중단하고, 이미 저장소에 있는 자체 작성 자료(한국어 설명 96개, 레시피, 개념, ABAP 사전)와 이름·링크만으로 서비스합니다. API 목록·멤버 검색 화면은 접거나, 클래스 이름·한국어 요약만 남깁니다.
- 장점: SAP 서버에 자동 요청이 없어집니다.
- 단점: 앱의 핵심(전체 API 탐색, 버전별 비교, 멤버 검색)이 사라집니다. 이 방안은 "OpenUI5 로 옮긴다"가 아니라 기능 축소입니다.
- 필요한 코드 변경: 범위가 큼(화면 대부분). 목업부터 다시 해야 함(L08 절차).

### 추천

**방안 A** 를 추천합니다. 이유: 배포 때 외부 요청이 0이 되고, 출처가 Apache-2.0 OpenUI5 로 분명하며, 앱의 핵심 화면이 유지됩니다. 지원 버전은 만들어진 것이 확인된 1.130~1.154 범위로 줄이는 쪽이 안전합니다(1.120 이하는 현재 도구로 실패). 문서 가이드 목차(`topics`)는 `UI5/docs` 의 단일 목차로 대체하되 버전별 구분이 없어지는 점, 또는 이 기능을 빼는 점을 주인이 정해야 합니다.

## 5. Vercel Build Command 변경 (방안 A 기준)

| 구분 | 값 |
| --- | --- |
| 지금(알려진 값) | `npm run fetch:api && npm run fetch:topics && npm run build` |
| 방안 A 이후(제안) | `npm run build` (패키지 스크립트 `build` 는 이미 `build:data`, 타입 검사, 테스트, `vite build` 를 순서대로 실행함) |
| 방안 B 이후(제안) | `npm run gen:api && npm run build` (`gen:api` 는 새로 만들 스크립트 이름, 제안일 뿐) |

변경 순서(주인이 해야 할 일, 이번에는 하지 않음):
1. 코드 변경이 반영된 브랜치를 먼저 미리보기 배포로 확인합니다.
2. Vercel 프로젝트 Settings → Build & Development Settings 에서 Build Command 의 Override 값을 바꿉니다.
3. 새 배포가 성공하고, 화면이 한 곳도 `ui5.sap.com` 으로 데이터를 받지 않는지 브라우저 개발자 도구 Network 탭에서 확인합니다(예제 실행 화면은 예외일 수 있음, 3장 참고).

## 6. 주인이 결정할 것

1. 지원 버전 범위: 확인된 1.130~1.154 로 줄일지, 더 옛 버전도 만들 방법을 찾을지(찾을 방법은 **확인 못 함**).
2. SAPUI5 전용 라이브러리를 빼는 것(공개 심볼 46% 감소)을 받아들일지.
3. `chart` 레시피(`sap.viz`, `sap.chart`)를 지울지, OpenUI5 쪽 대체로 바꿀지.
4. 문서 가이드 목차를 `UI5/docs` 로 대체할지, 기능을 뺄지.
5. 예제 실행 런타임을 그대로 `ui5.sap.com` 에서 불러올지(방문자 브라우저가 요청하는 부분), 다른 출처로 바꿀 수 있는지 알아볼지.
6. 코드 라이선스를 정할지(README 124행: 아직 정하지 않음). OpenUI5 자료를 저장소에 넣으면 NOTICE 가 필요한데, 이 저장소 자체의 라이선스 표기와 함께 정리해야 합니다.

## 7. Apache-2.0 고지 파일(`NOTICE`) 초안

OpenUI5 1.154 저장소 루트에는 `NOTICE` 파일이 없고 `LICENSE.txt`, `THIRDPARTY.txt`, `REUSE.toml` 이 있습니다(1.154.0 태그에서 확인). `REUSE.toml` 의 전체 규칙은 `path="**"` 가 `Apache-2.0` 이고 저작권 표기는 `2026 SAP SE or an SAP affiliate company and OpenUI5 contributors` 입니다. Apache License 2.0 의 어떤 조항을 이 앱이 따라야 하는지는 법률 판단이라 이 문서에서 하지 않습니다. 아래는 일반적으로 쓰는 형태의 초안입니다.

```text
ERP Lens (ui5-lens) NOTICE

이 소프트웨어의 API 참조 데이터(클래스, 속성, 메서드, 이벤트, 설명, 버전 정보)는
OpenUI5 (https://github.com/UI5/openui5) 의 소스 코드 주석에서
UI5 CLI (저장소 주소는 확인 후 기입) 의 `ui5 build jsdoc` 으로 생성한 api.json 에서
가져와 가공한 것입니다.

OpenUI5
Copyright 2026 SAP SE or an SAP affiliate company and OpenUI5 contributors.
Licensed under the Apache License, Version 2.0.
https://www.apache.org/licenses/LICENSE-2.0
라이선스 전문은 이 저장소의 LICENSES/Apache-2.0.txt 에 있습니다.

원본 버전: OpenUI5 <마이너 버전 목록, 예: 1.130.8 ~ 1.154.0> (npm: @openui5/*)

변경 사항: 위 데이터를 이 앱의 색인 형식으로 변환하고(분류, 정렬, 압축),
일부 설명의 첫 문장을 한국어로 번역하고, 한국어 설명과 예제를 추가했습니다.
번역·한국어 설명은 AI 가 쓴 초안이며 SAP 나 OpenUI5 프로젝트의 공식 번역이 아닙니다.

이 프로젝트는 SAP SE 와 관련이 없는 학생 프로젝트입니다.
SAP, SAPUI5, OpenUI5 및 관련 이름은 SAP SE 의 상표 또는 등록 상표일 수 있습니다.

타사 모듈: OpenUI5 의 THIRDPARTY.txt 에 적힌 타사 모듈의 라이선스는
각 패키지의 THIRDPARTY.txt 를 따릅니다.
이 앱은 그 모듈의 코드를 포함하지 않고 JSDoc 에서 추출한 설명 데이터만 사용합니다.
```

참고: 초안의 문구는 제안이며 OpenUI5 원문이 아닙니다. "타사 모듈 코드를 포함하지 않는다"는 문장은 이번에 데이터 파일을 전부 열어 확인한 것이 아니므로 **확인 후에 쓰세요**. `LICENSES/Apache-2.0.txt` 경로도 이 저장소에는 아직 없습니다(OpenUI5 저장소는 `LICENSE.txt` 와 `LICENSES/` 폴더를 둠).

## 8. `docs/data-sources-and-terms.md` 갱신 문안 초안

(이 파일은 이번에 고치지 않았습니다. 코드 변경이 끝난 뒤 다음 내용으로 1장과 3장을 바꾸는 안입니다.)

> **1장 표의 첫 행 교체안**
> | UI5 이름, 자료형, 기본값, 상속, 버전 | OpenUI5 소스(JSDoc)에서 만든 `api.json` (OpenUI5, Apache License 2.0) | `data/openui5/` (`npm run gen:openui5` 로 만들어 저장소에 포함) | 새 버전이 나올 때 수동 갱신 |
>
> **3.3 교체안**: 이 앱은 SAP 웹사이트(`ui5.sap.com`)에서 자료를 자동으로 받지 않습니다. 배포 때 외부에서 받는 자료는 없습니다. API 데이터는 OpenUI5(Apache License 2.0, https://github.com/UI5/openui5)의 npm 패키지에서 `ui5 build jsdoc` 으로 만들어 저장소에 포함합니다. 라이선스 고지는 `NOTICE` 에 있습니다.
>
> **3.4 에 남길 것**: (a) SAPUI5 전용 라이브러리(`sap.ushell`, `sap.suite`, `sap.fe`, `sap.gantt`, `sap.apf`, `sap.ui.comp` 등)는 다루지 않습니다. (b) 화면의 예제 실행은 방문자 브라우저가 UI5 런타임을 불러오는 것이며, 그 주소와 이용 조건은 <확인 후 기입>. (c) 화면의 "공식 페이지" 링크는 SAP 사이트로 이동하는 링크일 뿐 내용을 받아 오지 않습니다. (d) 기존 번역 캐시(`data/mt`)와 한국어 설명은 ui5.sap.com 에서 받은 자료를 바탕으로 만들어진 것이므로 처리 방법을 <결정 후 기입>.
>
> **3.5 계획**: <날짜> 에 자동 수집을 중단하고 OpenUI5 로 전환했습니다.

## 9. 확인하지 못한 것

- Vercel 프로젝트의 실제 Build Command 와 빌드 시간 제한(저장소에서는 확인 불가, 설정 화면은 열지 않음).
- 1.120 이하 버전의 `api.json` 생성 방법, 1.130~1.154 중 `sap.m` 외 라이브러리의 생성 성공 여부(1.154 만 21개 전부 확인).
- ui5.sap.com 이 서비스하는 SAPUI5 패치와 npm 의 OpenUI5 패치가 다를 때 어느 클래스가 달라지는지(1.148·1.139·1.130 의 `sap.m` 에서 1, 11, 16개 심볼이 달랐지만 원인은 미확인).
- `UI5/docs` 의 정확한 라이선스(CC-BY 4.0 인지 CC-BY-SA 4.0 인지), `UI5/docs` 가 버전별로 어떻게 달라지는지.
- OpenUI5 npm 패키지와 UI5 CLI 의 이용 조건 세부, 이 앱이 만든 파생 데이터를 이 저장소에 두는 것이 Apache-2.0 의 조건을 충족하는지(법률 판단).
- 예제 전체가 OpenUI5 라이브러리만으로 실행되는지, `sdk.openui5.org` 에서 같은 런타임을 받을 수 있는지.
- `data/recipe-model.json`, `data/external/*`, `docs/cross-check/` 안의 SAP 원문 포함 정도.
- 이미 공개된 저장소와 과거 빌드 결과에 포함된 SAP 유래 자료의 처리(삭제 여부 등)는 이번에 다루지 않음.

## 부록: 이번 조사에서 한 요청

- 보낸 곳: npm 레지스트리(`npm view`, `npm pack`, `npm install`), GitHub API(`gh api`: `UI5/openui5`, `UI5/docs`, `SAP-docs/sapui5`).
- `ui5.sap.com` 으로는 요청하지 않았습니다. 비교에는 앞서 받아 둔 로컬 캐시를 읽기만 했습니다.
- 임시 작업 폴더는 `%LOCALAPPDATA%\Temp\oui5\` (저장소 밖). 이 문서 파일 외에 저장소 파일은 바꾸지 않았습니다.
