# AI 설명 교차 검증 설계서 (승인 전 초안)

작성 2026-12-08 · 상태: **설계 승인 대기** · 이번 단계에서 제품 코드·데이터는 바꾸지 않았다.

> **실행 결과 (2026-12-09 추가)**: 실제로 판정한 모델은 Claude·Codex 2개다(Gemini 는 사용량 한도로 40문장만). 숫자와 한계는 [results/summary.md](results/summary.md), 판정 규칙을 실행하며 정한 세부는 [review/final.md](review/final.md) 4절.

이 문서에서 "확인함"은 저장소 파일이나 명령 결과로 직접 본 것이고, **(추정)** 은 계산이나 판단으로 채운 것, **(제안)** 은 이 설계에서 새로 정하자고 하는 것이다.

---

## 0. 한 줄 요약

AI가 쓴 한국어 설명을 **Claude·Codex·Gemini가 서로의 답을 보지 않고 각각 공식 원문과 대조**한다. **공식 근거 문장이 실제로 확인되고 + 검토자 2개 이상이 "맞음"** 일 때만 화면에 "교차 검증됨"을 붙이고, 나머지는 "확인 필요"로 남긴다. 고치는 것은 사용자 승인 후에만 한다. 사람이 검토한 것이 아니므로 화면에 "사람 검토"라는 말은 쓰지 않는다.

---

## 1. 대상 목록 (확인함)

집계 명령은 아래 "근거 명령"에 있다. 기준 커밋 `cc48d98`.

| 묶음 | 파일 | 검증 단위 | 개수 | 출처·근거 필드 |
|---|---|---|---|---|
| UI5 API 한국어 설명 | `data/ko/*.json` | 파일 96개 안의 문장 | 아래 표 | 있음 (아래) |
| ABAP 문법 사전 | `data/abap/basics.json` | `entries` | 100 | 항목별 `links` (96개 항목에 있음), 파일 `provenance.linkSource` |
| tcode 사전 | `data/abap/tcodes.json` | `entries` | 20 | 파일 `provenance.linkSource` |
| 헷갈리는 짝 | `data/abap/compare.json` | `entries` | 15 | 없음 (`provenance.note`: 문법 사전에서 차이만 골랐다고 적혀 있음) |
| UI5 개념 | `data/ui5/concepts.json` | `entries` | 12 | 항목별 `links`, 파일 `docBase` (`https://ui5.sap.com/1.154.0`) |
| 질문 → API 추천표 | `data/recipes.json` | `answers[].why` | 84개 레시피, 답 181개 | 없음 (`note`: API 존재 여부만 빌드 때 자동 검사) |
| 자동 번역 (AI 번역) | `data/mt/ko.jsonl` | 한 줄 = 영어 첫 문장 1개의 번역 | 44,877줄 | `k` (영어 문장 해시)만 있음, 영어 원문은 파일에 없음 |

### 1-1. `data/ko` 안의 문장 수 (확인함)

| 필드 | 개수 | 근거 필드가 이미 있나 |
|---|---|---|
| `overview.summary` | 96 | 있음: `overview.summaryBasis` 96개 전부 |
| `overview.whenToUse[].text` | 100 | 있음: `basis` 100개 전부 |
| `overview.compare[]` | 2 | 있음: `basis` |
| `overview.related[].role` | 159 | 없음 |
| `members.<종류:이름>.text` | 531 | 없음 (멤버 이름이 곧 공식 위치) |
| `usage.prerequisites / exampleFlow / recommended` | 8 / 10 / 4 | 없음 |
| `examples[]` | 4 | 없음 |

