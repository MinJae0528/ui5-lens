# 설계: UI5 개념 구역

상태: **3단계(설계·목업). A3·A4 선택 승인 전.** 앱 코드는 쓰지 않았다. 기획은 [plan-ui5-concepts.md](plan-ui5-concepts.md).

확정(2026-12-03 승인): UI5 탭의 찾는 방법에 "개념" 추가, 첫 12항목, 예제는 코드 보기만, 시험용 코드 틀은 제외.

## 1. 목업 3개

파일을 더블클릭하면 열린다. 12항목 중 4개(MVC 구조, View와 Controller, 바인딩 종류, Fragment와 Dialog)에 예시 내용이 있고 나머지는 "준비 중"이다. 관련 API 버튼은 목업에서 안내 글만 띄운다.

| 버전 | 파일 | 배치와 탐색 | 장점 | 단점 | 코드 크기(추정) |
| --- | --- | --- | --- | --- | --- |
| **A 목록과 상세** | [mockups/ui5-concepts-a-list-detail.html](mockups/ui5-concepts-a-list-detail.html) | 왼쪽 검색·그룹 칩·목록, 오른쪽 상세. 휴대폰은 목록 → 상세 | ABAP 사전과 같은 틀이라 익숙하고, 항목이 늘어도 그대로 | 개념 사이의 관계가 안 보임 | 작음~중간, 2~3일 |
| B 흐름 지도 | [mockups/ui5-concepts-b-flow-map.html](mockups/ui5-concepts-b-flow-map.html) | View·Controller·Model 지도에서 고르면 아래에 설명 | MVC 관계가 한눈에 | 검색 없음, 항목이 늘면 지도가 복잡, 새 배치 코드 | 중간, 3~4일 |
| C 단계별 읽기 | [mockups/ui5-concepts-c-step-reader.html](mockups/ui5-concepts-c-step-reader.html) | 번호 붙은 한 줄 목록을 펼쳐 읽고 이전·다음 | 처음 배우는 순서가 분명, 휴대폰에 자연스러움 | 두 칸 틀과 달라 API 상세를 열 때 화면 전환을 새로 정해야 함, 긴 스크롤 | 중간, 약 3일 |

**추천: A.** 지금 앱의 두 칸 틀과 ABAP 사전 코드를 그대로 따라가 가장 작고, 관련 API 상세로 갔다 돌아오는 흐름이 자연스럽다. B의 지도는 나중에 A의 첫 화면(상세가 비었을 때)에 넣을 수 있다.

캡처: `docs/assets/mockups/concept-{a,b,c}-{list,detail}-{desktop,desktop-dark,mobile}.png`

확인한 것(2026-12-03, Edge): 1280px 라이트·다크와 390px에서 가로 넘침 없음, 항목 4개 열기, 관련 API 버튼, A·C 검색, 콘솔 오류와 외부 요청 0. 실제 휴대폰과 스크린리더는 확인하지 않았다.

## 1-1. A 개선판: 관계가 보이는 목록과 상세

운영자 의견(2026-12-03): A는 개념끼리의 관계가 안 보인다. 개선판: [mockups/ui5-concepts-a2-relations.html](mockups/ui5-concepts-a2-relations.html)

- 상세가 비었을 때: View·Controller·Model 세 열의 관계 지도. 12항목과 관계 16개, 아래에 관계 이름 목록. "자주 나는 오류"로 가는 점선 4개는 관련 상자에 올렸을 때만 보인다.
- 상세: "이 개념과 이어지는 것"(먼저 알 것 → 지금 → 다음에 볼 것, 관계 이름). 눌러서 이동하고 "관계 지도에서 위치 보기"로 돌아간다.
- 목록: 항목마다 MVC 위치와 "먼저 알 것".
- 휴대폰(760px 이하): 선 대신 상자마다 "다음 →"을 글로 보여 준다.
- 문구는 [ui-copy-review.md](ui-copy-review.md)의 추천안을 적용했다.

관계의 순서와 이름은 AI가 정한 초안이다. 설명 내용은 4개 항목에만 있다. 상자 위치는 목업에서 손으로 정했으므로 코드 단계에서도 자료에 위치(`col`, `row`)를 둔다. 작업량 추정: 3~4일.

캡처: `docs/assets/mockups/concept-a2-{list,map,map-hover,detail}-*.png` (목록은 휴대폰, hover는 데스크톱만)

확인한 것(Edge): 1280px와 390px, 라이트·다크에서 가로 넘침 없음, 12항목 모두 지도에서 열리고 관계가 1개 이상, 선 16개, 관계 따라 이동, 콘솔 오류와 외부 요청 0. 실제 휴대폰과 스크린리더는 확인하지 않았다.

## 1-2. A3 관계 지도와 A4 백링크 (최신, 둘 중 선택)

