# 개발 변경 기록

## 2026-12-09 · 교차 검증: 틀린 설명 6건을 공식 원문의 AI 번역으로 교체

- 무엇을: 새 스크립트 `scripts/apply-official-fixes.mjs` 가 리뷰 결과(`docs/cross-check/results/**/*.review.json`)에서 조건을 모두 만족하는 문장만 골라, 공식 원문 범위를 AI 가 번역한 문장으로 바꾼다. 이번 교체: UI5 API 설명 5건(`sap.m.Dialog` beginButton, `sap.m.StepInput` largerStep, `sap.m.Title` titleStyle, `sap.ui.core.mvc.Controller` onInit·onExit), recipes 1건(`date-get` → `DatePicker#getValue`).
- 조건: 모델 2개 이상 "틀림" + 인용이 공식 근거 원문(`cross-check-run/evidence.json`)에 문자열로 있음(merge.mjs 와 같은 정규화) + 공식 도메인 + 데이터 문장이 리뷰한 문장과 같음 + 번역 뜻 검사(Codex) "same". 한 모델만 틀림 22건(ABAP 12, UI5 5, recipes 1, 개념 2, 번역 2)은 바꾸지 않고 `results/official-fixes.json` 의 `notReplaced` 에 남겼다.
- 번역 범위: api.json 근거는 멤버 설명 처음부터 인용이 끝나는 문장까지(첫 문장이 정의라서), 그 밖은 인용을 문장 경계까지 넓힌 범위. 번역문은 `results/official-fix-translations.json` 에 영어 범위와 함께 두고, 영어 범위가 글자 그대로 같을 때만 적용한다.
- 데이터: 바뀐 문자열 옆에 `<필드>Official`(`textOfficial`, `whyOfficial`) 근거 필드(영어 원문, 공식 URL, api.json 원 주소, 번역 모델, Codex 검사 결과). 화면 코드는 바꾸지 않았다.
- 해시: 리뷰 항목의 `text`·`textHash` 를 새 문장으로 갱신하고 `status: "ai-translation"`, 옛 문장·옛 판정은 `replacedFrom` 에 보관. `basedOn.officialHash` 는 공식 원문이 바뀌지 않았으므로 그대로(빌드된 1.154 해시와 4파일 모두 같음을 확인).
- 다시 돌리기: 같은 입력이면 결과가 같다(두 번째 실행 diff 0 확인). merge.mjs 를 옛 items.json 으로 다시 돌려 리뷰 파일이 옛 문장으로 돌아가도 데이터는 그대로 두고 표시만 다시 붙인다(확인함). Codex 판정이 새로 끝나면 번역을 `official-fix-translations.json` 에 넣고 `--codex-check` 후 다시 실행한다.
- 시험: typecheck, 단위 122, 빌드(데이터 점검 포함), E2E 221, ABAP·개념 데이터 점검, 정화기 시험 통과.
- 실행한 SQL: 없음.

## 2026-12-08 · 보안 1차 점검 반영: 예제 실행 페이지 출처 검사, 정화기 시험 CI 자동화

- 무엇을: (1) `public/example-runner.html` 이 부모 창 검사에 더해 보낸 쪽 출처(`e.origin === location.origin`)도 확인한다. (2) CI 에 개발 서버 + `scripts/test-sanitize.mjs`(공격 페이로드 30종) 단계를 추가하고, 브라우저 채널을 `BROWSER_CHANNEL` 로 바꿀 수 있게 했다(CI 는 chrome).
- 왜: 보안 1차 점검(`docs/security/2026-12-08-review.md`)의 낮음 1·3. 끼워 넣기 차단이 응답 헤더(frame-ancestors)에만 있어, 헤더가 없는 호스트·로컬 미리보기에서는 다른 사이트가 러너에 코드를 보낼 수 있었다. 정화기 시험은 손으로만 돌렸다.
- 확인: sandbox iframe 안에서도 `location.origin` 은 앱 출처라 앱의 예제 실행은 그대로 된다(E2E). 검사를 뺀 러너로 대조하면 다른 출처의 코드가 실행됐고, 넣으면 무시됐다.
- 시험: E2E 에 "다른 출처가 끼워 넣고 보낸 코드는 무시" 1개(같은 PC 다른 포트 서버로 시험), 단위 시험에 러너 검사 문자열 확인 1개 추가. vite preview 헤더는 바꾸지 않았다(러너 검사로 충분, 시험이 출처 검사를 직접 보게 하려고).
- 실행한 SQL: 없음.

