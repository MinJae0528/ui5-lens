# 1단계 교차 검증 결과 요약

실행 2026-12-08 23:40 ~ 12-09 00:14 · 판정 규칙: [design.md](../design.md) 2-4절 + 사용자 조건(공식 근거만, 근거 없으면 확인 필요) · **자동 수정 없음**, 틀림 항목은 고칠 문장 제안만 [wrong-list.json](wrong-list.json) 에 있다.

## 0. 먼저 알아야 할 것

- **실제로 판정한 모델은 Claude·Codex 2개다.** Gemini 는 사용량 한도(약 7일 뒤 리셋)에 걸려 recipes 40문장 1묶음만 판정했다. 그래서 "3개 모델"이라는 표현은 쓰지 않는다.
- **Codex 도 중간에 사용량 한도에 걸렸다**("try again at 4:25 AM"). Codex 는 **UI5 API 설명(ko) 729문장과 recipes 181문장만** 끝냈다. ABAP·개념·번역 표본은 Claude 만 판정했다.
- 판정 규칙상 "교차 검증됨"이 되려면 **작성자(Claude)가 아닌 모델의 "맞음"이 꼭 있어야** 한다. 그래서 Claude 만 판정한 범주는 아직 **AI 초안**(검토자 1개만)이다. 다만 Claude 가 "틀림"이라고 한 항목은 이미 **확인 필요**로 표시했다.
- Codex 한도가 풀리면 같은 묶음을 이어서 돌릴 수 있다(7절).

## 1. 범주별 숫자

| 범주 | 문장 수 | 교차 검증됨 | 확인 필요 | AI 초안 | 틀림 의견이 있는 문장 (두 모델 모두 틀림) | 판정한 모델 |
|---|---|---|---|---|---|---|
| UI5 API 설명 (`data/ko`) | 729 | **620** | **109** | 0 | 10 (5) | Claude·Codex |
| 질문→API 추천 이유 (`recipes`) | 181 | **163** | **18** | 0 | 2 (1) | Claude·Codex (+Gemini 40문장) |
| ABAP 문법 사전 | 757 | 0 | 78 | 679 | 10 (Claude 단독) | Claude |
| tcode 사전 | 161 | 0 | 7 | 154 | 0 | Claude |
| 헷갈리는 짝 | 66 | 0 | 2 | 64 | 2 (Claude 단독) | Claude |
| UI5 개념 | 91 | 0 | 2 | 89 | 2 (Claude 단독) | Claude |
| 자동 번역 표본 | 1,000 | 0 | 2 | 998 | 2 (Claude 단독) | Claude |
| **합계** | **2,985** | **783** | **218** | **1,984** | **28** | |

- "문장 수"는 검증 단위 수다. ABAP 은 항목 하나를 요약·쓰는 때·문법 예시·주의점 문장으로 나눴다(ABAP 135항목 → 984문장). 개념 12개는 91문장, recipes 는 답 181개다.
- **확인 필요가 된 이유**

| 범주 | 공식 근거 없음(모델 모두) | 판정 엇갈림 | 틀림 의견 | 공식 근거 자료 자체가 없음 |
|---|---|---|---|---|
| UI5 API 설명 | 64 | 35 | 10 | 0 |
| recipes | 8 | 8 | 2 | 0 |
| ABAP 문법 | 0 | 0 | 10 | 68 |
| tcode | 0 | 0 | 0 | 7 |
| 헷갈리는 짝·개념·번역 | 0 | 0 | 6 | 0 |

  - **공식 근거 자료 자체가 없음** (75문장): 데이터에 공식 링크가 없거나(ABAP 4항목: 실행 흐름, 프로그램 만들기 순서, 디버거, BAPI) 링크가 허용 도메인 밖(`learning.sap.com` 4건)이거나 열리지 않은 경우(`help.sap.com/saphelp_46c/…/73/69ec8d55…` 1건). 이런 문장은 모델에 보내지 않고 바로 확인 필요로 뒀다.
  - **공식 근거 없음** (UI5 API 64문장): 대부분 "이럴 때 씁니다" 같은 사용 예시다. 공식 문서에 그 말이 없을 뿐 틀렸다는 뜻은 아니다.

