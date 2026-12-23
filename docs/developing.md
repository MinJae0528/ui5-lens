# ERP Lens 개발자 안내: 실행과 구조

README 에서 옮긴 절입니다(내용은 그대로, 문서 안 상대 링크만 이 폴더 기준으로 고침). [README로 돌아가기](../README.md)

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
node scripts/eval-split.mjs [--fails]  # 새 평가 세트를 개선용/보류용으로 나눠 상위 1·3·5·8 적중률(--fails 는 개선용 실패만 출력)
node scripts/eval-model.mjs            # 분류기 + 이름 앵커 평가(dev 질문). test 는 한 번만 측정하는 보호 장치가 있다
```

한국어와 영어를 짝지은 용어 사전(`data/intents.json`)과 추천표(`data/recipes.json`)는 서비스가 작성한 것이며, 빌드 때 모든 영어 용어·정답 API 가 공식 자료에 실제로 있는지 검증합니다.

### 버전 범위

- `versionoverview.json` 의 마이너 112개 중 **31개만 ui5.sap.com 에 호스팅**되어 있습니다(1.38, 1.52, 1.71, 1.84, 1.96, 1.102, 1.108, 1.114, 1.120, 1.124, 1.129 … 1.154). 서버에 없는 나머지 81개(예: 1.78, 1.100)는 받을 방법이 없습니다.
- 1.154 는 라이브러리 61개입니다(`public/data/v/1.154/meta.json`). 고유 심볼은 전 버전 합쳐 5,137개(2026-12 이전 기록, 이번에 다시 세지 않음).
- 버전을 바꾸면 검색 결과·상세·상속이 그 버전의 공식 자료로 바뀝니다. 마지막 선택은 브라우저에 기억됩니다.
- 상세의 "버전·deprecated" 탭에 **심볼 × 버전 존재 여부 표**(있음/deprecated/없음)가 있습니다.

### 구조

화면(View) · 컨트롤러 · 도메인/모델을 나눴습니다. 도메인은 화면·네트워크를 모르는 순수 함수라 브라우저 없이 테스트합니다. 이 앱은 React 라서 교과서 MVC 와 다릅니다. 일부 화면 파일(`App.tsx`, `detail/Detail.tsx`, `shell/Abap.tsx` 등)이 자료 로딩도 직접 합니다. 정확한 대응과 어긋난 곳은 [개발자 안내서 2장](developer-guide.md)을 보세요.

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