운영자 의견(2026-12-03): A2 지도는 선이 다른 상자를 지나가 잘 안 보인다. 옵시디언의 백링크 같은 방식도 보고 싶다. 둘 다 A의 목록+상세 틀과 제안 문구를 쓴다. 관계의 순서·이름·연결 문장은 AI 초안이다. 옵시디언의 이름·로고·화면은 쓰지 않았다.

| 안 | 파일 | 방식 | 장점 | 단점 | 구현 크기(추정) |
| --- | --- | --- | --- | --- | --- |
| A3 관계 지도 | [mockups/ui5-concepts-a3-map-lanes.html](mockups/ui5-concepts-a3-map-lanes.html) | 직각 경로와 선 전용 통로. 화살표, 관계 이름은 지도 위 안내줄과 아래 목록 | 12항목의 순서를 한눈에 봄 | 상자 위치와 경로를 손으로 정함. 항목·관계가 늘면 다시 배치. 좁은 화면은 한 줄 배치라 순서가 목록과 다름 | 3~4일 |
| **A4 백링크 (추천)** | [mockups/ui5-concepts-a4-backlinks.html](mockups/ui5-concepts-a4-backlinks.html) | 설명 속 개념 이름이 링크. 가는 링크, 백링크(가리키는 문장), 지금과 이웃만 그린 그림, "뒤로: 이전 개념" | 본문에 링크를 쓰면 나머지가 자동 계산됨. 휴대폰과 데스크톱 모양이 같음. 왜 이어지는지 문장으로 보임 | 전체 그림은 없음. 설명 문장을 신경 써서 써야 함. 이웃이 아주 많으면 그림이 길어짐 | 2~3일 |

**추천: A4.** 선 겹침이 구조상 생기지 않고, 항목을 더해도 배치를 손대지 않는다. 전체 지도가 꼭 필요하면 A3의 지도를 A4의 처음 화면에 나중에 더한다(합치면 4~5일).

겹침 점검(Edge, 경로 좌표와 DOM 상자 영역 비교): 화면 폭 360·390(라이트·다크)·761·1000·1280(라이트·다크)·1600. 기본 상태, 상자마다 마우스를 올린 상태, 점선 포함. A3 112개 상태, A4 352개 상태에서 선이 연결 대상 아닌 상자를 지남 0건, 연결 대상 상자 안쪽 침범 0건, 선끼리 교차·겹침 0건, 상자 글자 잘림 0건, 가로 넘침 0건. 점검기에 일부러 잘못 그은 선을 넣으면 잡히는 것도 확인했다. 실제 휴대폰, 터치, 스크린리더는 확인하지 않았다.

A3는 1280px 이상에서 넓은 지도, 그보다 좁으면 한 줄 지도를 쓴다.

캡처: `docs/assets/mockups/concept-a3-{list,map,map-hover,detail}-*.png`, `concept-a4-{list,home,detail,detail-top,errors}-*.png` (list는 휴대폰만)

A4의 자료 모양: 항목에 `text`(설명, 링크는 `[[id|글자]]`)를 두고 `next[].id`와 링크가 같은지 점검한다. 백링크와 맥락 문장은 `text`에서 계산한다.

## 2. 자료 모양

파일: `data/ui5/concepts.json` (UI5 버전과 무관). 빌드가 `public/data/ui5/concepts.json`으로 복사한다.

```json
{
  "title": "UI5 개념",
  "provenance": { "generator": "AI", "review": "draft", "executed": false, "note": "AI 초안 · 사람이 검토하지 않음", "checkedAt": "YYYY-MM-DD" },
  "groups": ["구조", "데이터", "화면", "문제 해결"],
  "entries": [{
    "id": "binding",
    "group": "데이터",
    "term": "바인딩 종류",
    "summary": "한 줄 설명",
    "whenToUse": "언제 쓰나",
    "code": [{ "label": "Main.view.xml", "text": "<Text text=\"{/user/name}\" />" }],
    "notes": ["주의할 점"],
    "apis": [{ "name": "sap.ui.model.json.JSONModel", "why": "화면용 데이터" }],
    "next": [{ "id": "binding-mode", "label": "값이 흐르는 방향 정하기" }],
    "map": { "col": 3, "row": 3, "layer": "View ↔ Model" },
    "links": [{ "label": "공식 문서", "topic": "32자리 목차 키" }],
    "basis": "links 가 비었을 때 필수"
  }]
}
```

타입은 `src/types.ts`에 `ConceptEntry`, `ConceptDoc`으로 둔다. "바인딩 종류" 항목에는 속성·표현식·목록에 더해 요소(element) 바인딩을 함께 담는다(수업 대조에서 빠진 것으로 확인. 항목 수는 12 그대로).

## 3. 주소 규칙

