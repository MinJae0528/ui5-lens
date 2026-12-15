# 2차 교차 검증 (2026-12-10 ~ 12-11)

1차(`../results/summary.md`)와 **다른 방식**으로 지금 사이트에 남은 AI 설명을 한 번 더 검증했다. 공식 근거는 ui5.sap.com 1.154 api.json·문서, help.sap.com 뿐이다. **앱 코드·데이터는 바꾸지 않았다.** 제거·교체는 아래 "제안 목록"만 있고 아직 반영하지 않았다.

## 1. 1차와 무엇이 달랐나

| | 1차 | 2차 |
|---|---|---|
| 모델 입력 | 문장 묶음 + 근거 발췌 | 같은 근거를 쓰되 **문장·묶음 순서를 시드(20261210)로 섞음**. 1차 판정은 모델에게 보이지 않음(블라인드) |
| 모델이 하는 일 | 문장 하나에 맞음/틀림/근거 없음 | 문장을 **1~4개 주장으로 쪼개고**, 주장마다 공식 원문을 **짧게(8~240자) 그대로 인용**하며 supported/contradicted/not_stated 로 표시. 관점은 "오류를 찾는 검토자" |
| 기계 검사 | 인용이 원문에 있는지 | 같음 + 인용 길이 제한(1차는 문단 통째 인용이 통과됨) |
| 대상 | 2,985 (당시) | **지금 사이트에 남은 문장 2,567** 중 1,865 (아래) |
| 추가 | - | 영어 이름·기본값·deprecated 를 근거와 문자열로 대조하는 기계 검사(`machine-check.mjs`), 사람 손 표본 확인 43건 |

스크립트: `prepare2.mjs`(대상·묶음) · `runner2.mjs`(모델 호출, 한도 시 자동 중단·이어하기) · `merge2.mjs`(인용 검증·합치기) · `machine-check.mjs` · `sample.mjs`(표본). 작업 폴더 `%LOCALAPPDATA%/ui5-lens-cache/cross-check-run2`(모델 원본 출력 포함, 저장소에는 넣지 않음).

## 2. 범위: 몇 문장을 봤나

| 범주 | 사이트 문장 | Claude 2차 | Codex 2차 |
|---|---|---|---|
| UI5 API 설명 | 708 | 708 | 708 |
| recipes | 181 | 181 | 181 |
| ABAP 문법 | 441 | 441 | **못 함** |
| tcode | 94 (2건은 근거 없음) | 92 | **못 함** |
| 헷갈리는 짝 | 66 | 66 | **못 함** |
| UI5 개념 | 77 | 77 | **못 함** |
| 자동 번역 | 1,000 중 표본 300 | 300 | **못 함** |
| **합계** | | **1,865** (Claude 쪽 4건은 모델이 빠뜨려 단일 모델) | **889** |

- **Codex 가 사용량 한도에 두 번 걸렸다**(12-10 14:52 첫 한도, 12-10 23:58 두 번째. 안내문은 "Dec 11th 10:36 AM 에 다시"). 그래서 ABAP·tcode·비교·개념·번역은 **Claude 한 모델만** 2차 판정했다. 이 범주들은 "두 모델 일치"를 만들 수 없어 교체·제거 제안에서 뺐다.
- 번역 표본은 1,000개 중 시드로 300개만 했다(나머지 700은 안 봄).

## 3. 결과

- 인용 기계 검사: 모델이 단 인용 3,103건 **전부 근거 원문에서 찾아졌고** 길이 제한 위반은 0. (이 검사는 "원문에 있다"만 보증하고 "그 인용이 문장을 뒷받침하는가"는 보증하지 않는다. 그래서 아래 사람 확인이 필요했다.)
- 판정 분포(문장 단위): Claude ok 1,291 / 확인 못 함(unverifiable) 565 / 오류 5. Codex ok 772 / 확인 못 함 109 / 오류 8.
- 두 모델 다 본 885문장(ko+recipes): 둘 다 ok **755**, 둘 다 못 확인 48, 한쪽만 ok 74, **오류 지적 8**. **두 모델이 동시에 오류라 한 문장은 0건.**
- **"오류" 지적 13문장**(Claude 5 · Codex 8, 전부 [new-errors.json](results/new-errors.json)). 사람이 공식 원문으로 확인한 결과:

