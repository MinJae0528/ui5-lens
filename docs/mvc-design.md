# ERP Lens MVC 역할 설계

구현 확인 기준일: 2026-11-05. 본문 표와 "현재 분리 수준"은 2026-12-15에 `src/` 파일을 직접 열어 다시 확인해 고쳤다. 구조도 그림은 11-05 그대로다([개발자 안내서](developer-guide.md) 2장이 가장 최신).

ERP Lens는 React 컴포넌트와 훅을 사용하여 화면, 상호작용 제어, 자료 및 도메인 로직을 나눈다. 고전적인 서버 MVC 프레임워크를 사용한 구현은 아니며, MVC의 책임 구분을 클라이언트 구조에 대응한 설계이다.

## 구조도

![ERP Lens MVC 역할 구조](assets/mvc-design.png)

[벡터 원본 SVG](assets/mvc-design.svg)

## 역할과 구현 위치

| 역할 | 구현 위치 | 책임 |
| --- | --- | --- |
| View | `src/App.tsx`, `src/shell/`, `src/detail/`, `src/Ask.tsx`, `src/ui.tsx` | 검색창, 후보 목록, 상세 탭, 출처·버전·한국어 상태 및 예제를 표시하고 사용자 동작을 전달한다. |
| Controller | `src/controller/useSearchController.ts`, `route.ts`, `routeState.ts`, `useRec.ts`, `useMemberRows.ts`, `useMemberRec.ts`, `useHybrid.ts`, `useTheme.ts`, `tcodeSearch.ts` | 입력 디바운스(120ms), URL 상태, 후보 선택과 복귀, 키보드 처리, 검색·추천 자료 로딩, 라이트·다크 선택 저장을 조율한다. `tcodeSearch.ts`는 순수 함수라 성격상 도메인에 가깝다. |
| Model | `src/types.ts`, `src/data.ts`, `src/domain/`, 정적 JSON | 데이터 규약, 자료 로딩과 캐시, 검색·추천·상속 병합·버전 상태·한국어 검토 상태 계산을 담당한다. |

## 주요 상호작용

1. 사용자가 View의 검색창에 `Table`을 입력한다.
2. Controller가 입력을 디바운스하고 URL 검색 상태를 갱신한다.
3. Model의 검색 함수가 선택 버전의 인덱스와 한국어 별칭을 사용해 후보를 계산한다.
4. View가 정식 이름과 용도를 포함한 후보 목록을 표시한다.
5. 후보 선택으로 API 상태가 바뀌면 상세 자료와 부모 체인, 한국어 해설을 조회한다.
6. 조회 결과와 검토 상태가 React 상태를 통해 화면에 반영된다.

## 도메인 로직의 분리

| 모듈 | 역할 |
| --- | --- |
| `domain/search.ts` | 이름·별칭 검색과 후보 순위 |
| `domain/memberIndex.ts` | 멤버 이름 검색, 종류 필터, 선언 클래스 그룹 |
| `domain/recommend.ts`, `memberRecommend.ts` | 공식 말뭉치와 용어 사전 기반 추천 |
| `domain/members.ts`, `hierarchy.ts` | 상속 관계와 멤버 병합 |
| `domain/life.ts` | 버전별 존재·도입·deprecated 상태 해석 |
| `domain/ko.ts` | 한국어 설명의 없음·초안·검토·재검토 상태 |
| `domain/topics.ts` | 문서 목차 탐색 |

도메인 함수는 화면과 네트워크에 직접 의존하지 않도록 구성되어 브라우저 없이 단위 테스트할 수 있다.

## 현재 상태와 알려진 예외 (2026-12-15 진단)

**등급: 대체로 분리(교과서 MVC 아님).** React 앱에 맞춘 변형이라, 화면(View)이 읽기 전용 순수 함수를 직접 부르는 것은 허용 범위로 봤다.

좋은 점
- `src/domain` 26파일에 `react`, DOM, `fetch` 사용이 0건이다(`grep` 확인).
- 단위 테스트 158개가 브라우저 없이 `node --test` 만으로 domain 을 시험한다(jsdom 없음).

알려진 예외 4가지
- `src/domain/help.ts:2` 가 `controller/routeState.ts` 를 가져온다(역방향).
- View 가 `data.ts` 의 `load*()` 를 직접 호출한다: 13곳/8파일(`shell/Abap.tsx:13,25,37`, `Concepts.tsx:12`, `Guide.tsx:13`, `Landing.tsx:11`, `detail/Detail.tsx:33`, `Life.tsx:9`, `App.tsx:37,50`, `Ask.tsx:22,74,109`).
- `shell/Abap.tsx:43-69` 에 검색·집계 같은 순수 로직이 있다(`matchAbap`, `abapNameHits`, `abapGroupCounts`, `tcodeGroupCounts`).
- `App.tsx:23-24` 가 localStorage 를, `App.tsx:101-119` 가 `history` 를 직접 다룬다.

고친다면: 8~10파일, 약 300줄을 옮기는 정도로 추정한다(동작 변경 없음). 추정이며 실제로 해 보지는 않았다.

## 현재 분리 수준과 개선 방향

일부 View 파일이 자료를 직접 불러온다(2026-12-15 확인): `App.tsx`(전역·버전 자료, 선택 버전의 localStorage 읽기·쓰기), `detail/Detail.tsx`(상세 자료), `detail/Life.tsx`(멤버 버전 이력), `shell/Abap.tsx`(ABAP·tcode·비교 자료와 `matchAbap`·`matchCompare` 검색 규칙), `shell/Guide.tsx`(목차), `shell/Concepts.tsx`(개념), `Ask.tsx`·`shell/Landing.tsx`(추천 평가 수치). 줄 번호는 개발자 안내서 2.3에 있다. 따라서 모든 View가 표시만 담당하는 엄격한 분리 상태는 아니다.

도메인은 React·`fetch`·`data.ts`를 가져오지 않지만, `domain/help.ts`가 `controller/routeState.ts`를 가져온다는 예외가 하나 있다.

향후 필요하면 로딩 책임을 전용 Controller 훅으로 옮길 수 있다. 이는 개선 제안이며, 현재 코드에 이미 반영된 구조로 설명하지 않는다.

관련 문서: [시스템 아키텍처](system-architecture.md), [프로젝트 설계서](project-design.md)
