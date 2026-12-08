# 2단계 통합안: 코드 구조·UI 독립 검토 3건 비교 (제안만, 코드 변경 없음)

작성 2026-12-09 · 상태: **사용자 검토 대기** · 화면 변경은 목업으로만 제안한다.

## 0. 어떻게 만들었나

| 검토자 | 실행 | 원문 | 소요 |
|---|---|---|---|
| Claude | `claude -p --model sonnet`, 읽기 도구만(Read·Glob·Grep) | [claude-review.md](claude-review.md) | 170초 |
| Codex | `codex exec -s read-only`, 캡처 5장 첨부 | [codex-review.md](codex-review.md) | 303초 |
| Gemini | `agy --model gemini-4-hydrogen-high`, 파일 읽기 권한만 | [gemini-review.md](gemini-review.md) | 490초 |

- 세 모델은 같은 지시문([prompt.md](prompt.md))을 받고 서로의 결과를 보지 않았다.
- 화면 캡처는 이번에 새로 찍은 실제 앱 화면 10장이다([screens/](screens/)). Codex 는 이미지로 첨부했고, Claude·Gemini 는 파일로 열 수 있게 했다. Claude·Gemini 가 실제로 이미지를 열었는지는 **확인 못 함**(원문에 캡처 이름을 인용한 것으로 보아 열었을 가능성은 있음).
- 원문 파일 이름에 `-review` 를 붙였다. Windows 는 대소문자를 구분하지 않아 `claude.md` 가 Claude Code 의 지시 파일(`CLAUDE.md`)로 읽혔기 때문이다.
- Gemini 는 이 검토 뒤 사용량 한도(약 7일 뒤 리셋)에 걸렸다. 그래서 1단계 결과를 화면에 어떻게 보여 줄지에 대한 의견은 1단계 결과를 보기 전에 쓴 세 원문(각 7절)을 그대로 비교했다.
- 아래 "확인함" 표시는 내가 파일이나 공식 원문으로 직접 다시 본 것이고, 나머지는 검토자의 주장을 옮긴 것이다.

## 1. 우선순위 (기말 시연 경로 = 첫 화면 → 검색 → 상세 → ABAP 문법·tcode → 교차 검증 배지)

| 순위 | 제안 | 누가 지적 | 시연 영향 | 작업량 | 목업 |
|---|---|---|---|---|---|
| 1 | 교차 검증 결과를 빌드 때 합쳐 **문장별 상태만** 공개 데이터에 싣기 | 3/3 | 있음 | M (Codex 는 L) | [m0-badge-real.html](mockups/m0-badge-real.html) |
| 2 | 신뢰 표시 **색·문구 정리** (초록·주황 의미 충돌 해소, UI5·ABAP 문구 통일) | Claude·Gemini | 있음 | S | [m1-trust-colors.html](mockups/m1-trust-colors.html) |
| 3 | **다크 모드 대비**: 선택 배지·순위 숫자 `#fff` → `var(--on-accent)` | 3/3 | 있음 | S | [m2-dark-contrast.html](mockups/m2-dark-contrast.html) |
| 4 | 상세 **탭 넘침 표시 + 키보드 이동** | 3/3 | 있음 | S | [m3-detail-tabs.html](mockups/m3-detail-tabs.html) |
| 5 | **첫 로딩 줄이기**: 버전 가용성 표 지연 로딩, index 중복 다운로드 제거, ABAP 진입 분리 | 3/3 | 있음 | M | 없음(화면 변화 없음) |
| 6 | 검색 결과 **ARIA 구조** 정리 (listbox 2개, option 안 버튼) | Codex·Gemini | 있음(낭독기) | M | 없음 |
| 7 | 뜻이 **툴팁에만** 있는 표시를 보이는 글자로 ("한" 칩, 배지 설명) | Claude·Gemini | 있음 | S | m1 에 포함 |
| 8 | **부분 빌드**(`build-data.mjs <버전>`)의 가용성·해시 병합 오류 가능성 | Codex·Gemini | 없음 | M~L | 없음 |
| 9 | **CI 에 데이터 검사** 추가 (공식 캐시 없이 도는 것부터) | Claude·Codex | 없음 | M | 없음 |
| 10 | 검색 결과 화면: ABAP 안내 한 줄로 접기, 오른쪽 빈 칸에 "고르세요" 안내 | Codex(안내), Claude(오른쪽 칸) | 있음 | S | [m4-search-results.html](mockups/m4-search-results.html) |