## 2. 모델 간 판정 비교 (Claude × Codex, 두 모델이 모두 판정한 910문장)

| Claude \ Codex | 맞음 | 근거 없음 | 틀림 |
|---|---|---|---|
| 맞음 | **782** | 35 | 5 |
| 근거 없음 | 9 | 72 | 0 |
| 틀림 | 1 | 0 | **6** |

- 두 모델이 같은 판정: 860 / 910 (94.5%).
- Claude 가 맞다는데 Codex 가 근거 없다는 경우(35)가 반대(9)보다 많다. Codex 가 "공식 문장이 직접 말하는가"를 더 엄격하게 본 것으로 보인다 **(추정)**.
- **인용 대조 결과**: "맞음"·"틀림" 판정에 붙은 인용 2,978건(Claude 2,139, Codex 803, Gemini 36)이 모두 공식 원문에서 문자열로 찾아졌다. 가짜 인용("called upon creation of the Controller")은 검사에서 걸러지는 것을 따로 시험해 확인했다.

## 3. 틀림 판정 목록과 공식 근거

### 3-1. 두 모델 모두 틀림 (6건, 확인 필요)

| 대상 | 지금 문장 | 공식 근거 (인용, 원문에서 확인됨) |
|---|---|---|
| `sap.ui.core.mvc.Controller` onInit | 컨트롤러가 만들어질 때 한 번 호출되는 초기화 함수. | "This method is called upon initialization of the View. … It is only called once per View instance" ([API](https://ui5.sap.com/1.154.0/#/api/sap.ui.core.mvc.Controller)) |
| `sap.ui.core.mvc.Controller` onExit | 컨트롤러가 없어질 때 호출되는 정리 함수. | "This method is called upon desctuction of the View." (원문 오타 그대로) |
| `sap.m.Dialog` beginButton | 푸터 왼쪽(RTL 에서는 오른쪽)에 놓이는 버튼. | "rendered to the left side (right side in RTL mode) **of the endButton** in the footer area" ([API](https://ui5.sap.com/1.154.0/#/api/sap.m.Dialog)) |
| `sap.m.StepInput` largerStep | 키보드 등으로 더 크게 늘리거나 줄일 때의 값. | "… only when using the PageUp/PageDown keys." ([API](https://ui5.sap.com/1.154.0/#/api/sap.m.StepInput)) |
| `sap.m.Title` titleStyle | Auto 이면 level 에 따라 정해집니다. | "When using the Auto styling, the appearance of the title depends on the current position of the title (e.g. inside a Toolbar)." ([API](https://ui5.sap.com/1.154.0/#/api/sap.m.Title)) |
| recipes `date-get` → `DatePicker#getValue` | 표시 문자열로 읽습니다. | "Returns a date as a string in the format defined in property valueFormat." ([API](https://ui5.sap.com/1.154.0/#/api/sap.m.DatePicker)) |

### 3-2. 한 모델만 틀림 (UI5 API·recipes, 6건, 확인 필요)

| 대상 | 틀림이라 한 모델 | 공식 근거 요지 |
|---|---|---|
| `sap.m.Avatar` initials "1~3자의 글자" | Codex | "only 1,2 or 3 latin letters" (라틴 문자 조건 빠짐) |
| `sap.m.Dialog` endButton | Codex | beginButton 의 오른쪽 (위와 같은 이유) |
| `sap.m.ResponsivePopover` openBy | Codex | 폰에서는 전체 화면 ("full screen on phone") |
| `sap.m.Select` change "값이 바뀔 때" | Codex | 포커스 이탈·Enter·항목 누름과 함께 바뀔 때 |
| `sap.ui.core.mvc.Controller` onAfterRendering "HTML 이 만들어진 후" | Claude | "after the HTML is placed in the DOM-Tree" |
| recipes `list-deselect` → `ListBase#removeSelections` "모두 해제" | Codex | "Removes visible selections of the current selection mode." |

### 3-3. Claude 단독 틀림 (Codex 미실행, 16건, 확인 필요)

ABAP 10 · 헷갈리는 짝 2 · 개념 2 · 번역 2. 대표:

- **ABAP `call-transaction-submit` 문법 예시** `CALL TRANSACTION 'SE38'.` → 공식: "The use of the statement CALL TRANSACTION without one of the additions WITH AUTHORITY-CHECK or WITHOUT AUTHORITY-CHECK is obsolete." ([help.sap.com](https://help.sap.com/doc/abapdocu_latest_index_htm/latest/en-US/abapcall_transaction.html))
- **ABAP `select-into-variants` 주의점** "다른 클라이언트는 CLIENT SPECIFIED" → 공식: "USING should be used instead of the obsolete addition CLIENT SPECIFIED" ([help.sap.com](https://help.sap.com/doc/abapdocu_latest_index_htm/latest/en-US/abapselect_client.html))
- **헷갈리는 짝 Domain vs Data Element** "Data Element = Domain 을 딱 하나만 가짐" → 공식: "A data element does not need to use a domain." ([help.sap.com](https://help.sap.com/docs/abap-cloud/abap-keyword/ddic-data-types))
- **ABAP `subroutine` 요약** "프로그램 안에서만 쓰는 로컬 모듈화" → 공식: "… mainly used for the local modularization …, however, they can also be called externally"
- **개념 `binding-mode` 예제** `mode: 'sap.ui.model.BindingMode.OneWay'` → 공식 예시는 `mode: 'OneWay'`. 문자열 형식이 다르다는 판정이라 **사람이 원문을 직접 확인할 필요**가 있다.

나머지는 [wrong-list.json](wrong-list.json) 에 공식 URL·인용·고칠 문장 제안과 함께 있다.

## 4. 근거로 쓴 공식 자료

| 출처 | 개수 | 쓰인 곳 |
|---|---|---|
| SAPUI5 1.154 api.json (로컬 캐시, 원 URL `https://ui5.sap.com/1.154.0/test-resources/<lib>/designtime/api.json`, 화면 링크는 `https://ui5.sap.com/1.154.0/#/api/<클래스>`) | 720 발췌 | UI5 API 설명, recipes, 개념(관련 API) |
| help.sap.com 페이지 (Edge 로 실제 렌더링한 본문) | 121 | ABAP 3종 |
| ui5.sap.com 1.154 문서 토픽 (`/docs/topics/<id>.html`) | 21 | UI5 개념 |
| api.json 영어 원문 첫 문장 | 1,000 | 번역 표본 |

- 블로그·커뮤니티·모델 기억은 쓰지 않았다. 모델은 프롬프트 안의 발췌문만 보도록 지시받았고, Codex 는 `-s read-only`, Claude 는 도구 없이(`--tools ""`) 실행했다.
- 판정마다 `url`(공식)·`source`(원문 파일 또는 실제 연 주소)·`quote`·`evidenceFound` 가 결과 JSON 에 들어 있다.

## 5. 번역 표본 뽑은 방법

- 모집단: 1.154 api.json 모든 심볼의 클래스·멤버 설명에서 `scripts/mt-unit.mjs` 규칙으로 뽑은 첫 문장 중 `data/mt/ko.jsonl` 에 번역이 있는 **25,246문장** (중복 제거).
- 키를 정렬한 뒤 시드 **20261208**, 의사난수 생성기 mulberry32 로 Fisher-Yates 섞기, 앞 **1,000개**. 기록: [mt-sample/sample-method.json](mt-sample/sample-method.json).
- 25,246 은 설계서의 추정(25,382)과 조금 다르다. 설계서는 중복을 세는 방식이 달랐다.

## 6. 걸린 시간·사용량 (실측)

| 모델 | 끝낸 묶음 | 문장 | 묶음 시간 합 | 동시 4개 실제 경과 | 토큰 |
|---|---|---|---|---|---|
| Claude (`claude -p --model sonnet`) | 120 / 120 | 2,910 (+근거 없는 75 제외) | 31분 | 약 8분 | 입력 약 183만 + 캐시 읽기 35만, 출력 30만. API 요금 환산 **$10.58** (`total_cost_usd` 합, 구독 안에서 실행) |
| Codex (`codex exec`) | 36 / 120 | 910 | 20.5분 | 약 5분 | 입력 93만(캐시 44만), 출력 4.8만. 이후 5시간 한도 소진 |
| Gemini (`agy`, gemini-4-hydrogen-high) | 1 | 40 | 2분 | - | 입력 2.2만, 출력 3만. 2단계 검토(입력 21.8만 + 캐시 읽기 329만) 뒤 주간 한도 소진 |

문장당 실측(묶음 시간 기준): Claude 번역 0.42초·$0.0017, UI5 설명 0.66초·$0.0025, ABAP 문법 0.87초·$0.0068. Codex UI5 설명 1.40초·입력 약 1,075토큰.

### 번역 전량을 돌리면 (추정)

| 범위 | Claude (동시 4개) | Codex | Gemini |
|---|---|---|---|
| 1.154 화면 번역 25,246문장 | 약 45분, 요금 환산 약 $43 | 묶음 시간 약 10시간. 입력 약 2,700만 토큰이라 이번 한도(93만 토큰 남짓에서 소진) 기준 **수십 번의 5시간 한도 창**이 필요 **(추정, UI5 설명 수치로 대입)** | 측정 못 함 |
| 저장된 번역 전체 44,877줄 | 약 80분, 약 $76 | 위의 약 1.8배 | 측정 못 함 |

Codex·Gemini 의 구독 한도 크기는 공개된 숫자로 확인하지 못했다. 위 Codex 추정은 "이번에 약 93만 입력 토큰에서 한도에 걸렸다"는 한 번의 관찰에 기댄 것이다.

## 7. 이어서 돌리기

실행 상태는 `%LOCALAPPDATA%/ui5-lens-cache/cross-check-run/` 에 있다(OneDrive 밖, 공식 페이지 본문 포함이라 저장소에는 넣지 않음). 스크립트 사본은 [../runner/](../runner/).

```sh
cd "$LOCALAPPDATA/ui5-lens-cache/cross-check-run"
node runner.mjs codex 4      # Codex 한도가 풀린 뒤(12-09 04:25 이후). 끝낸 묶음은 건너뜀
node runner.mjs gemini 2     # Gemini 한도 리셋(약 12-16) 뒤
node merge.mjs               # 결과 파일·stats.json 다시 만듦
```

## 8. 파일

- `ko/<API>.review.json` (96개): 문장별 `text`, `textHash`(문장 sha1 앞 12자), `reviews.<모델>`, `status`, `statusReason`. 파일에 `officialHash`(data/ko 의 basedOn 값).
- `abap-basics/`, `abap-tcodes/`, `abap-compare/`, `concepts/`, `recipes/`, `mt-sample/`: 파일 하나에 항목 id 별.
- [stats.json](stats.json): 이 문서 숫자의 원자료. [wrong-list.json](wrong-list.json): 틀림 의견 28건 전부.

## 9. 틀린 문장을 공식 원문 번역으로 교체 (2026-12-09, 사용자 승인)

- **교체 6건** (UI5 API 설명 5, recipes 1): 위 3-1 표의 6건. 두 모델이 모두 틀림이라 했고 두 인용이 모두 공식 원문에서 문자열로 찾아진 문장만이다. 목록·전후 문장은 [official-fixes.json](official-fixes.json).
- **새 문장**: 공식 원문(api.json 멤버 설명 처음 ~ 인용이 끝나는 문장)을 Claude 가 번역하고, Codex 가 원문과 뜻이 같은지 검사해 6건 모두 "same". 번역과 검사 기록은 [official-fix-translations.json](official-fix-translations.json).
- **상태**: 바뀐 문장의 리뷰 항목은 `ai-translation`(공식 원문을 AI 가 번역) 이다. 새 문장 자체는 아직 교차 검증 전이다. 옛 문장과 옛 판정은 `replacedFrom` 에 남겼다.
- **교체하지 않은 확인 필요 22건**: 한 모델만 틀림이라 한 문장(3-2, 3-3). `official-fixes.json` 의 `notReplaced`.
- **다시 돌리기**: `node scripts/apply-official-fixes.mjs` (조건 맞는 항목 선택, 번역이 준비된 것만 교체, 다시 돌려도 같은 결과). 새 번역을 넣은 뒤 `--codex-check` 로 뜻 검사를 기록한다.
