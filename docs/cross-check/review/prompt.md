You are an independent senior reviewer. Review this repository ("ERP Lens", a Korean-language SAPUI5/ABAP API explorer built with React + Vite, data pipeline in scripts/*.mjs, data in data/, UI in src/). Work READ-ONLY: do not modify, create or delete any file in the repository.

Screenshots of the real running app are in docs/cross-check/review/screens/ (01-home, 02-candidates, 03-detail, 04-abap-syntax, 05-abap-tcode; light and -dark variants). Look at them.

Context: the app shows AI-written Korean explanations. A cross-check is planned: three AI models independently compare each sentence with official SAP documents; the agreed display is a per-sentence 3-state badge: "교차 검증됨" (2+ models agree AND quoted official evidence verified by code AND at least one non-author model), "확인 필요" (disagreement / wrong / evidence not found), "AI 초안" (not yet checked or no official evidence). See docs/cross-check/design.md and docs/cross-check/mockups/a-three-state.html.

Write your review in Korean, as Markdown, with these sections:
1. 구조 (module boundaries, file organization)
2. 유지보수성
3. 성능 (bundle size, data loading, rendering)
4. 접근성 (keyboard, contrast, ARIA, screen reader)
5. UI 일관성 (from screenshots + code)
6. 데이터 파이프라인 (scripts, build-data, caching, verification)
7. 교차 검증 결과를 화면에 보여 주는 방법
8. 우선순위 상위 10개 개선안 표: 번호 | 제안 | 근거(파일:줄 또는 캡처 이름) | 영향(기말 시연 경로에 영향 있음/없음) | 예상 작업량(S/M/L)

Rules: cite concrete file paths (and line numbers when possible) for every claim. If you claim an official UI5 recommendation, give the official URL (ui5.sap.com / sapui5.hana.ondemand.com / help.sap.com) or mark it "(공식 근거 미확인)". Do not invent files. Be concrete and concise. Output only the Markdown review.
