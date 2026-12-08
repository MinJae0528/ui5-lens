# 개발 변경 기록

## 2026-12-08 · 피드백 반영 UI 수정: 강조바 삭제, 선택 탭은 색으로 구분

- 무엇을: API 상세 탭(.tab)에 남겨 둔 2px 색 막대까지 삭제. 선택 탭(.tab.on, .mode-tab.on, .azone 선택)은 강조색 글자(--accent) + 연한 강조 배경(--accent-bg) + 둥근 모서리 6px 로 표시.
- 왜: 사용자 요청(색 막대를 전부 없애고 색만 조금 바꿔 구분).
- 대비: UI5 라이트 5.1 · 다크 6.4(E2E 측정), ABAP 라이트 4.54 · 다크 7.34(색 값 계산). ABAP 라이트는 기준 4.5 에 가깝다.
- 시험: 상세 화면 막대 시험을 0개 기준으로, 라이트·다크 선택 탭 대비 시험 추가.
- 실행한 SQL: 없음.
- 기존 문제 발견(미수정): 390px API 상세에서 `.tab-body p` 폭 546px 로 본문이 잘림. main 코드에서도 같음.

## 2026-12-08 · 피드백 반영 UI 수정 (게슈탈트 A안)

- 무엇을: 반복 장식 정리. 탭 색 막대를 가장 아래 탭 줄(API 상세 탭) 하나로 줄이고, UI5 버전 선택·범위 표시를 머리 줄 오른쪽으로 옮기고, 외부 링크 ↗ 를 묶음 이름에 한 번만 붙였다. 필터는 붙은 분할 버튼, 상태 배지는 각진 표, 작은 버튼은 각진 버튼, 다른 검색 결과는 글자 링크로 모양을 기능별로 나눴다.
- 왜: 탭마다 강조바, 탭마다 선택 상자, 링크마다 ↗ 가 붙어 시각적 소음이 크다는 피드백. 진단과 목업은 `docs/ui-gestalt/plan.md`.
- 고친 파일: `src/App.tsx`(머리 줄 구성), `src/shell/ProductTabs.tsx`·`ModeTabs.tsx`·`Abap.tsx`·`Concepts.tsx`·`Guide.tsx`, `src/detail/Detail.tsx`·`MemberPage.tsx`·`Overview.tsx`·`Versions.tsx`·`Refs.tsx`, `src/styles.css`.
- 시험: `scripts/e2e.mjs` 에 "장식:" 시험 6개 추가, ABAP 안내 알약·탭 설명·다른 검색 결과 선택자·모바일 머리 높이(70 → 110px, 머리가 제품 탭과 버전까지 품게 됨) 시험 수정.
- 실행한 SQL: 없음.
- 버그 원인(작업 중 발견·수정): 탭 안 화면 낭독기용 숨김 글자(`.sr-only`, position:absolute)가 기준 위치 없이 놓여 휴대폰 폭에서 문서 가로 폭이 609px 로 늘었다. `.ptab, .mode-tab, .azone { position: relative }` 로 해결.