| 변수 | 값 | 규칙 |
| --- | --- | --- |
| `m` | `concept` | `MODES`와 `UI5_MODES`에 추가 |
| `cp` | 항목 id | `^[a-z0-9-]{1,40}$`. 없는 id면 목록만 보임. `m=concept`일 때만 주소에 씀 |
| `api` | API 이름 | 관련 API를 누르면 설정. `m=concept`와 `cp`는 유지 |

- 예: `#?m=concept&cp=binding`, `#?v=1.154&m=concept&cp=binding&api=sap.m.List`
- 상세의 "목록으로"는 `api`만 지워 개념으로 돌아온다. 방문 기록에 추가해 뒤로 가기가 된다.
- 선택한 버전에 없는 API는 지금의 "이 버전에 없음" 화면이 처리한다.
- 검색어와 그룹은 ABAP 목록처럼 화면 상태로만 둔다.

## 4. 점검 규칙

`scripts/check-ui5-concepts.mjs`(새 파일). `build:data`에서 실행하고 단위 테스트에서도 모양을 확인한다.

- id 형식과 중복, 필수 칸(`group`, `term`, `summary`, `whenToUse`, `code`, `notes`, `apis`)
- `group`은 `groups` 안, `next[].id`는 실제 항목, `label` 필수, 순환 없음, 모든 항목은 관계가 1개 이상("먼저 알 것"은 `next`에서 계산)
- `apis[].name`은 기준 버전(1.154) 색인에 존재
- `links[].topic`은 기준 버전 문서 목차에 존재(주소는 화면이 만든다). 없으면 `basis` 필수
- 금지 정보: `check-abap.mjs`의 패턴과 로컬 `forbidden.local.txt`를 함께 쓴다
- 수업·평가용 코드 틀 금지: "시험" 낱말이 있으면 실패. 닮은 코드인지는 사람이 확인
- 예제 객체명은 `zdemo` 계열, 코드 블록 하나는 40줄 이하
- 예제는 실행하지 않으며 실행 버튼을 두지 않는다

## 5. TO DO

- [x] 기획과 결정 4가지 승인
- [x] 설계: 자료 모양, 주소 규칙, 점검 규칙
- [x] 목업 3개와 캡처
- [x] 운영자 의견 반영: A 개선판(관계 지도, 이어지는 것)과 문구 검토표
- [x] 운영자 의견 반영: A3 겹치지 않는 지도, A4 백링크
- [x] 운영자: A4 백링크 선택, 문구 추천안 전체 승인(2026-12-03)
- [x] 문구 적용과 시험 수정([ui-copy-review.md](ui-copy-review.md))
- [x] 코드: `types.ts`, `data.ts`(loadConcepts), `routeState.ts`(`concept`, `cp`), `route.ts`, `ModeTabs.tsx`, `domain/concepts.ts`, `shell/Concepts.tsx`, `App.tsx`
- [x] `check-ui5-concepts.mjs`, `build-data.mjs` 점검·복사
- [x] 내용 12항목 작성(AI 초안), 읽기 전용 보조 에이전트 1개의 사실 검토 반영
- [x] 단위 테스트, E2E(검색, 상세, 백링크, 뒤로 가기, API 왕복, 겹침, 390px), 문서 갱신
- [ ] **운영자: 내용 12항목 읽고 확인**(아직 사람이 검토하지 않음)

## 6. 구현 결과 (2026-12-03)

| 항목 | 결과 |
| --- | --- |
| 자료 | `data/ui5/concepts.json`: 12항목, 링크 16개. 목업의 `map` 칸은 쓰지 않아 빼고 `layer`, `text`, `start`, `docVersion`, `docBase`를 둠 |
| 겹침 | 실제 앱에서 1280·1000·901·390·360px, 12항목, 상자마다 올린 상태: 선-상자 겹침·선끼리 교차·글자 잘림 0건 (`scripts/e2e.mjs`) |
| 사실 검토 | 보조 에이전트가 1.154 공식 자료와 문서로 대조. 어긋난 문서 링크 4곳과 설명·예제 5곳을 고침. 예제는 실행하지 않음 |

A4 목업과 다르게 한 것:

- 상세에 **공식 문서** 절을 더했다. 설계의 `links`를 화면에서 열 수 있어야 해서다.
- 화면 틀(머리글, 탭, 두 칸, 900px 아래 한 칸)은 목업이 아니라 **지금 앱의 틀**을 그대로 썼다. 그래서 휴대폰 전환 폭이 760px이 아니라 900px이다.
- 목업의 알림창 대신 "함께 보는 API"를 누르면 **실제 API 상세**가 열리고 "← 개념으로"로 돌아온다.
- 개념 목록은 묶음 제목 없이 한 줄 목록이고 묶음은 위의 칩으로 거른다.
- 설명 문장의 조사는 문구 원칙에 맞춰 붙여 썼다.
