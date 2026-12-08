# ERP Lens

**SAP 개발을 처음 배우는 사람을 위한 한국어 설명 사이트.** 영어로만 된 SAPUI5 공식 API 자료를 한국어로 찾아보고, ABAP 기본 문법과 자주 쓰는 tcode(SAP 화면 명령)를 한곳에서 확인합니다.

**바로 써 보기: https://ui5-lens-ten.vercel.app/** (설치 없이 브라우저에서 열림)

> 화면은 컴퓨터의 라이트·다크 설정을 따라가고, 오른쪽 위 해·달 버튼으로 직접 바꿀 수 있습니다(컴퓨터와 같은 모드 버튼을 다시 누르면 컴퓨터 설정을 따릅니다). 학생 프로젝트입니다. 한국어 설명은 AI 가 만든 **초안**이라 틀릴 수 있고, 화면에 그 표시가 붙어 있습니다. 항목마다 공식 원문 링크가 있으니 확인하며 쓰세요.

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/screens/01-home-dark.png"><img alt="첫 화면" src="docs/assets/screens/01-home.png"></picture>

## 무엇을 할 수 있나

| 탭 | 하는 일 | 예 |
|---|---|---|
| **UI5** | 클래스·메서드 이름이나 "하고 싶은 일"로 API 를 찾고, 구조·사용 조건·예제를 한국어로 봅니다. UI5 31개 버전을 고를 수 있습니다 | `Table` 입력 → `sap.m.Table` 상세 |
| **UI5 · 개념 익히기** | MVC, 바인딩, Fragment, 라우팅 같은 개념 12개를 설명 속 링크와 백링크로 이어 읽습니다(AI 초안, 사람 검토 전) | `바인딩 종류` → 가는 링크·백링크 |
| **ABAP · 문법 사전** | ABAP 기본 문법 100개를 한 줄 설명, 예제, 주의점, 공식 링크로 봅니다 | `DATA`, `LOOP AT`, 내부 테이블 |
| **ABAP · 헷갈리는 짝** | `INTO TABLE` vs `APPENDING TABLE`, Domain vs Data Element처럼 비슷해서 헷갈리는 개념 15쌍을 나란히 놓은 표로 비교합니다 | `PARAMETERS` vs `SELECT-OPTIONS` |
| **ABAP · tcode 사전** | "테이블 보기" 같은 하고 싶은 일이나 `/nse38` 같은 명령으로 tcode 20개를 찾습니다 | `SE38`, `SE37`, `SE91` |

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/screens/03-detail-dark.png"><img alt="검색 결과와 상세" src="docs/assets/screens/03-detail.png"></picture>

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/screens/04-abap-syntax-dark.png"><img alt="ABAP 문법 사전" src="docs/assets/screens/04-abap-syntax.png"></picture>

## 어떻게 만들었나

기획 → TO DO → 설계(목업) → 코드 순서를 지키고, 단위 테스트(121개)와 브라우저 자동 시험(E2E 209개, 빌드 미리보기 기준)으로 확인합니다. 모두 무료 도구로 내 PC에서 돌리며 비용은 0원입니다.

- 코드를 고치려는 개발자용 안내(MVC, 흐름 다이어그램, 설계, 방향): [docs/developer-guide.md](docs/developer-guide.md)
- 설계·목업·개발 흐름 보기: [docs/development-process.md](docs/development-process.md)
- 테스트와 E2E를 왜, 어디서, 얼마에 쓰는지: [docs/testing.md](docs/testing.md)
- 요구사항·구조·설계서 전체: [docs/](docs/README.md)
- 보안 설계와 알려진 한계: [SECURITY.md](SECURITY.md)

---

## 개발자용: 실행과 구조

## 실행

```bash
npm install
npm run discover:versions   # ui5.sap.com 에 실제 호스팅된 버전 탐색 → data/versions.json (최초/갱신 시)
npm run fetch:api           # 전 버전 api.json 다운로드 (약 1GB 원본 → gzip 캐시 약 110MB, 이어받기 가능)
npm run fetch:topics        # 버전별 공식 문서 목차(약 140KB/버전). "공식 문서 목차" 화면이 쓴다 — 본문은 받지 않는다
npm run dev                 # 데이터 빌드(약 1~2분) + 개발 서버 http://localhost:5173
npm run build               # 데이터 빌드 + 타입 검사 + 단위 테스트 + 정적 배포물 dist/ (약 170MB)
npm run app                 # (데이터가 이미 있을 때) 빌드 후 미리보기 서버를 띄우고 브라우저를 자동으로 연다
```

Windows 에서는 `open-ui5-lens.cmd` 를 더블클릭해도 같은 일을 합니다.