| 분류 | 건수 | 내용 |
|---|---|---|
| 확실히 틀림 | 2 | ABAP insert-db notes[0] "같은 키가 있으면 sy-subrc≠0" → 공식: CX_SY_OPEN_SQL_DB 예외가 나고 sy-subrc 는 설정되지 않음 / ABAP load-of-program 비교표 "모든 프로그램 타입" → 공식: 타입 풀·클래스 풀·인터페이스 풀 제외 |
| 일부 틀림·과장 | 3 | Form layout "지정해야 합니다"(공식 Cardinality 0..1=선택) / recipes message-list MessagePopover "팝오버로" (폰에서는 대화상자) / ABAP parameter-passing notes[0] "오류 없이 끝나야만 전달"(값 전달에만 해당) |
| 불확실 | 2 | ABAP select-order-distinct 예시(쉼표 없는 ORDER BY 목록, 공식은 쉼표 목록) / 비교표 secondary index "변경 때마다 갱신 비용"(인용은 내부 테이블 이야기) |
| **오경보** | **6** | 전부 UI5 API 설명(Codex): clearSelection, Icon color, VBox, NumberFormat parse, Avatar displayShape, DynamicPage. 인용이 문장과 무관하거나 문장이 맞음 |

  - 오경보 6건과 "일부 틀림" 중 Form layout 은 1차에서 **둘 다 '맞음'이던 교차 검증됨 문장**이다(ko 7건 중 오경보 6 + layout 1). 1차 통과 UI5 문장에서 실제로 새로 걸린 것은 사실상 **1건**.
- **1차 교차 검증됨인데 2차에서 한 모델이라도 확인 못 한 문장**(ko+recipes): 100건. 표본 20건을 읽은 결과 **사실 오류 0건**, 18건은 "공식 문서에 없는 사용 조언·표현"(예: "생일·마감일 같은 날짜 입력", "기본 버튼"), 2건은 사소한 단서 누락(MessageStrip "계속 남는"은 근거 없음, itemPress "Inactive 항목 제외" 누락). 즉 1차 "교차 검증됨"의 **근거 인용이 약한 부분이 있지만 틀리진 않았다**.

## 4. 표본 확인(사람이 공식 원문으로 대조): 43건

근거 원문은 각 항목에 쓴 공식 api.json·help.sap.com 본문(모델이 받은 것과 같은 텍스트)이며, 인터넷에서 페이지를 새로 열어 대조한 것은 아니다. 
| 표본 | 건수 | 결과 |
|---|---|---|
| 2차 "오류" 지적 전부 | 13 | 위 표 (정확: 5건 확실·일부, 2건 불확실, 6건 오경보 → **정밀도 5/13 = 38%**, 불확실 포함 54%. Claude 지적 5건은 3건 맞고 2건 불확실, Codex 8건은 2건 맞고 6건 오경보) |
| 1차 통과·2차 미확인 중 무작위 20 (시드 1211) | 20 | 사실 오류 0, 사소한 단서 누락 2 |
| 두 모델 모두 ok 인 문장 중 무작위 10 | 10 | **10/10 인용이 실제로 문장을 뒷받침** |

- 해석: 두 모델 모두 ok 는 믿을 만했다(10/10). "오류" 지적은 특히 Codex 가 근거와 무관한 인용을 달아 틀리게 지적하는 경우가 많아(6/8) 그대로 믿으면 안 된다.
- 기계 검사(`machine-check.mjs`, 모델 없음): UI5 설명·recipes·개념 945문장 중 34건이 "문장 속 영어 이름이 근거 원문에 없다"로 걸렸다. 읽어 보니 거의 `format`/`parse`/`TwoWay` 처럼 일반 단어·다른 문서의 용어라 **오류로 확인된 것은 0건**이다. 이 검사로는 새 오류를 못 찾았다. 기본값 불일치·deprecated 불일치는 0건. ABAP 코드 예제는 기계로 검사할 방법이 없어 못 했다.

## 5. 제안 목록 (아직 반영하지 않음, 승인 후에만 PR)

