# 설계: UI5 개념 구역

상태: **3단계(설계·목업). 목업 버전 선택 승인 전.** 앱 코드는 쓰지 않았다. 기획은 [plan-ui5-concepts.md](plan-ui5-concepts.md).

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

## 2. 자료 모양

파일: `data/ui5/concepts.json` (UI5 버전과 무관). 빌드가 `public/data/ui5/concepts.json`으로 복사한다.

```json
{
  "title": "UI5 개념",
  "provenance": { "generator": "AI", "review": "draft", "executed": false, "note": "AI 초안·미검토", "checkedAt": "YYYY-MM-DD" },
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
    "related": ["binding-mode"],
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
- `group`은 `groups` 안, `related` id는 실제 항목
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
- [ ] **주인: 목업 버전 선택(추천 A)**
- [ ] 코드: `types.ts`, `data.ts`(loadConcepts), `routeState.ts`(`concept`, `cp`), `ModeTabs.tsx`, `shell/Concepts.tsx`, `App.tsx`
- [ ] `check-ui5-concepts.mjs`, `build-data.mjs` 복사
- [ ] 내용 12항목 작성(AI 초안)과 주인 확인
- [ ] 단위 테스트(주소, 자료 모양), E2E(검색, 상세, API 왕복, 390px), 문서 갱신