## 2026-12-08 · 피드백 반영 UI 수정: ↗ 삭제, 휴대폰 폭 본문 잘림 수정

- 무엇을: 눈에 보이는 ↗ 를 모두 삭제(묶음 이름 "공식 사이트"·"공식 문서" 의 것 포함, 멤버 탭의 "공식 설명 전체 ↗" 포함). 새 탭 안내는 `.sr-only` 숨김 글자 "(새 탭에서 열림)", 묶음 aria-label, 일부 링크 title 로만 남김. 보이는 "(새 탭)" 글자도 숨김 글자로 바꿈.
- 왜: 사용자 요청.
- 버그 원인(휴대폰 폭 본문 잘림, main 에도 있던 문제): `.stack` 격자의 열 폭이 정해지지 않아 긴 코드 예제(`pre`)의 최소 폭(546px)만큼 열이 넓어졌다. `grid-template-columns: minmax(0, 1fr)` 로 해결.
- 시험: ↗ 시험을 "보이는 ↗ 0개"(innerText 기준)로, 390px 12화면 가로 넘침 0 시험 추가.
- 실행한 SQL: 없음.

## 2026-12-08 · 피드백 반영 UI 수정: 강조바 삭제, 선택 탭은 색으로 구분

- 무엇을: API 상세 탭(.tab)에 남겨 둔 2px 색 막대까지 삭제. 선택 탭(.tab.on, .mode-tab.on, .azone 선택)은 강조색 글자(--accent) + 연한 강조 배경(--accent-bg) + 둥근 모서리 6px 로 표시.
- 왜: 사용자 요청(색 막대를 전부 없애고 색만 조금 바꿔 구분).
- 대비: UI5 라이트 5.1 · 다크 6.4(E2E 측정), ABAP 라이트 4.54 · 다크 7.34(색 값 계산). ABAP 라이트는 기준 4.5 에 가깝다.
- 시험: 상세 화면 막대 시험을 0개 기준으로, 라이트·다크 선택 탭 대비 시험 추가.
- 실행한 SQL: 없음.
- 기존 문제 발견: 390px API 상세에서 `.tab-body p` 폭 546px 로 본문이 잘림(main 코드에서도 같음). 다음 항목에서 수정.

## 2026-12-08 · 피드백 반영 UI 수정 (게슈탈트 A안)

- 무엇을: 반복 장식 정리. 탭 색 막대를 가장 아래 탭 줄(API 상세 탭) 하나로 줄이고, UI5 버전 선택·범위 표시를 머리 줄 오른쪽으로 옮기고, 외부 링크 ↗ 를 묶음 이름에 한 번만 붙였다. 필터는 붙은 분할 버튼, 상태 배지는 각진 표, 작은 버튼은 각진 버튼, 다른 검색 결과는 글자 링크로 모양을 기능별로 나눴다.
- 왜: 탭마다 강조바, 탭마다 선택 상자, 링크마다 ↗ 가 붙어 시각적 소음이 크다는 피드백. 진단과 목업은 `docs/ui-gestalt/plan.md`.
- 고친 파일: `src/App.tsx`(머리 줄 구성), `src/shell/ProductTabs.tsx`·`ModeTabs.tsx`·`Abap.tsx`·`Concepts.tsx`·`Guide.tsx`, `src/detail/Detail.tsx`·`MemberPage.tsx`·`Overview.tsx`·`Versions.tsx`·`Refs.tsx`, `src/styles.css`.
- 시험: `scripts/e2e.mjs` 에 "장식:" 시험 6개 추가, ABAP 안내 알약·탭 설명·다른 검색 결과 선택자·모바일 머리 높이(70 → 110px, 머리가 제품 탭과 버전까지 품게 됨) 시험 수정.
- 실행한 SQL: 없음.
- 버그 원인(작업 중 발견·수정): 탭 안 화면 낭독기용 숨김 글자(`.sr-only`, position:absolute)가 기준 위치 없이 놓여 휴대폰 폭에서 문서 가로 폭이 609px 로 늘었다. `.ptab, .mode-tab, .azone { position: relative }` 로 해결.
