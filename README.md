# ERP Lens

**바로 써 보기: https://ui5-lens-ten.vercel.app/** (설치 없이 브라우저에서 열림)

**SAP 개발을 처음 배우는 학생이 영어 공식 문서에서 길을 잃지 않게 돕는 한국어 사전입니다.** SAPUI5 공식 API 를 한국어로 찾아보고, ABAP 기본 문법과 자주 쓰는 tcode(SAP 화면 명령)를 한곳에서 확인합니다. SAP 와 무관한 학생 프로젝트입니다.

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/screens/01-home-dark.png"><img alt="첫 화면" src="docs/assets/screens/01-home.png"></picture>

## 목차

[누가 왜 쓰나](#누가-왜-쓰나) · [무엇을 할 수 있나](#무엇을-할-수-있나) · [바로 써 보는 법](#바로-써-보는-법) · [믿을 수 있게 만든 장치](#믿을-수-있게-만든-장치) · [자동 갱신 흐름](#자동-갱신-흐름) · [한계](#한계) · [문서 안내](#문서-안내) · [개발자라면](#개발자라면) · [고지](#고지)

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
| **UI5** | 클래스·메서드 이름이나 "하고 싶은 일"로 API 를 찾고, 구조·사용 조건·예제를 봅니다. 버전을 골라 그 버전의 공식 자료로 바꿔 봅니다 | UI5 20개 버전(1.130~1.154), 1.154 기준 검색 대상 1,906개·메서드/속성 등 멤버 24,394개·한국어 상세 96개 | `Table` 입력 후 `sap.m.Table` 상세 |
| **UI5 · 개념 익히기** | MVC, 바인딩, Fragment, 라우팅 같은 개념을 설명 속 링크와 백링크로 이어 읽습니다 | 개념 12개 | `바인딩 종류` |
| **ABAP · 문법 사전** | 한 줄 설명, 예제, 주의점, 공식 링크로 봅니다 | 문법 100개 | `DATA`, `LOOP AT` |
| **ABAP · 헷갈리는 짝** | 비슷해서 헷갈리는 개념을 나란히 놓은 표로 비교합니다 | 15쌍 | `PARAMETERS` vs `SELECT-OPTIONS` |
| **ABAP · tcode 사전** | "테이블 보기" 같은 하고 싶은 일이나 `/nse38` 같은 명령으로 찾습니다 | tcode 20개 | `SE38`, `SE37`, `SE91` |

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/screens/03-detail-dark.png"><img alt="검색 결과와 상세" src="docs/assets/screens/03-detail.png"></picture>

핵심 기능 세 가지:

1. **찾는 방법이 두 가지입니다.** **UI5** 탭에는 찾는 방법을 고르는 탭 줄이 있고, 첫 탭 **이름으로 찾기** 화면은 "이름을 알면 바로 찾기"입니다(안내: "클래스 이름이나 메서드·속성·이벤트 이름을 적으면 …"). 두 번째 탭 **하고 싶은 일로 찾기** 화면은 "무엇을 만들고 싶으세요?"로 시작하고, 검색창에 "하고 싶은 일 (예: 댓글 달기, 날짜 고르기)"처럼 문장을 입력합니다. 후보는 영어 이름 일치, 용도별 추천표를 학습한 작은 분류기, 공식 이름·설명과의 단어 일치 순서로 고르고, 후보마다 "추천한 이유"를 보여 줍니다. 화면에 "생성형 AI 아님"이라고 표시하며, 검색할 때 외부 AI 를 부르지 않습니다.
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
| 자동 시험 | 단위 테스트 167개(2026-12-24 `npm test` 로 직접 실행, 전부 통과), 브라우저 자동 시험 E2E 283개(2026-12-24 개발 기록 기준, 이번에 다시 돌리지 않음, 내 PC 에서만 실행) | [docs/testing.md](docs/testing.md) |
| CI | 코드를 올릴 때마다 타입 검사, 단위 테스트, 빌드, HTML 정화기 공격 시험(페이로드 30종, 개발 서버와 빌드 결과 두 번), `npm audit`(높음 이상이면 실패) | `.github/workflows/ci.yml` |
| 예제 실행 검증 | 검증된 예제는 실제 UI5 1.154.0 에서 실행해 기록합니다. 기계가 만든 호출 형태는 "실행 검증 안 함"으로 표시합니다 | `npm run verify:examples` |

## 자동 갱신 흐름

두 가지가 다릅니다. 하나는 배포마다 하는 일이고, 다른 하나는 아직 켜지 않은 설계입니다.

**1. 배포 때 외부에서 아무것도 받지 않고, 저장소 안의 파일만으로 빌드합니다.** API 자료(`data/openui5/`)는 OpenUI5 의 npm 패키지에서 개발자 PC 에서 한 번 만들어 저장소에 넣어 둔 것입니다(`npm run gen:openui5`, 한 버전에 몇 분 걸림). 배포 호스트(Vercel)의 Build Command 는 지금까지 `npm run fetch:api && npm run fetch:topics && npm run build` 였고(이 값은 `vercel.json` 에 없어 저장소만으로는 확인되지 않습니다, [개발자 안내서 4.6](docs/developer-guide.md)), 앞의 두 명령은 이제 "더 이상 받지 않는다"는 안내만 출력하고 성공 종료합니다. 그래서 옛 Build Command 로도, `npm run build` 만으로도 배포됩니다.

| 단계 | 하는 일 |
| --- | --- |
| `fetch:api` | (이전 이름 유지) 안내만 출력하고 성공 종료. 외부에서 받지 않음 |
| `fetch:topics` | (이전 이름 유지) 안내만 출력하고 성공 종료. 문서 목차는 `node scripts/gen-topics-sapui5.mjs <SAP-docs/sapui5 폴더> 1.154` 로 한 번 만들어 `data/openui5/1.154/topics.index.json.gz` 로 커밋해 둠(CC BY 4.0, NOTICE 참고, 최신 문서 기준 하나뿐). 목차 자료가 없는 버전에서는 "공식 문서 목차" 방식이 숨겨짐 |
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

| 한계 | 현재 상태 |
| --- | --- |
| **하고 싶은 일로 찾기 정확도** | 개선에 쓰지 않은 새 질문에서 상위 3개 안에 정답이 있는 비율: 컨트롤 **63%**(120개 중 75개), 메서드·이벤트 **35%**(79개 중 28개)(2026-12-14, `node scripts/eval-holdout.mjs`). 질문과 정답은 다른 AI 가 만들었습니다. 표에 없는 작업은 못 찾거나 엉뚱한 답을 낼 수 있어 화면에 "정확도가 낮은 실험적 기능"으로 표시합니다 |
| **사람 검토** | 한국어 상세 96개 중 "사람 검토 완료" 표시는 0개(1.154 빌드, 2026-12-15). 모든 한국어 설명은 AI 가 쓰거나 옮긴 것이니 항목마다 있는 공식 원문 링크로 대조하세요 |
| **한국어 범위** | 한국어 상세는 96개 항목뿐입니다. 나머지 1,810개(1.154 검색 대상 1,906개 중)는 영어 원문과 AI 번역 첫 문장입니다 |
| **버전** | 20개 마이너(1.130, 1.133, 1.135, 1.136, 1.139~1.154)만 됩니다. 이 목록은 이전에 ui5.sap.com 에 호스팅돼 있던 버전 목록()에서 1.130 이상만 고른 것입니다. OpenUI5 npm 패키지에서 `api.json` 을 만들 수 있었던 버전이며, 1.120 이하는 같은 방법으로 만들어지지 않아 뺐습니다. 한국어는 1.154 기준으로 대조합니다 |
| **OpenUI5 범위와 SAPUI5 전용 라이브러리** | API 자료는 OpenUI5(Apache-2.0)의 npm 패키지에서 만든 것이라 **OpenUI5 에 없는 SAPUI5 전용 라이브러리(`sap.ushell`, `sap.suite`, `sap.fe`, `sap.gantt`, `sap.ui.comp`, `sap.viz` 등)는 빠져 있습니다**(1.154 기준 공개 심볼 약 46% 가 SAPUI5 전용이었음). 배포 때 SAP 사이트에서 자료를 자동으로 받지 않습니다. 다만 예제 실행 화면은 방문자의 브라우저가 ui5.sap.com 에서 UI5 런타임을 불러오고, 기존 한국어 설명(`data/ko`)은 이전에 ui5.sap.com 자료를 바탕으로 쓴 것입니다. 법적으로 충족하는지는 판단하지 않았습니다([자료 출처와 이용 조건](docs/data-sources-and-terms.md), 법률 자문 아님) |
| **예제** | 데이터 파일의 예제만 실행됩니다. 예제 실행은 ui5.sap.com 의 UI5 CDN 에서 스크립트를 SRI 없이 불러옵니다([SECURITY.md](SECURITY.md)) |
| **시험 범위** | E2E(화면 전체 시험 약 290개)는 CI 에서도 Chrome 으로 돌아갑니다(2026-12-29 부터, 실제 자료로 빌드한 결과물 기준). 배포 서버의 보안 헤더는 2026-12-24 에 `/` 와 `/example-runner.html` 을, 2026-12-29 에 운영(https://ui5-lens-ten.vercel.app)에서 `curl -I` 로 `/`, `/nope`, `/example-runner.html`, `/data/versions.json` 을 확인했습니다: X-Content-Type-Options·Referrer-Policy·Permissions-Policy 는 네 경로 모두, 예제 러너는 Referrer-Policy 가 no-referrer 로 유지, CSP·X-Frame-Options 는 `/` 에만(러너는 전용 CSP) |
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

## 개발자라면

실행·검증·구조는 [docs/developing.md](docs/developing.md) 에 있습니다.

## 고지

- ERP Lens(이전 이름 UI5 Lens, SAP Lens) 는 SAP 와 무관한 학생 프로젝트이며, SAP 가 보증하거나 후원하지 않습니다. SAP, SAPUI5, OpenUI5 는 SAP SE 의 상표입니다.
- 화면의 API 구조·영문 설명은 OpenUI5(Apache License 2.0, https://github.com/UI5/openui5)의 npm 패키지(`@openui5/*`)에서 `ui5 build jsdoc` 으로 만든 `api.json` 입니다. 결과 파일은 `data/openui5/` 에 있고, 라이선스 고지는 [NOTICE](NOTICE) 와 `LICENSES/Apache-2.0.txt` 에 있습니다. OpenUI5 에 없는 SAPUI5 전용 라이브러리는 담지 않았습니다. 배포 때 ui5.sap.com 에서 자료를 받지 않습니다. 이 저장소의 자동 번역 캐시(`data/mt`)는 OpenUI5 설명 첫 문장의 번역이고, 한국어 설명(`data/ko`)은 이전에 ui5.sap.com 의 자료를 바탕으로 AI 가 쓴 것입니다. 이용 조건 확인 현황과 못 한 것은 [자료 출처와 이용 조건](docs/data-sources-and-terms.md) 에 있습니다(법률 자문 아님). 문제가 있으면 알려 주세요(바로 조치하겠습니다).
- 한국어 설명과 ABAP 사전은 AI 가 작성했습니다. 틀릴 수 있으니 항목마다 있는 공식 원문 링크로 확인하세요.
- 예제는 데이터 파일(`data/ko`)에 있는 코드만 격리된 iframe(`sandbox="allow-scripts"`)의 전용 문서에서 실행합니다. 보안 설계와 알려진 한계는 [SECURITY.md](SECURITY.md) 를 보세요.
- 코드 라이선스는 아직 정하지 않았습니다(라이선스 파일이 없으면 기본적으로 모든 권리가 작성자에게 있습니다).