규칙: 모델 둘 이상이 틀림+공식 원문 확인 → 교체, 한 모델만 틀림 → "확인 필요" 표시(삭제 안 함), 근거 없음 확정 → 제거(1차 PR #19 방식).

**A. 교체 후보 2건** (서로 다른 실행의 두 모델이 틀림 + 위 표 "확실히 틀림")
1. ABAP `insert-db` notes[0] (1차 Codex 틀림 + 2차 Claude 틀림)
2. ABAP `load-of-program-vs-initialization` rows[0] (1차 Codex 재확인 틀림 + 2차 Claude 틀림)
- 새 문장은 1차처럼 공식 원문 번역을 만들고 Codex 가 뜻을 검사해야 한다(Codex 한도 때문에 아직 못 함). 두 항목 모두 현재 이미 "확인 필요"다.

**B. "확인 필요" 표시 후보**: 규칙을 글자 그대로 쓰면 한 모델만 틀림 지적한 11문장 전부. 내 권고는 **사람 확인으로 틀림/불확실이 확인된 5건만**: Form layout, recipes message-list(MessagePopover), ABAP parameter-passing notes[0], ABAP select-order-distinct 예시, 비교표 secondary index. 오경보 6건은 표시하지 말 것(권고).

**C. 제거 후보 16건** (1차 확인 필요 + 2차에서 두 모델 모두 공식 근거를 못 확인, UI5 설명 14 + recipes 2): [proposal-removal-candidates.json](results/proposal-removal-candidates.json). 대부분 "…할 때" 같은 사용 조언(whenToUse)이다. 예: "화면마다 주소(URL 해시)를 부여하고 주소로 화면을 이동하게 할 때.", "금액·소수를 천 단위 구분이나 소수 자릿수에 맞춰 보여 줄 때." **틀렸다는 뜻이 아니라 공식 문서에 없다는 뜻**이다. 1차에서 필수 칸이라 못 뺀 것과 같은 종류가 섞여 있을 수 있어, 승인 시 `removal-kept.json` 규칙(필수 필드 제외)을 다시 적용해야 한다. 나머지 5건은 한 모델이 ok 라 제안에서 뺐다.

**D. 올릴 수 있는 후보(참고)**: 1차 확인 필요 → 2차에서 두 모델 모두 ok 5건([proposal-upgrade-candidates.json](results/proposal-upgrade-candidates.json)), 1차에서 공식 번역으로 바꾼(ai-translation) 문장 중 2차 두 모델 모두 ok 79건(UI5 66 + recipes 13). 배지를 올릴지는 별도 결정.

ABAP·tcode·비교·개념·번역은 Claude 한 모델 결과뿐이라 제거·교체 제안을 만들지 않았다(오류 지적 5건은 위에 포함).

## 6. 이어하기

Codex 한도가 풀린 뒤(안내문 기준 2026-12-11 10:36) 아래만 실행하면 끝낸 묶음은 건너뛰고 ABAP 등 나머지를 Codex 로 판정한다.

```sh
cd docs/cross-check/round2
node runner2.mjs codex 4 abap-compare,abap-tcodes,concepts,abap-basics,mt-sample   # 남은 112묶음
node merge2.mjs && node sample.mjs
```
(`%LOCALAPPDATA%/ui5-lens-cache/cross-check-run2` 에 `items.json`·`batches.json`이 있어야 한다. 없으면 `node prepare2.mjs` 로 다시 만든다. 한도에 걸리면 `stopped-codex.txt` 가 생기고 끝낸 묶음은 보존된다. 한도 감지 정규식이 Claude 응답의 토큰 숫자에도 반응해 Claude 쪽은 한 번 오탐으로 멈춘 적이 있다. `stopped-*.txt` 를 지우고 다시 돌리면 된다.)

## 7. 못 한 것

- Codex 로 ABAP·tcode·비교·개념·번역 판정(한도). 번역 표본 700개.
- 새 문장 번역·뜻 검사(교체 후보 2건), 반영 PR(승인 전이라 안 만듦).
- 공식 페이지를 인터넷에서 새로 열어 대조하는 것(표본 확인은 모델에 준 근거 원문과 대조).
- Claude 판정 4건 누락(모델이 빠뜨림).
- ABAP 코드 예제의 문법 검사.

## 8. 반영 결과 (2026-12-11, 운영자 승인 "다 정리")

`scripts/apply-cross-check-round2.mjs` 로 5절 제안을 반영했다(다시 돌려도 같은 결과).

- **A 교체 2건**: ABAP insert-db notes[0], load-of-program-vs-initialization rows[0] → 공식 원문 번역. 영어 원문이 공식 근거 원문에 문자열로 있음을 프로그램이 확인했고, Claude 가 뜻을 대조했다. **Codex 뜻 검사는 아직 안 했다**: [codex-pending.json](codex-pending.json) 에 대기 중(Codex 한도 해제 2026-12-11 10:36 KST 이후 `node scripts/apply-cross-check-round2.mjs --codex-check`).
- **B 확인 필요 5건**: Form layout, recipes message-list(MessagePopover), ABAP parameter-passing notes[0], select-order-distinct 예시, 비교표 secondary index. 오경보 6건은 표시하지 않았다.
- **C 제거**: 후보 16건 중 UI5 "언제 쓰나" 12건을 화면 데이터에서 빼 `../removed.json`(round: 2)에 보관, 필수 칸 4건은 `../removal-kept.json` 에 남김.
- **D 상향 참고 84건**: 배지를 올리지 않았다.
- 같은 틀린 주장이 다른 곳에도 있다: basics.json 의 이벤트 실행 순서 설명(report-events 근처)의 "모든 프로그램 타입의 생성자 역할 / 리포트 전용" (이번 범위 밖이라 그대로 둠).