작업량: S = 파일 1~2개 국소 수정(반나절 이하, 추정), M = 여러 파일 + 회귀 확인(1~2일, 추정), L = 데이터 형식·파이프라인 변경(3일 이상, 추정).

## 2. 공통 지적 (2개 이상 모델 일치)

### 2-1. 교차 검증 결과 연결 (3/3) → 1순위

- **Claude #3**: `data/verification.json` 을 이미 `build-data.mjs` 가 합치는 것처럼, 리뷰 결과도 빌드 때 합쳐 상태만 내보내라. 검토자 원문과 `fix` 제안은 공개 데이터에서 빼라.
- **Gemini #3**: 같은 방식. 해시가 다르면 `draft` 로 강등.
- **Codex #1**: 판정 함수·근거 해시·무효화 규칙부터 확정하라. 작업량을 L 로 봄.
- **판단**: 방식은 셋이 같다. 작업량 차이(M 대 L)는 Codex 가 "필드 단위 해시"까지 포함해 본 차이다. 1단계 결과 파일이 이미 `textHash`·`officialHash`·`status` 를 갖고 있어(results/ 참고), 화면 연결만이면 M, 필드 단위 공식 해시(아래 3-1)까지면 L 로 본다.
- **목록 카드도 같이**: Claude 는 목록 카드(`Card.tsx:23-25`)가 index 의 `kz`/`ku` 를 쓰므로, index 에도 상태를 넣어야 목록은 "AI 초안", 상세는 "교차 검증됨" 으로 어긋나는 일이 없다고 지적했다.
- **`fix` 제안은 화면에 싣지 않는다** (Claude 7-6절). 공식 근거로 확인되지 않은 대체 문장이 정답처럼 보일 수 있다. 그래서 [m0](mockups/m0-badge-real.html) 에는 고칠 문장 제안을 넣지 않았다. 설계 단계 목업 A 의 "제안 문장" 줄은 빼는 것을 권한다.

### 2-2. 신뢰 표시 색·문구 (Claude·Gemini) → 2순위

- 확인함: 지금 주황(`b-svc`)이 "ERP Lens가 씀 (공식 아님)"(`src/ui.tsx:68`)에 쓰이고, 목업 A 는 같은 주황을 "확인 필요"에 쓴다. 초록은 "공식 문서에 명시"(`src/ui.tsx:67`)와 "교차 검증됨"에 겹친다.
- 확인함: 같은 뜻이 UI5 는 "한국어 · AI 초안 · 사람이 검토하지 않음", ABAP 은 "AI 초안 · 사람 검토 안 함 · 실행 안 해 봄"(`src/shell/Abap.tsx:165`)으로 다르다.
- 제안: 상태 색 3개는 교차 검증 상태에만 쓰고, 출처 표시("ERP Lens가 씀", "공식 문서에 명시")는 회색 테두리로 낮춘다. 색만으로 구분하지 않게 ✓ · ! 기호를 함께 쓴다. 문구는 모듈 하나(예: `src/domain/provenance.ts`)로 모은다.
- "사람 검토 완료" 문구(`src/ui.tsx:53`)는 실제 사람 검토가 없는 동안 교차 검증과 같은 화면에 나오지 않게 한다.

### 2-3. 다크 모드 대비 (3/3) → 3순위

- 확인함: `src/styles.css:65` `.b-sel { background: var(--accent); color: #fff }`, `:150`·`:173` `.rank { … color: #fff }`.
- 계산(내가 직접): 다크 `--accent` #6fb0ff 위 흰 글자 대비 약 **2.3:1**, `--on-accent` #0a1220 이면 약 **8.3:1**. WCAG AA 일반 글자 기준은 4.5:1.
- 바꿀 곳 3군데, 토큰은 이미 있다.