- 96개 모두 `provenance.review = "draft"`, `provenance.ai = true`. 생성자: "AI(Claude) 간단 설명 초안" 94개, "AI(Claude) 번역·요약 초안" 2개.
- 96개 모두 `basedOn.officialHash` 가 있다. `scripts/ko-stamp.mjs` 가 1.154 공식 원문의 해시를 찍고, 화면은 다른 해시를 만나면 "재검토 필요"를 띄운다 (`src/detail/Overview.tsx` 의 `ProvenanceNote`). 이 장치를 재검증 규칙에 그대로 쓴다 (4절).
- 1차 검증 대상으로 잡을 핵심 문장 수: summary 96 + whenToUse 100 + compare 2 + members 531 = **729문장**.

### 1-2. 자동 번역 중 지금 화면(1.154)에 걸리는 수 (추정)

로컬 캐시 `%LOCALAPPDATA%/ui5-lens-cache/1.154/*.api.json.gz` 의 클래스·멤버 설명에서 `scripts/mt-unit.mjs` 와 같은 규칙으로 첫 문장 해시를 만들어 `ko.jsonl` 과 맞춰 봤다: 첫 문장 44,337개 중 **25,382개**가 번역돼 있다. 내 열거 방식이 `build-data.mjs` 와 완전히 같은지는 확인하지 않았으므로 **(추정)** 이다. 이 양은 3모델 전수 검증에 너무 많아 6절처럼 표본으로 시작한다 **(제안)**.

### 1-3. 공식 근거가 로컬에 있나 (확인함)

| 묶음 | 로컬 공식 근거 | 비고 |
|---|---|---|
| `data/ko` | 있음: 캐시 `1.154/<lib>.api.json.gz` (SAP 공식 api.json) | 바로 대조 가능 |
| 자동 번역 | 있음: 같은 api.json (영어 원문) | 영어 원문 ↔ 번역 쌍 대조 |
| UI5 개념 | 목차만 있음: 캐시 `topics.index.json.gz` (본문 없음, `fetch-topics.mjs` 주석) | 본문은 `docBase` URL을 받아야 함 |
| ABAP 3종 | 없음: 링크 주소만 있음 (`data/abap/verified-links.txt`) | SAP-samples/abap-cheat-sheets 를 받아 두면 로컬 근거가 됨 **(제안)** |
| recipes | api.json (API 존재·멤버 설명) | `why` 문장 대조 |

### 근거 명령

```sh
ls data/ko | wc -l                                  # 96
node -e '...data/ko 각 파일의 members/whenToUse/summaryBasis/basedOn 개수 합계...'
node -e '...basics/tcodes/compare/concepts/recipes 의 entries 길이와 provenance...'
wc -l data/mt/ko.jsonl                              # 44877
node mtcount.mjs   # 캐시 1.154 api.json 첫 문장 해시와 ko.jsonl 교집합 → 25382 / 44337
```

---

## 2. 검증 방식

### 2-1. 흐름

```
[대상 1건]  → 근거 묶음 만들기 (공식 원문 발췌 + 한국어 문장, 같은 입력을 모든 검토자에게)
           → 검토자 A / B / C 가 따로 실행 (서로의 결과 파일을 못 봄)
           → 검토 결과 JSON 각각 저장
           → 판정 합치기 (기계 규칙) → 상태: 교차 검증됨 / 확인 필요 / AI 초안
           → "확인 필요" 목록 + 고칠 문장 제안을 사용자에게 보여 줌 → 사용자가 승인한 것만 고침
```

### 2-2. 검토자에게 주는 입력 (제안)