원본 캐시는 OneDrive 동기화를 피해 `%LOCALAPPDATA%\ui5-lens-cache` 에 저장된다 (`UI5_LENS_CACHE` 환경변수로 변경).
일부 버전만 빠르게 빌드: `node scripts/build-data.mjs 1.120 1.71`

검색창 하나로 **이름**(`Table`, `sap.m.Table`, 한국어 별칭)과 **하고 싶은 일**(“댓글을 다는 기능”)을 모두 찾는다. “하고 싶은 일로 찾기”는 영어 이름 일치 → 직접 만든 용도별 추천표를 학습한 작은 분류기 → 공식 이름·설명과의 단어 일치 순서로 후보를 고른다. 이유를 함께 보여 주며, 검색할 때 외부 AI 를 호출하지 않는다.

추천 정확도: 정확도 수치는 앱의 “하고 싶은 일로 찾기” 화면에 공개한다(외부 AI 가 만든 새 질문으로 한 번만 측정한 값). 표에 없는 작업은 못 찾거나 엉뚱한 답을 낼 수 있어 “정확도가 낮은 실험적 기능”으로 표시한다.

```bash
node scripts/eval-recommend.mjs        # 이전 방식(단어 일치)의 dev / test / fresh 적중률
node scripts/eval-model.mjs            # 분류기 + 이름 앵커 평가(dev 질문). test 는 한 번만 측정하는 보호 장치가 있다
```

- 한국어→영어 용어 사전(`data/intents.json`)과 추천표(`data/recipes.json`)는 서비스가 작성한 것이며, 빌드 때 모든 영어 용어·정답 API 가 공식 자료에 실제로 있는지 검증한다.

검증:

```bash
npm run typecheck           # 앱 + 테스트 타입 검사
npm test                    # 도메인 단위 테스트(브라우저 불필요, 1초 이내)
npm run test:e2e            # (Edge + 서버 필요) 사용자 흐름 시험. 개발 서버 또는 vite preview 주소를 인자로
node scripts/test-sanitize.mjs   # (개발 서버 필요) HTML 정화기 공격 페이로드 30종. CI 에서도 자동 실행
npm run verify:examples     # 예제를 실제 UI5 1.154.0 에서 실행(인터넷 필요) → data/verification.json
npm run docs:mockups        # docs/mockups/screens.html → docs/assets/mockups/*.png (서버 불필요)
npm run docs:screens        # (개발 서버 필요) 실제 화면을 docs/assets/screens/ 에 캡처
```

## 버전 범위

- `versionoverview.json` 의 마이너 112개 중 **31개만 ui5.sap.com 에 호스팅**되어 있다 (1.38, 1.52, 1.71, 1.84, 1.96, 1.102, 1.108, 1.114, 1.120, 1.124, 1.129 … 1.154).
  서버에 없는 나머지 81개(예: 1.78, 1.100)는 받을 방법이 없다 — 회사 버전이 없으면 가장 가까운 버전을 고른다.
- 버전마다 라이브러리 약 60개, 고유 심볼은 전 버전 합쳐 5,137개.
- 버전을 바꾸면 검색 결과·상세·상속이 그 버전의 공식 자료로 바뀐다. 마지막 선택은 브라우저에 기억된다.
- 상세의 “버전·deprecated” 탭에 **심볼 × 버전 존재 여부 매트릭스**(있음/deprecated/없음)가 있다.

## 구조

화면(View) · 컨트롤러 · 도메인/모델을 나눴다. 도메인은 화면·네트워크를 모르는 순수 함수라 브라우저 없이 테스트한다.

