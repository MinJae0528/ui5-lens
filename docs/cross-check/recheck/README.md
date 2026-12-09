# 공식 근거 재확인 → 번역 교체 / 제거 (재현 순서)

사용자 결정(2026-12-09): 1단계에서 공식 근거를 못 찾은 문장은 **공식 문서를 한 번 더 확인하고, 그래도 없으면 화면에서 뺀다**. 뺀 문장은 `docs/cross-check/removed.json` 에 남아 복구할 수 있다.
근거로 쓰는 곳은 ui5.sap.com · sapui5.hana.ondemand.com · help.sap.com 뿐이다(블로그·Stack Overflow·SAP Community·learning.sap.com 은 쓰지 않음). SAP-samples/abap-cheat-sheets(GitHub)는 SAP 이 올린 예제 모음이지만 공식 문서(help.sap.com)가 아니라 애매해서 **쓰지 않았다**.

작업 폴더는 `%LOCALAPPDATA%/ui5-lens-cache/recheck-run`(환경변수 `RECHECK_RUN`), 1단계 근거는 `.../cross-check-run`(`CROSS_CHECK_RUN`). 저장소 루트에서 아래 순서로 돌리면 같은 결과가 나온다. 모든 단계는 다시 돌려도 안전하다.

| 순서 | 명령 | 하는 일 |
|---|---|---|
| 1 | `node scripts/refresh-reviews.mjs --from <최신 결과 폴더>` | 최신(Codex 완료) 1단계 리뷰를 합침. 이미 공식 번역으로 바꾼 문장은 그대로 둠 |
| 2 | `node docs/cross-check/recheck/targets.mjs` | 확인 필요 중 모든 검토자가 공식 인용을 못 댄 문장(재확인 대상) 목록 |
| 3 | `node docs/cross-check/recheck/topic-urls.mjs` | 컨트롤 이름과 맞는 UI5 개념 문서 목록 |
| 4 | `node docs/cross-check/recheck/fetch.mjs` | 공식 페이지 + 그 본문 안 관련 페이지(1단계) 받기. 링크가 없던 ABAP 개념은 `extra-seeds.json` 의 help.sap.com 주소 |
| 5 | `node docs/cross-check/recheck/build.mjs` | 넓힌 근거 묶음(클래스 전체 설명·enum·개념 문서·관련 페이지) 만들기 |
| 6 | `node docs/cross-check/recheck/run.mjs 4` | Codex 로 재판정(Gemini 는 한도 소진이라 안 씀) |
| 7 | `node docs/cross-check/recheck/merge.mjs` | `results/recheck.json` 저장, 근거를 찾은 문장은 리뷰에 `codex-recheck` 로 덧붙임 |
| 8 | `node scripts/apply-mt-fixes.mjs` · `node scripts/apply-structured-fixes.mjs` | 두 모델이 틀림으로 확정한 자동 번역 2줄, 표·코드 3칸 교정 |
| 9 | `node scripts/apply-official-fixes.mjs --codex-check --scope=recheck` | 근거를 찾은 문장을 공식 원문의 AI 번역으로 교체(번역 뜻 검사 통과분만) |
| 10 | `node scripts/remove-unsourced.mjs` | 재확인 후에도 근거 없는 문장을 데이터에서 빼고 `removed.json` 에 기록 |

## 안 뺀 것 (필수 필드·코드·표)
앱이 반드시 쓰는 칸(ABAP·개념의 한 줄 설명, 언제 쓰나, 본문, 비교의 차이, 레시피의 why), 코드·표 칸(syntax, code, routes, rows)은 문장 단위로 뺄 수 없어 남기고 `removal-kept.json` 에 목록으로 보고한다. 점검 규칙이 비우지 못하게 하는 목록(개념 notes, tcode does)은 항목마다 가장 앞의 하나를 남겼다.

## 복구
`removed.json` 항목의 `restore.file`·`restore.path`·`restore.value` 대로 원래 위치(번호)에 값을 되돌리고, 리뷰 파일에는 `reviews`·`statusReason` 으로 항목을 다시 만든다. git 에서는 이 PR 의 해당 파일 변경을 되돌리면 된다.