- **근거 묶음**: 검토 대상 API의 공식 api.json 발췌. 1건 시험에서 배운 점: 처음엔 `deprecated` 를 `true` 로만 줄였더니 Codex가 "tap 은 deprecated, press 를 쓰세요"를 **근거 없음**으로 판정했다. 공식 원문에는 `deprecated: { since: "1.20", text: "replaced by <code>press</code> event" }` 가 있는데 그 문구를 빼서 생긴 일이다 (확인함). `type` 의 "예: Emphasized, Accept, Reject" 도 근거가 `sap.m.ButtonType` enum 값 목록에 있는데, 묶음에 타입 이름(`sap.m.ButtonType`)과 enum 값을 안 넣었다. 그래서 근거 묶음에는 **설명 전체, deprecated 문구, 기본값, 타입과 enum 값 목록**을 꼭 넣는다.
- **검토할 문장 목록**: 필드 경로와 한국어 문장.
- **지시**: "자기 기억은 근거로 쓰지 말고 근거 묶음만 근거로 쓴다", "파일을 고치지 않는다".
- 검토자에게 다른 검토자의 결과, 기존 `summaryBasis`/`basis` 는 주지 않는다 **(제안)**. 기존 basis 는 작성자(Claude)가 쓴 것이라 보여 주면 그쪽으로 끌려갈 수 있다.

### 2-3. 검토자 출력 (JSON, 항목별)

```json
{
  "field": "members.event:press.text",
  "verdict": "correct | wrong | no_evidence",
  "evidence": "official.json $.events[1].description: \"Fired when the user clicks or taps on the control.\"",
  "fix": "고칠 한국어 문장 (wrong 일 때만), 아니면 null"
}
```

- 화면·문서에서는 `correct`=맞음, `wrong`=틀림, `no_evidence`=근거 없음 으로 읽는다.
- Codex 는 `--output-schema` 로 이 모양을 강제할 수 있다 (1건 시험에서 확인함). Claude·Gemini 는 프롬프트로 요구하고, 합치기 전에 스키마 검사로 걸러 낸다 **(제안)**.

### 2-4. 판정 합치기 규칙 (제안)

| 상태 | 조건 |
|---|---|
| **교차 검증됨** | ① 검토자 **2개 이상**이 `correct` ② 그 검토자들의 `evidence` 인용문이 근거 묶음 원문에 **실제로 들어 있음** (문자열 대조, 기계 검사) ③ 그 2개 중 **작성자(Claude)가 아닌 모델이 1개 이상** ④ 아무도 `wrong` 을 내지 않음 |
| **확인 필요** | 누군가 `wrong`, 또는 판정이 엇갈림, 또는 `correct` 지만 인용문이 원문에서 안 찾아짐 |
| **AI 초안** (지금과 같음) | 아직 검증을 안 돌림, 또는 `correct` 가 1개뿐 (나머지 검토자 결과 대기), 또는 모두 `no_evidence` |

- **다수결만으로는 "맞음"을 주지 않는다.** ②의 인용문 대조가 "모델이 근거를 지어냈는지"를 막는 장치다.
- ③은 같은 모델이 쓰고 같은 모델이 맞다고 하는 "셀프 채점"을 막는다. Claude 를 검토자로 쓸 때는 새 대화(작성 때 맥락 없음)로 돌린다.
- `no_evidence` 는 "틀렸다"가 아니라 "공식 원문에 그 말이 없다"는 뜻이다. 예: "저장·삭제·열기처럼…" 같은 사용 예시는 공식 원문에 없으니 대부분 여기로 간다. 이런 문장은 화면에서 "AI 초안"으로 두고, 지우지 않는다 **(제안)**.
- **자동 수정 없음.** `fix` 는 제안으로만 저장하고, 사용자가 목록에서 승인한 것만 다음 작업에서 반영한다. 반영하면 문장이 바뀌므로 4절 규칙에 따라 다시 "검증 전"으로 돌아간다.

---

## 3. 검토자 추가 가능 구조 (제안)

검토자 설정 파일 하나에 목록으로 둔다. 예: `scripts/cross-check/reviewers.json`

```json
[
  { "id": "codex",  "vendor": "openai",    "enabled": true,
    "cmd": ["codex", "exec", "--skip-git-repo-check", "--ephemeral", "-s", "read-only",
            "--output-schema", "{schema}", "-o", "{out}", "-"],
    "model": null },
  { "id": "claude", "vendor": "anthropic", "enabled": true, "isAuthor": true,
    "cmd": ["claude", "-p", "--output-format", "json"], "model": "sonnet" },
  { "id": "gemini", "vendor": "google",    "enabled": false,
    "cmd": ["agy", "-p", "{prompt}", "--output-format", "json", "--model", "{model}"],
    "model": "<Gemini 모델 ID, 로그인 후 목록에서 고름>" }
]
```