| 경로 | 층 | 역할 |
|---|---|---|
| `scripts/*.mjs` | 데이터 파이프라인 | 호스팅된 버전 탐색, 전 버전 `api.json` 수집(출처 manifest), 정규화·한국어 층 검증·가용성 계산. 한국어 층이 없는 항목을 가리키면 **빌드 실패** |
| `data/ko/<API>.json` | 데이터 | 한국어 설명 층(출처·AI 여부·검토 상태·예제). 사실(타입·기본값 등)은 담지 않음 |
| `data/aliases.json`, `data/intents.json` | 데이터 | 한국어 별칭 / 기능 추천용 한국어→영어 용어 사전(빌드 때 공식 자료에 실제로 나오는지 검증) |
| `data/recipes.json`, `data/recipe-model.json`, `data/external/` | 데이터 | 용도별 추천표 / 작은 분류기 / 외부 AI 가 만든 학습·평가 질문과 측정 결과 |
| `data/mt/ko.jsonl` | 데이터 | 공식 설명 첫 문장의 AI 자동 번역 캐시(`node scripts/translate-descriptions.mjs`, Anthropic API 키 필요) |
| `data/abap/` | 데이터 | ABAP 기본 문법 사전과 공식 링크 목록(`node scripts/check-abap.mjs` 가 링크·필수 칸 점검) |
| `data/recommend-eval*.json`, `data/verification.json` | 데이터 | 추천 평가 질문과 결과 / 예제 실행 검증 기록 |
| `src/domain/` | **도메인** | `life`(버전별 존재·도입·제거 해석) · `members`(상속 병합·필터·시그니처) · `search` · `recommend` · `ko`(한국어 상태) · `snippets` · `example` · `text` |
| `src/data.ts`, `src/types.ts` | **모델(자료 접근)** | gzip 번들 로드·캐시, 타입 |
| `src/controller/` | **컨트롤러** | `route`(URL 해시 상태) · `useSearchController`(입력 디바운스·검색·추천·키보드·선택) · `useRec` |
| `src/App.tsx`, `src/shell/`, `src/detail/`, `src/Ask.tsx`, `src/ui.tsx` | **뷰** | 조립과 그리기만 한다. 상세는 탭별 파일(`Overview`, `MemberTab`, `Life`, `Versions`, `Examples` …) |
| `src/security/` | 보안 | `sanitize`(브라우저 HTML 정화) · `csp`(CSP 단일 출처) |
| `public/example-runner.html` | 보안 | 예제 실행 전용 문서(자체 CSP, sandbox iframe 안에서만 열림) |
| `public/_headers`, `vercel.json` | 보안 | 배포 호스트용 보안 헤더(값은 `test/csp.test.ts` 가 `csp.ts` 와 일치 검사) |
| `test/` | 테스트 | 도메인·보안 설정 단위 테스트(Node 내장 러너) |

## 데이터 원칙

- 이름·자료형·기본값·상속·deprecated·since 는 **공식 api.json 에서만** 온다.
- 한국어는 별도 층. 직접 정리한 설명(`data/ko`)이 없으면 자동 번역(`data/mt`)을 첫 문장만 보여 주고 “AI 번역” 배지를 붙인다. 첫 문장만이고 전체는 영어 원문이라는 안내는 툴팁과 상세 안내문에 있다. AI 가 직접 쓴 내용(한국어 설명 초안, 개념, ABAP)은 “AI 초안 · 사람이 검토하지 않음”으로 따로 표시한다. 항목마다 `kind`(official = 공식 문장 옮김 / service = 서비스 작성), AI 여부, 검토 상태를 가진다.
- 한국어는 기준 버전(1.154)에서 대조한다. 선택한 버전의 원문 해시가 기준과 다르면 **“원문과 다름 · 재검토 필요”** 로 표시한다.
  - 대조를 마친 뒤: `npm run ko:stamp -- sap.m.Table`
  - 사람이 검토했으면 해당 파일의 `provenance.review` 를 `"reviewed"` 로 바꾼다.
- 호출 형태(`o….setX()` 등)는 공식 메타데이터로 기계 생성한 것이며 “실행 검증 안 함”으로 표시한다. 실행 검증된 예제는 `data/ko` 의 `examples` 뿐이다.

## 고지

- ERP Lens(이전 이름 UI5 Lens, SAP Lens) 는 SAP 와 무관한 학생 프로젝트이며, SAP 가 보증하거나 후원하지 않습니다. SAP, SAPUI5, OpenUI5 는 SAP SE 의 상표입니다.
- 화면의 API 구조·영문 설명은 ui5.sap.com 이 공개한 `api.json` 에서 가져옵니다(이 저장소에는 그 원본을 담지 않고, `npm run fetch:api` 로 직접 받습니다). 원본의 저작권과 이용 조건은 SAP 에 있습니다. 이 저장소의 자동 번역 캐시(`data/mt`)는 그 설명의 번역본이고, 배포되는 빌드 결과에도 공식 자료 내용이 들어 있습니다. SAP 의 이용 조건을 아직 확인하지 못했으니, 문제가 있으면 알려 주세요(바로 조치하겠습니다).
- 한국어 설명과 ABAP 사전은 AI 가 작성한 초안이며 사람이 검토하지 않았습니다. 틀릴 수 있으니 항목마다 있는 공식 원문 링크로 확인하세요.
- 예제는 데이터 파일(`data/ko`)에 있는 코드만 격리된 iframe(`sandbox="allow-scripts"`)의 전용 문서에서 실행합니다. 보안 설계와 알려진 한계는 `SECURITY.md` 를 보세요.
- 코드 라이선스는 아직 정하지 않았습니다(라이선스 파일이 없으면 기본적으로 모든 권리가 작성자에게 있습니다).