### 2-4. 상세 탭 (3/3) → 4순위

- 확인함: `src/detail/Detail.tsx:130` 의 탭 버튼은 `role="tab"` 과 `aria-selected` 만 있고 `tabIndex`·화살표 키가 없다. `ProductTabs.tsx` 는 이미 화살표 키 방식이다.
- 03-detail 캡처에서 탭 줄 오른쪽이 "이벤트 Even" 에서 잘린다(Claude, Gemini, Codex 모두 언급). 넘침 표시(흐림)는 좁은 화면에만 있다(`styles.css:300`).

### 2-5. 첫 로딩 (3/3) → 5순위

- 확인함: `src/data.ts:33` 의 `loadGlobal` 이 `availability.json` 을 받을 때까지 첫 화면이 기다린다. 이 표는 상세의 버전 표시에만 쓰인다(Claude 주장, 사용처는 내가 다 따라가 보지 않음).
- Claude·Gemini: `loadHybrid`(`data.ts:203`)가 index 를 다시 받는다. Codex·Gemini: ABAP 화면 진입도 UI5 데이터 로딩을 기다린다.
- **크기·시간은 셋 다 측정하지 않았고 나도 측정하지 않았다.** 착수 전에 브라우저 개발자 도구로 첫 화면 전송량부터 재는 것을 권한다(Codex #9).

### 2-6. 그 밖의 2개 모델 일치

- **검색 ARIA**(Codex #5, Gemini #8): 결과 목록 `listbox` 가 2개이고 `option` 안에 버튼이 있다는 지적. 낭독기 사용자에게 영향. 화면 변화 없음.
- **툴팁 의존**(Claude #7, Gemini #5): "자주 쓰는 API" 칩의 "한"(`src/shell/Landing.tsx:47`)은 뜻이 `title` 에만 있다(확인함). m1 목업에 "한국어" 배지로 바꾼 모양을 넣었다.
- **부분 빌드 병합**(Codex #2, Gemini #10): 확인함 `scripts/build-data.mjs:19-22, 284-305` 에서 버전을 일부만 빌드하면 기존 `availability.json`·샤드를 읽어 섞는다. 시험이 없다. 평소 `npm run dev` 는 전체 빌드라 시연 경로에는 영향 없음.
- **CI 데이터 검사**(Claude #10, Codex #3): CI 가 `vite build` 만 돌리고 데이터 검증(`build:data`)은 돌리지 않는다는 지적(`docs/testing.md` 에도 적혀 있다고 함, 내가 해당 줄은 다시 보지 않음).

## 3. 한 모델만 지적한 것

| 지적 | 모델 | 내가 확인한 것 | 판단 |
|---|---|---|---|
| 필드 단위 공식 해시: 지금 `officialHash` 는 API 문서 **전체** 해시라, 메서드 하나 설명이 바뀌어도 그 API 의 한국어 문장 **전부**가 재검증 대상이 된다 | Claude | `build-data.mjs:149` `out.officialHash = sha({...out})` 확인함 | 1순위 작업과 같이 하면 좋음(L 쪽) |
| 평문 정규화 규칙이 4개라 인용 대조 결과가 갈릴 수 있다 | Claude | `build-data.mjs:49,54`, `mt-unit.mjs:8` 존재 확인함 | 1단계 대조는 별도 정규화를 썼음. 화면 연결 때 하나로 모으기 권장 |
| 예제 실행 페이지가 deprecated `attachInit` 사용 | Gemini | 확인함: `public/example-runner.html:36` 이 `sap.ui.getCore().attachInit` 사용. 공식 api.json 1.154: `attachInit` 은 **1.118부터 deprecated, "Please use Core.ready instead"** ([sap.ui.core.Core](https://ui5.sap.com/1.154.0/#/api/sap.ui.core.Core)) | S. 지금도 동작은 함. 예제 실행이 시연에 들어가면 우선순위 올릴 것 |
| 기능 추천 색인을 타이핑마다 다시 만든다 | Gemini | 부분 확인: `useMemberRec.ts:17` 의 의존성은 `[rows, enabled]` 이고, `enabled` 는 `featureOn = mode==='feature' && !pending && …`(`useSearchController.ts:65`). 입력 중에는 `pending` 이 참이라 꺼졌다가 멈추면 다시 켜지므로, **글자마다가 아니라 검색할 때마다** 다시 만든다 | S. 체감 시간은 측정 안 함 |
| 수집 캐시 체크섬·중단 복구 | Codex | 안 봄 | 시연 영향 없음, 낮음 |
| 예제 통과 기록을 코드 해시와 묶기 | Codex | 안 봄 | 낮음 |
| `Landing` 을 넓은·좁은 화면용으로 두 번 그림 | Claude | `App.tsx:186,255` 는 안 봄 | 낮음 |
| `scripts/ko-brief-spec*.mjs` 9개가 사실상 데이터 | Claude | 파일 9개 존재 확인함 | 정리 대상, 낮음 |
| ABAP 화면 검색창·선택 카드 스타일이 UI5 와 다름 | Gemini | 안 봄 | m1 정리 때 같이 보기 |

## 4. 서로 다른 의견

- **배지 근거를 어디에 보여 줄까**: Claude 는 멤버 행 전체가 `<button>` 이라(`MemberTab.tsx:50-59`) 배지는 누를 수 없는 글자로 두고, 근거(인용·모델별 판정)는 펼친 설명 안 `<details>` 에 두라고 한다. Gemini 는 "집계 + 문장 상세 접이식"을 제안한다. 둘은 충돌하지 않는다. **Claude 안을 따른다**: 버튼 안에 버튼을 넣으면 키보드·낭독기에서 문제가 생긴다.
- **작업량**: 교차 검증 연결을 Codex 는 L, Claude·Gemini 는 M. 2-1 의 판단대로 범위에 따라 다르다.
- **상태 규칙의 모호함**(Claude 7-1): 설계서에서 "엇갈림 → 확인 필요" 와 "correct 1개 → AI 초안" 이 겹쳤다. 1단계 실행 때 이렇게 정했다. "틀림 있음 → 확인 필요 / 맞음 2+ · 인용 확인 · 작성자 아닌 모델 1+ → 교차 검증됨 / 검토자 1개만 결과 → AI 초안 / 그 밖(엇갈림, 모두 근거 없음, 인용 대조 실패) → 확인 필요". 사용자 조건 "근거 없음 → 확인 필요" 를 따른 것이다.

## 5. 1단계 결과를 화면에 보여 주는 방법 (세 의견 종합)

1. 배지 A안(사용자 선택)을 문장 끝에 붙이고, 뜻은 보이는 범례 한 줄로 둔다(툴팁만으로 두지 않음).
2. 파일 단위 안내 한 줄: "AI 모델 2개(Claude·Codex)가 공식 문서와 대조 · 사람 검토 아님 · 이 API 문장 N개 중 K개 교차 검증됨". Gemini 결과가 붙기 전에는 "3개 모델"이라고 쓰지 않는다.
3. 근거(공식 URL·인용·모델별 판정)는 펼친 설명 안 `<details>` 에 둔다.
4. `fix` 제안은 화면에 싣지 않고 docs/ 보고서에만 둔다.
5. `textHash`·`officialHash` 가 달라지면 "원문이 바뀌어 다시 검증 전" 이라고 구분해 보여 준다.

실제 결과 문장으로 만든 목업: [m0-badge-real.html](mockups/m0-badge-real.html).

## 6. 확인한 것 / 못 한 것

**확인함**: 위 표에 "확인함" 으로 적은 파일·줄, `attachInit` deprecated(공식 api.json 1.154), 다크 대비 계산, 목업 렌더링(PNG 캡처).

**못 함**: 번들 크기·첫 화면 전송량·로딩 시간 측정, Claude·Gemini 가 캡처 이미지를 실제로 열었는지, Codex·Gemini 단독 지적 일부(표의 "안 봄"), 접근성 실제 낭독기 시험.