- `{schema}`, `{out}`, `{prompt}`, `{model}` 은 실행할 때 채워지는 자리표시자다. 예: `{out}` → `.cache/cross-check/codex/sap.m.Button.json`.
- 결과는 **검토자별로 따로** 저장하고 합치기는 별도 단계라서, Gemini 로그인이 늦으면 `enabled:false` 로 두고 Claude+Codex 로 먼저 돌린 뒤, 나중에 Gemini 만 켜서 "Gemini 결과가 없는 항목만" 돌리고 다시 합치면 된다.
- **Gemini 주의**: Antigravity(`agy`)는 Claude 모델도 고를 수 있다. 그러면 교차 검증 의미가 없으므로 `vendor:"google"` 검토자의 모델 ID가 Gemini 계열이 아니면 실행을 거부하는 검사를 둔다. 로그인 전이라 실제 모델 ID 목록은 **확인 못 함**.
- 합치기 규칙 ③의 "작성자가 아닌 모델"은 `isAuthor` 로 판단한다.

---

## 4. 결과 저장 형식과 위치 (제안)

### 4-1. 위치

- 원본 데이터(`data/ko/*.json`)는 건드리지 않고 **옆에 별도 파일**: `data/review/ko/sap.m.Button.review.json`, `data/review/abap/basics.review.json` 등.
  - 이유: 설명 파일과 검증 결과를 따로 두면 검토자 1개를 추가해도 설명 파일 diff 가 생기지 않고, 지울 때도 깔끔하다.
- 검토자 원시 출력(대화 로그 등)은 커밋하지 않는 `.cache/cross-check/` 에 둔다.

### 4-2. 모양

```json
{
  "target": "data/ko/sap.m.Button.json",
  "officialHash": "133fb29dd1b4",
  "items": {
    "members.event:press.text": {
      "textHash": "a1b2c3d4e5f6",
      "reviews": {
        "codex":  { "verdict": "correct", "evidence": "...", "fix": null, "evidenceFound": true,  "ranAt": "2026-12-08", "model": "<실행 때 기록>" },
        "claude": { "verdict": "correct", "evidence": "...", "fix": null, "evidenceFound": true,  "ranAt": "..." }
      },
      "status": "cross-checked"
    }
  }
}
```

- `status` 값: `cross-checked`(교차 검증됨) / `needs-check`(확인 필요) / `draft`(AI 초안).
- `evidenceFound` 는 합치기 단계가 인용문을 원문에서 찾았는지 기계로 기록한 값이다.

### 4-3. 원문이 바뀌면 재검증 (제안)

- **한국어 문장이 바뀌면**: 항목의 `textHash` (한국어 문장의 해시)가 지금 문장과 다르면 그 항목은 `draft` 로 본다.
- **공식 원문이 바뀌면**: 기존 `basedOn.officialHash` 를 그대로 쓴다. 리뷰 파일의 `officialHash` 가 지금 `data/ko` 의 `basedOn.officialHash` 와 다르면 그 파일 전체를 `draft` 로 본다. 지금 화면의 "재검토 필요" 경고(`ProvenanceNote`)와 같은 해시라 따로 계산할 필요가 없다 (확인함: 해시는 `build-data.mjs` 149행에서 계산, `ko-stamp.mjs` 가 찍음).
- **ABAP·개념**은 공식 해시가 없다. 근거로 쓴 문서(로컬로 받은 cheat-sheet 파일 등)의 해시를 리뷰 파일에 같이 적어 두는 방식으로 맞춘다 **(제안, 근거 문서 수집 방식은 아직 안 정함)**.
- **자동 번역**은 키 `k` 가 이미 영어 원문 해시이므로, 리뷰도 `k` + 번역문 해시로 묶으면 된다.

---

## 5. 비용·시간 추정

### 5-1. 측정한 것 (Codex 1건, 확인함)

- 대상: `sap.m.Button` 의 10문장 (summary 1, whenToUse 1, members 8).
- 명령: `codex exec --skip-git-repo-check --ephemeral -s read-only --output-schema schema.json -o result.json --json - < prompt.md` (저장소 밖 임시 폴더에서 실행, 결과 파일은 버림)
- 결과: **72초**, 토큰 입력 198,988 (그중 캐시 163,072), 출력 1,455.
  - 입력이 큰 이유는 Codex 가 에이전트로 돌면서 파일을 읽는 명령을 여러 번 실행하기 때문이다 **(추정: 이벤트 로그에 명령 실행 기록이 있었음)**.
- 판정: 맞음 7, 근거 없음 3 (`whenToUse[0]`, `property:type`, `event:tap`). 틀림 0. 근거 없음 3개 중 2개(type 의 예시 값, tap 의 deprecated 안내)는 근거가 공식 원문에 있는데 근거 묶음에서 빠진 경우다 (확인함, 2-2절). 남은 1개(whenToUse 의 "저장·삭제·열기처럼…")는 공식 원문에 없는 사용 예시라 근거 없음이 맞다.

### 5-2. 추정 (측정 안 함)

| 범위 | 계산 | Codex | Claude | Gemini |
|---|---|---|---|---|
| `data/ko` 96파일 (729문장) | 파일당 1회 | 96 × 72초 ≈ **1시간 55분** (추정, 파일마다 문장 수가 다름) | 측정 안 함 | 측정 안 함 (로그인 전) |
| ABAP 135항목 | 묶음 크기 미정 | 측정 안 함 | 측정 안 함 | 측정 안 함 |
| 자동 번역 표본 | 6절 | 측정 안 함 | 측정 안 함 | 측정 안 함 |

- 동시에 2~4개씩 돌리면 시간이 줄지만, 구독 사용량 한도에 걸리는지는 **확인 못 함**.
- **비용**: Codex 는 ChatGPT 로그인(구독)으로 돌아서 토큰당 청구가 아니다. 대신 5시간·주간 사용량 한도가 있는데 지금 남은 양은 **확인 못 함**. 파일 96개 × 입력 약 20만 토큰이면 한도를 먼저 쓰게 될 수 있으니, 첫 실행은 10개 파일로 한도 소모를 본 뒤 나머지를 돌린다 **(제안)**.
- Claude 는 Claude Code 구독(`claude -p`), Gemini 는 Google 로그인 범위 안에서 돈다고 가정했다 **(추정)**. API 키 과금으로 돌릴 경우의 금액은 계산하지 않았다.

---

## 6. 단계 계획 (제안)

| 단계 | 대상 | 검토자 | 이유 |
|---|---|---|---|
| 1 | `data/ko` 10파일 시범 | Codex + Claude | 근거 묶음 보완 확인, 한도 소모 측정 |
| 2 | `data/ko` 나머지 86파일 | Codex + Claude | 로컬 공식 근거가 있어 가장 확실 |
| 3 | Gemini 결과 추가 | Gemini | 로그인 끝나면 결과만 덧붙임 |
| 4 | 자동 번역: `data/ko` 96개 API에 걸린 번역 먼저, 그다음 무작위 표본 | Claude·Codex·Gemini (계획) | 전수(2.5만 줄 추정)는 시간·한도상 무리 |
| 5 | UI5 개념 12, ABAP 135 | Claude·Codex·Gemini (계획) | 공식 본문을 먼저 로컬로 받아야 함 (방식 별도 승인) |

recipes 의 `why` 181개는 "추천 이유" 문장이라 우선순위를 낮게 둔다 **(제안)**.

---

## 7. 화면 표시 목업 3개

경로: `docs/cross-check/mockups/` (HTML + 캡처 PNG). 실제 앱의 API 상세(개요 안내문 + 멤버 목록) 일부를 앱 색·글꼴로 재현했다. 예시 데이터는 Codex 1건 시험 결과를 바탕으로 만든 **가상의 상태**다.

| 안 | 파일 | 요점 |
|---|---|---|
| A. 상태 3단 배지 | `a-three-state.html` | 문장마다 `교차 검증됨` / `확인 필요` / `AI 초안` 배지. 상단 안내에 "AI끼리 대조 · 사람 검토 아님" |
| B. 요약 한 줄 | `b-summary-line.html` | 상단에 "10개 중 7개 교차 검증됨 · 1개 확인 필요" 요약, 배지는 문제 있는 문장에만 |
| C. 검토자 칩 | `c-reviewer-chips.html` | 문장마다 Claude·Codex·Gemini 판정 칩(✓ / ✗ / ? / 대기)을 그대로 보여 줌 |

**추천: A.** 사용자가 문장 하나만 봐도 믿어도 되는지 바로 알 수 있고, "AI 초안"이라는 지금 표시를 세 번째 단계로 그대로 이어 쓸 수 있다. B 는 깔끔하지만 어떤 문장이 검증됐는지 바로 안 보이고, C 는 정확하지만 비전문 사용자에게 칩 3개 × 문장 수가 너무 많다.

공통으로 지킨 표현 규칙: "사람이 검토함", "검증 완료", "정확함" 같은 말은 쓰지 않는다. "교차 검증됨" 옆에는 항상 "AI 모델끼리 · 공식 문서 대조"가 따라붙는다 (배지 툴팁과 상단 안내).

---

## 8. 기말 발표 Q&A 용 설명 (쉬운 말)

> "AI가 쓴 설명을 SAP 전문가가 아닌 제가 직접 다 검토하기는 어려웠습니다. 그래서 설명을 쓴 Claude 말고도 Codex(OpenAI)와 Gemini(Google), 회사가 다른 AI 세 개에게 같은 설명을 따로따로 보여 주고, SAP가 공개한 공식 문서 문장과 맞는지 확인하게 했습니다. 서로의 답은 보지 못하게 했고, AI가 '공식 문서의 이 문장이 근거'라고 내민 인용이 실제 문서에 있는지는 프로그램으로 다시 확인합니다. 두 AI 이상이 맞다고 하고 그 근거가 문서에서 확인된 문장에만 '교차 검증됨'을 붙이고, 의견이 갈리거나 근거가 없는 문장은 '확인 필요'로 남겨 제가 보고 고칠지 정합니다. 사람 전문가가 검토한 것은 아니기 때문에 화면에도 그렇게 쓰지 않았고, 공식 문서가 바뀌면 표시가 자동으로 다시 'AI 초안'으로 돌아갑니다."

---

## 9. 확인한 것 / 못 한 것

**확인함**
- 대상 파일·개수 (1절 표), `data/ko` 근거 필드와 `officialHash` 존재
- 로컬 공식 근거: 1.154 api.json 캐시 있음, 개념 문서는 목차만 있음
- Codex 1건 실제 실행: 72초, `--output-schema` 로 JSON 형식 강제 가능, read-only 샌드박스로 파일 수정 없이 실행됨
- `codex-cli 0.169.0`, `agy 1.5.26`, `claude 2.1.339` 설치

**확인 못 함**
- Gemini(`agy`) 실행·모델 ID 목록 (로그인 전)
- Claude 검토자 실행 시간 (이번에 안 돌림)
- Codex·Claude·Gemini 사용량 한도와 96파일 전체 실행 가능 여부
- 자동 번역 25,382줄 수치가 화면 데이터와 정확히 같은지 (추정치)
- Codex read-only 샌드박스에서 웹 문서를 받아 볼 수 있는지 (개념·ABAP 근거용)
