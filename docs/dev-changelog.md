# 개발 변경 기록

## 2026-12-29 · 작은 단추 누르는 범위 확대 (10라운드, 자율)

- 무엇을: `styles.css` 의 `.tt-btn::after`(30x30 → 누르는 범위 44x44, `inset:-7px`)와 `.tog::after`(22x25 → 가로 28px, `inset:0 -3px`). 보이는 모양 변화 없음(캡처 비교).
- 한계: 목차 펼침 표시는 줄 높이가 25px 이라 세로를 늘리면 옆 줄과 겹쳐(시험해 보니 아래 줄이 클릭을 가져감) 가로만 넓혔다. WCAG 2.2 최소 24px 기준은 충족, 44px 권장에는 못 미침.
- 시험: 위 범위 가장자리 클릭이 그 단추만 동작함을 Playwright 로 확인, E2E 306/306.
## 2026-12-29 · 하고 싶은 일 탭을 열 때 임베딩 모델 미리 받기 (화면·문구 변경 없음)

- 무엇을: `App.tsx` 가 `mode === 'feature'` 일 때 `data.ts` `preloadFeature()` 로 모델·합성 질문·연관 사전을 입력 전에 받는다. 첫 화면·이름 검색 다운로드는 그대로.
- 수치: 입력 4초 뒤 질문→결과 중앙값 8,719ms → 6,907ms(제한 회선, 로컬 빌드). 색인까지 전부 받는 안은 6,310ms 이지만 약 1.5MB 를 더 받아 기각. 문서 embed-static-2026-12-29.md.
- 시험: 단위 191, E2E 306/306, 한글 조합 통과. 실행한 SQL: 없음.

## 2026-12-29 · 긴 꼬리 3차: 자체 학습 정적 임베딩 (운영자 지시, 화면·문구 변경 없음)

- 무엇을: `train-embed.mjs` 가 공식 영어·한국어 설명 쌍과 합성 질문으로 64차원 정적 임베딩(`data/embed-model.bin`)을 학습, `build-data.mjs` 가 `embed-model.bin.gz`(245KB)로 배포. `src/domain/embed.ts`, `recommend.ts` `P.emb`, `memberRecommend.ts` `MP.emb` 가 어휘 점수에 코사인을 선형 결합. 어휘 후보가 없으면 결합 안 함, 로드 실패 시 이전과 동일. CSP·wasm 변경 없음.
- 왜·수치: [embed-static-2026-12-29.md](embed-static-2026-12-29.md). 긴 꼬리 top-3 컨트롤 22→40/97, 메서드 42→53/123. 메서드 보류 25→24/31(-1, 기준 미달 표기). 첫 검색 전송 +241KB.
- 시험: 단위 184→190, E2E 296/296, 한글 조합 통과. 실행한 SQL: 없음. 긴 꼬리를 보고 고른 설정 누적 약 60개.

## 2026-12-29 · 모든 경로에 CSP 아닌 안전 헤더 (9라운드, 자율)

- 무엇을: `vercel.json` 맨 앞에 `/(.*)` 규칙(X-Content-Type-Options nosniff, Referrer-Policy strict-origin-when-cross-origin, Permissions-Policy)과 `public/_headers` 의 `/*` 규칙. 기존 `/`, `/index.html`, `/example-runner.html`, `/assets` 규칙은 그대로. 시험 `test/csp.test.ts` 추가(맨 앞 규칙, CSP·X-Frame-Options 를 전체에 걸지 않음).
- 확인 못 함: 운영 반영 결과(미리보기는 인증 보호). 배포 뒤 `curl -I` 로 /nope, /, /example-runner.html(Referrer-Policy 가 no-referrer 로 남는지) 확인 필요.

## 2026-12-29 · 문서 목차 복원 (9라운드, 자율, 주인이 SAP-docs/sapui5 CC-BY-4.0 확인)

- 무엇을: `scripts/gen-topics-sapui5.mjs` 로 SAP-docs/sapui5 `docs/index.md` 의 제목·계층과 각 파일 첫 줄 loio 키만 뽑아 `data/openui5/1.154/topics.index.json.gz`(53KB) 로 커밋. 기존 `build-data.mjs` 가 이 파일을 읽어 `topics.json.gz`(방문 시 목차 탭을 열 때만 받음)와 `counts.topics` 를 만든다. 배포·빌드 중 외부 요청 없음. 첫 화면 다운로드 변화 없음.
- 출처 표기: NOTICE, LICENSES/CC-BY-4.0.txt(원본 LICENSE 와 같은 내용), 문서 목차 화면 하단(`GuideCredit`). 저작권 문구는 REUSE.toml 그대로. 받은 시점 커밋 913009e3b095(2026-12-02).
- 한계: 최신 문서 하나뿐이라 1.154 에만 두고, 다른 버전은 `counts.topics` 0 이라 #68 의 숨김이 동작. 키가 없는 7개 항목은 제외. 목차 1,774개, 키 중복 0.
- 시험: E2E 17g 로 교체(목차·출처·링크 형식·1.153 숨김과 m=guide 안내), 306/306.

## 2026-12-29 · 한국어 404 페이지 (9라운드, 자율)

- 무엇을: `public/404.html` 추가(Vercel 이 없는 주소에 그대로 내줌). 스크립트·스타일·폼·외부 주소 없음. 호스트 헤더(CSP 등)는 404 응답에 안 붙으므로 앱과 같은 CSP 를 meta 로 넣음(`test/csp.test.ts` 가 `src/security/csp.ts` 값과 같은지와 금지 요소 없음을 검사). vercel.json·_headers·csp.ts 는 변경 없음(완화 없음).
- 확인 못 함: 운영 배포 후의 실제 응답(로컬은 vite preview 가 없는 주소에 index.html 을 내려 404 를 재현 못 함, /404.html 을 직접 열어 확인). 캡처 docs/screenshots/notfound404-*.png.

## 2026-12-29 · 화살표 기호 문구 정리 (9라운드, 자율, 주인이 화살표를 싫어함)

- 바꾼 것: 단추 앞뒤의 ← → ▸ ▶ 와 위치 표시 › 를 제거(구분은 / ). 접근성 이름의 → 도 글로 바꿈. E2E 의 단추 글자 일치 3곳을 새 글자로 고침.
- 남긴 것(의도): 목차 트리의 펼침·접힘 표시(▸ ▾)와 상세 탭의 ▾ 는 기능 표시라 유지. 메서드 시그니처·코드 주석의 → (반환형 표기), 한국어-영어 대응 표시(Ask), ABAP 입력→열리는 항목 도식(hop)은 내용 표기라 유지.

## 2026-12-29 · 없는 버전·개념·ABAP 주소 한 줄 안내 (8라운드)

- 무엇을: `App.tsx` 에서 route.v 가 버전 목록에 없거나, 개념·ABAP 항목 자료를 받은 뒤에도 id 가 없으면 상세 영역 맨 위에 `.notice[role=status]` 한 줄. 문서 가이드(tp)는 목차 자료가 앱에 없어(topics 0, OpenUI5 전환 때문) 대상에서 제외.
- 발견: 모든 버전의 meta.counts.topics 가 0 이라 "공식 문서 목차" 모드에는 목록이 없고 안내만 나옴(다음 후보).

## 2026-12-29 · 목차 자료 0개일 때 "공식 문서 목차" 방식 숨기기 (8라운드, 자율)

- 원인: 12/24 OpenUI5 이전(PR #43)부터 `fetch:topics` 가 안내만 출력해 모든 버전의 `meta.counts.topics` 가 0. 화면은 빈 목록과 모순된 안내문("왼쪽에서 항목을 고르면…")을 보였다.
- 무엇을: `App.tsx` 의 `guideOn = (meta.counts.topics ?? 0) > 0` 로 `ModeTabs`, `Landing`(다른 방법·데이터 기준 줄), `Help`(표·절 제목·바로가기)에서 숨김. 자료가 생기면 자동으로 다시 나타남. `m=guide` 주소는 왼쪽 칸 한 줄 안내(`.notice role=status`)와 첫 화면. 공식 문서 링크는 그대로.
- 시험: E2E 탭 4개·사용법 바로가기 10개·17g(숨김과 주소 안내)로 고침. 캡처 docs/screenshots/hideguide-*.png.
- 조사(구현 안 함): 목차를 다시 채울 합법 출처 후보는 SAP-docs/sapui5(CC-BY-4.0)의 docs/index.md. OpenUI5 저장소 docs/ 에는 개발자 가이드 목차가 없음.

## 2026-12-29 · 검색 카드 반복 문장 제거 (7라운드, 주인 승인, 목업 round6-card-and-tabs.html 대로)

- 무엇을: `Card.tsx` 에서 사용 상황 설명(ku)이 없고 한국어 요약(tk)만 있는 카드는 `card-use` 줄을 그리지 않음. ku 가 있거나 tk 도 없는 카드는 그대로.
- 측정(Chrome): 카드 높이 171→125px(상세 없음, 요약 있음), 195→148px. 화면 안에 완전히 보이는 카드 수 2→3. 캡처 docs/screenshots/cards-*.png

## 2026-12-29 · 내용 없는 쓰기 전 확인·예제 탭 숨기기 (7라운드, 주인 승인, 목업 round6-card-and-tabs.html 대로)

- 무엇을: `Detail.tsx` 에서 한국어 자료에 사용 조건(usage 세 목록 중 하나)·예제가 있을 때만 탭을 그림. 한국어 자료를 못 불러온 경우(koError)와 주소로 그 탭을 연 경우는 보임.
- 시험: E2E 11d 3건(sap.f.Card 9개, sap.m.Table 11개, tab=examples 주소). 캡처 docs/screenshots/tabs-*.png

## 2026-12-29 · 긴 꼬리 2차: 한국어→영어 용어 연관 사전 (운영자 지시, 화면·문구 변경 없음)

- 무엇을: 공식 영어 설명과 번역된 한국어 설명의 정렬 쌍 10,718개에서 한국어 2-그램→영어 낱말 연관(PMI 형태)을 빌드 때 학습해 `public/data/assoc.json`(gzip 33KB)으로 배포(`src/domain/assoc.ts`, `build-data.mjs`). 추천(`recommend.ts` `P.exp`, `memberRecommend.ts` `MP.exp` = 1)이 질문의 한국어 조각에서 영어 낱말을 만들어 기존 영어 이름·설명 점수식으로 더한다. 파일이 없으면 이전과 같다.
- 왜·수치: [longtail-assoc-2026-12-29.md](longtail-assoc-2026-12-29.md). 긴 꼬리 top-3 컨트롤 21→22%, 메서드 22→34%, top-5 컨트롤 31→38%, 메서드 28→46%. 보류 top-3 컨트롤 43→45/55, 메서드 23→25/31. 하고 싶은 일 첫 검색 전송 +34KB(로컬 gzip).
- 시험: 단위 181→184, E2E 296/296, 한글 조합 시험 통과. 실행한 SQL: 없음.
- 기각한 시도(RRF, 어근, 가중 변경 등)는 문서에 기록. 긴 꼬리를 보고 고른 설정 누적 약 50개.

## 2026-12-29 · 별칭 한 글자 부분 일치 버그 수정, 별칭 4개 추가 (6라운드)

- 무엇을: `search.ts` 한 글자 별칭은 검색어 낱말과 같을 때만 일치. `aliases.json` 에 탭·폼·앱·뷰 추가. 단위 시험 2건.
- 버그 원인: `q.includes(t)` 가 검색어에서 공백을 지운 문자열에 대해 돌아 "표시" 안의 "표"가 맞았다. 운영에서 "표시" → Table 2건으로 재현.
- 진단·제안: quality-round6-diagnosis-2026-12-29.md

## 2026-12-29 · 긴 꼬리 평가 세트와 자동 파생 (운영자 지시, 화면·문구 변경 없음)

- 무엇을: (1) `data/external/tail-codex.json` 긴 꼬리 평가 전용 세트(컨트롤 97·메서드 123, Codex 출제, 정답 존재 자동 검증). (2) 합성 질문이 없는 클래스·멤버는 공식 한국어 설명을 절 단위로 따로 색인해(`autoPieces`, 별도 GramIndex) 합성 문장처럼 겹침 점수를 낸다. 합성 질문이 질문과 이미 잘 맞으면(≥ `AUTO_TAU` 0.25) 쓰지 않고, 메서드의 클래스 문맥 계산은 쓰지 않는다.
- 왜·수치: [longtail-eval-2026-12-29.md](longtail-eval-2026-12-29.md). 긴 꼬리 top-3 컨트롤 15→22%, 메서드 13→22%, 보류는 그대로. 전송 증가 없음(이미 받는 한국어 설명 사용).
- 시험: 단위 180→181, E2E 293/293, 한글 조합 시험 통과. 실행한 SQL: 없음.
- 원인(시도 1~4): 합성 문장이 있는 항목만 1.5배가 되어 없는 항목이 밀려 긴 꼬리가 합성 질문 없을 때보다 낮았다.

## 2026-12-29 · 첫 화면 CLS 0.061 → 0 (5라운드)

- 무엇을: 로딩 상자(`.center-state`)에 `.grow { flex: 1 }` 추가(App.tsx 한 곳, styles.css 한 줄). 원인은 로딩 중 footer 가 상자 바로 아래에 있다가 Shell 이 뜨며 맨 아래로 이동한 것.
- 측정: Lighthouse 모바일 모의 3회 CLS 0.061→0, 성능 96→97. 자세히는 quality-round5-cls-2026-12-29.md

## 2026-12-29 · 추천 정확도 개선: 합성 질문 색인, 후보 문턱, 모델 파일 축소 (운영자 지시 "추천 정확도 최우선", 화면·문구 변경 없음)

- 무엇을: (1) `data/synthetic/*.txt` 에 AI 가 공식 이름·설명을 근거로 쓴 합성 질문(클래스 222개, 멤버 442줄)을 두고, 빌드가 이름을 1.154 공식 자료와 대조해 `public/data/rec-syn.json` 으로 배포. 추천이 질문과 가장 비슷한 합성 문장을 가진 클래스·멤버의 한국어 겹침 점수를 올림(`recommend.ts` `SYN_WEIGHT` 1.5, `memberRecommend.ts` `M_SYN` 3). (2) 메서드 추천: 낱말이 안 겹쳐도 한국어/합성 문장과 0.4 이상 겹치면 후보(`MP.gate`). (3) 추천 모델 가중치를 소수 둘째 자리로(`roundModel`, 배포 파일과 평가 모두). (4) 점수 계수를 `P`·`MP` 객체로 모음(기본값은 이전과 같음, 실험 스크립트용).
- 왜·수치: [recommend-accuracy-2026-12-29.md](recommend-accuracy-2026-12-29.md). 보류용 컨트롤 상위3 41→43/55, 상위5 45→49, 메서드 상위3 14→23/31, 상위5 16→27(표본이 작아 ±1문항은 잡음, 합성 질문 대상이 평가 정답과 거의 겹침). 하고 싶은 일 첫 검색 전송 1,369KB→1,328KB(로컬 gzip), 모델 브로틀리 −65.8KB, 합성 질문 +19.0KB.
- 시험: 단위 175→180, E2E 293/293, 한글 조합 시험 통과, 타입 검사 통과. 화면에 공개되는 정확도 수치 파일은 갱신하지 않음. 실행한 SQL: 없음.
- 버그 원인(5번): 메서드 후보 조건이 "낱말이 하나라도 겹쳐야 함"이라 합성 문장과 거의 같은 질문도 낱말(예: "컨트롤러")이 사전에 없으면 후보에서 빠졌다.

## 2026-12-29 · 상세 직접 열기 순서 조정 (4라운드 1)

- 무엇을: 조상 블록 병렬 요청(색인 x 로 체인 예측), Detail 조각·블록 위치표 미리 받기(주소에 api 있을 때만), 멤버 색인은 첫 상세 뒤에 받기(최대 4초), 전체 받기 경로 요청 공유. 자료 파일 불변.
- 측정: 상세 표시 5.66→3.71초, 목록 5.85→6.27초(1.6Mbps/150ms, 3회 중앙값). 자세히는 quality-round4-detail-order-2026-12-29.md
- 버그 원인(시험 중 발견): 전체 받기 경로에 짧은 응답을 공유 저장하면 다시 시도가 영영 실패 → 짧은 응답은 저장하지 않음.

## 2026-12-29 · 글자 대비 5곳 + 버전 점 간격 (운영자 승인, 목업 contrast-and-touch.html 대로)

- 무엇을: 라이트 `--muted` #5f6b7e → #4f5b6e, `.gchip span` opacity .75 → .85, `.dots` gap 3px → 10px (src/styles.css 3줄). 다크 토큰·점 크기는 불변.
- 측정(Chrome, 실제 화면): 비활성 탭 3.70→4.72, UI5 버전 라벨·범위 표시·칩 4.39→5.59, 흰 패널 5.40→6.88, 다크 ABAP 칩 개수 4.37→5.20. 점 중심 간격 17→24px.
- 캡처: docs/screenshots/contrast-before.png, contrast-after.png

## 2026-12-24 · 이름으로 찾기 결과 0개일 때 하고 싶은 일 추천 3개 표시 (운영자 승인, 목업대로)

- 무엇을: `NameResults` 의 "결과 없음" 상자를 목업 [name-empty-suggest.html](mockups/name-empty-suggest.html) 의 "제안" 모양으로: 짧은 안내 + "하고 싶은 일로 찾으면 이런 후보가 나옵니다 [이름 일치 아님]" 후보 3개(이름, 추천 이유) + "더 보기 (하고 싶은 일로 찾기로 이동)". 후보가 없으면 옛 안내와 파란 버튼 그대로. 컨트롤러에 `suggest`(이름·멤버 결과가 모두 0개이고 멤버 색인을 받은 뒤에만 `useRec` 실행), 추천 이유 조각은 `domain/recWhere.ts` 로 분리해 추천 카드와 공유.
- 내려받기: 결과가 있는 검색은 추천 자료를 받지 않는다(E2E 에서 추천 모델 요청 0건 확인). 0개일 때만 `useRec` 가 받으며 하고 싶은 일 탭과 같은 캐시를 쓴다. 번들 JS 는 gzip 으로 약 +0.4KB.
- 시험: E2E 283 → 288개(이전 "추천을 몰래 섞지 않음" 시험을 새 동작으로 교체), 단위 171 → 172개, 한글 조합 시험 통과. SQL 없음.

## 2026-12-24 · 품질 2라운드: 첫 번들 줄이기, 추천 모델 파일 줄이기, 접근성 (운영자 위임, 화면 모양·동작 동일)

- 무엇을: (1) 상세·ABAP·개념·문서 가이드 화면을 `src/shell/lazy.tsx` 로 쓸 때 따로 내려받게 하고, 그 화면들의 자료 불러오기 훅은 `abapData.ts`·`conceptsData.ts` 로 분리. (2) 추천 분류 모델을 무손실 v2 모양(`packModel`)으로 저장해 `recipe-model.v2.json`(압축하지 않은 JSON, 호스트가 브로틀리로 전송)로 배포. (3) 추천 카드 `aria-label` → `aria-labelledby`+`aria-describedby`, 보이지 않는 `h1`, 결과 구역 제목 `aria-level=2`.
- 왜·수치: [quality-round2-2026-12-24.md](quality-round2-2026-12-24.md). 첫 JS 124KB → 98KB(전송), 하고 싶은 일 첫 검색 전송 1,540KB → 1,369KB(로컬 미리보기, gzip 전송 기준).
- 시험: 단위 162 → 171개(모델 묶기·풀기 무손실, 첫 번들 보호, 접근성 속성). E2E 283개 모두 통과, 검색창 한글 조합 시험 통과. 추천 평가(`eval-split`) 전후 출력 동일.
- 버그 원인: 설명서 버튼 초점 시험이 한 번 실패했다. `openHelp` 가 열자마자 닫기 버튼에 초점을 주는데 HelpPanel 을 lazy 로 바꾸면 아직 그려지기 전이라서. HelpPanel 은 lazy 에서 뺐다. 실행한 SQL: 없음.

## 2026-12-24 · 품질 1라운드: 접근성·검색·문서 정정 (운영자 위임, 화면 구조·디자인·문구 변경 없음)

- 무엇을: `index.html` 에 빈 아이콘(`data:,`)·설명 메타, 본문 `div` → `main`, 검색창 `aria-controls` 는 목록이 있을 때만, 하이브리드 추천 카드 `aria-label` 이 보이는 글을 포함하도록, `search()` 가 모듈 경로(`sap/m/Button`)도 인식, `data/aliases.json` 별칭 10개(한글 소리 표기), README 숫자 정정.
- 왜·수치: [quality-round1-2026-12-24.md](quality-round1-2026-12-24.md). 이름 검색 흔한 입력 45개 중 0건 15 → 4, Lighthouse(홈) 접근성 99 → 100·권장사항 96 → 100·SEO 90 → 91(로컬 빌드), 첫 방문 404 1건 제거.
- 시험: 단위 테스트 162 → 167개(모듈 경로 2, 별칭 사전 2, 첫 화면 문서 1). E2E 는 돌리지 않음.
- 버그 원인: `aria-controls` 가 `#cands` 로 고정이었는데 그 요소는 이름 검색 결과가 있을 때만 생김. 하이브리드 카드 이름표는 `${클래스} ${멤버}` 로 보이는 `클래스#멤버` 와 달랐음. 실행한 SQL: 없음.

## 2026-12-24 · API 자료 출처를 OpenUI5 로 변경, 배포 때 외부 수집 중단 (운영자 승인: "추천대로 옮겨줘")

- 왜: SAP 이용 약관 제4항(자동 수집·저장·재배포 금지)과 부딪힐 수 있어서([자료 출처와 이용 조건](data-sources-and-terms.md)). 조사와 계획: [openui5-migration-plan-2026-12-24.md](openui5-migration-plan-2026-12-24.md).
- 바꿈:
  - `scripts/gen-openui5-api.mjs` 새로 만듦: `@openui5/*` npm 패키지(UI5 CLI 4.1.0 의 `ui5 build jsdoc`)로 `api.json` 을 만들어 `data/openui5/<마이너>/` 에 gzip 저장. 20개 마이너(1.130, 1.133, 1.135, 1.136, 1.139~1.154) 전부 성공. `data/versions.json` 에 `openui5: true` 표시를 추가하고 `build-data` 는 그 표시가 있는 버전만 쓴다. `hosted` 는 "ui5.sap.com 이 호스팅했던 버전"이라는 옛 뜻 그대로(예제 실행 주소 경로용)다.
  - `scripts/paths.mjs`: 원본 위치를 로컬 캐시에서 `data/openui5` 로. `scripts/fetch-api.mjs`, `fetch-topics.mjs` 는 안내만 출력하고 성공 종료(옛 Build Command 가 그대로 성공하도록). 문서 목차는 저장소에 없다.
  - `scripts/build-data.mjs`: `module:sap/f/gen/...`(UI5 웹 컴포넌트 래퍼, restricted)는 이전 자료에 없던 항목이라 제외. `MT_PRUNE=1` 로 쓰이지 않는 번역 줄을 정리하는 기능 추가. `NOTICE`·Apache-2.0 전문을 `data/` 에 복사. `scripts/check-ui5-concepts.mjs`: 목차 파일이 없으면 주제 링크 대조를 건너뜀(확인 못 함으로 출력).
  - `data/mt/ko.jsonl` 44,877줄 → 19,600줄(SAPUI5 전용 클래스와 20개 버전에 안 쓰이는 번역 제거). `data/recipes.json` 의 `chart` 레시피 삭제(정답 `sap.viz.ui5.controls.VizFrame`·`sap.chart.Chart` 가 SAPUI5 전용이고, OpenUI5 안에 대체로 쓸 근거가 확인된 클래스 없음: `sap.ui.mdc.Chart` 는 내부 차트 프레임워크를 감싸는 래퍼라고 설명돼 대체로 보지 않음). 학습 표현·모델(`recipe-train.json`, `data/external/train-codex.json`, `recipe-model.json` 재학습)에서도 제거. `data/intents.json` 에서 SAPUI5 전용 용어 vizframe, backend, timeline, barcode, scan, donut 와 그것만 가리키던 항목(타임라인, 시간 순서 2개, 바코드, 도넛) 삭제.
  - 평가: `scripts/sapui5-only.mjs` 로 정답이 모두 SAPUI5 전용인 질문을 따로 세고 점수에서 뺌(`eval-recommend/-member-recommend/-holdout/-hybrid`). 화면에 보이는 평가 결과(`data/recommend-eval-result.json`, `recommend-members-eval-result.json`)는 다시 측정해 바꿈. `data/external/test-result.json`(하이브리드, 한 번만 재는 시험)은 다시 재지 않음.
  - 화면 문구(구조·디자인 그대로): Guide.tsx 목차 없음 안내, Landing.tsx "공식 자료 수집"→"자료 생성"과 출처 문구, Scope.tsx 버전 안내, Life.tsx·MemberPage.tsx·Versions.tsx 의 "서버에 없는/호스팅되지 않은" 표현.
  - `scripts/e2e.mjs`: 31개 버전·1.71·1.38·1.120 등에 묶인 시험을 20개 버전(1.130~1.154)과 새 기준(sap.f.HeroBanner 1.152, sap.m.Button badgeStyle 1.133)으로 바꿈. 문서 가이드 목차 트리 시험은 목차 자료가 없어 "없음 안내" 시험으로 대체.
- 확인하지 못한 것: 1.130 미만 버전 생성(1.120, 1.71 은 실패 확인), Vercel 실제 Build Command·빌드 시간 한도.
- 버그 원인·SQL: 없음.

## 2026-12-24 · 기능 추천 정확도 개선 2차: 한국어 설명 대체 경로, 길이별 가중치 (운영자 요청)

- 무엇을: (1) `recommend.ts` — 사전·영어 낱말이 없는 질문도 한국어 설명 2-그램 겹침(`KO_ONLY_MIN` 0.12 이상)만으로 후보를 낸다(`koOnly`). (2) 한국어 설명 가중치를 질문 길이에 따라 30(짧은 질문) → 90(공백 뺀 16자 이상)으로 올린다(`koWeight`). (3) `memberRecommend.ts` — 같은 대체 경로(`MEMBER_KO_ONLY_MIN` 0.3)와 `M_KO` 25 → 40. (4) `data/intents.json` 에 3항목(별 모양→rating/star, 월 단위→month/calendar, 보조 정보 영역→side/content). 영어 용어는 각각 공식 설명(RatingIndicator "stars", CalendarMonthInterval "months", DynamicSideContent "side content")에 있는 말이며 빌드가 검증한다.
- 왜: 평가 세트 `holdout-codex.json` 에서 컨트롤 상위3 63%, 메서드 35% 였고, 실패 상당수가 "사전에 없는 말 → 모르는 질문"으로 끝나거나 한국어 설명 신호가 약해 순위가 밀린 것이었다.
- 평가 방식: `scripts/eval-split.mjs` 추가. 같은 세트를 `splitOf(질문)` 으로 개선용(dev, 컨트롤 59·메서드 47)과 보류용(test, 컨트롤 61·메서드 32)으로 나눈다. 보류용 질문은 출력하지 않는다. 보류용 점수가 오르거나 같을 때만 채택. 결과는 `data/recommend-split-result.json`.
- 시험: `test/recommend.test.ts` 3개, `test/members-search.test.ts` 1개 추가(대체 경로 추천, 무관한 질문은 모름·빈 결과, 가중치 범위).
- 알려진 한계: 보류용 메서드 질문 32개, 컨트롤 61개라 표본이 작아 ±1문항(3%p 안팎)은 잡음이다. 무관한 질문("오늘 점심 뭐 먹지")에 메서드가 우연히 걸리는 경우가 일부 남아 있다(개선 전에도 있었음). 화면에 공개하는 수치(`recommend-eval-result.json`)는 이번에 바꾸지 않았다(개선용 절반이 섞여 있어 부풀려지기 때문).
- CI 보안 점검 실패 대응: `npm audit` 가 vite 8.3.0~8.3.6 의 개발 서버 원격 코드 실행 권고(GHSA-p4f5-76q4-ffq7, 높음 이상)를 새로 잡아 CI 가 실패했다. `npm audit fix` 로 `package-lock.json` 의 vite 를 8.4.5 로 올렸다(package.json 은 그대로). 배포 번들은 방문자에게 개발 서버를 노출하지 않으므로 실제 노출은 개발 중에만 해당. 이 변경으로 번들 JS 가 약 8 kB 줄었다(vite 내부 변화).
- 실행한 SQL: 없음.

## 2026-12-17 · 검색창 조합 입력이 옛 값으로 덮이던 버그 수정 (운영자 승인)

- 원인: `useSearchController` 가 입력 120ms 뒤 `q` 를 URL 에 쓰고, `useEffect(() => setDraft(q), [q])` 로 그 값을 입력창에 다시 썼다. 화면을 그리느라 바쁜 사이(첫 글자 뒤 멤버 색인 처리 등)에 다음 글자가 들어오면 옛 `q` 가 새 입력을 덮었고, 한글은 조합이 깨져 자모가 남았다.
- 바꿈: 입력창이 만든 값(`ownQ`)이 돌아온 경우는 입력창에 쓰지 않는다. 뒤로·앞으로, 주소 수정은 그대로 반영한다.
- 시험: `scripts/test-ime.mjs`(실제 브라우저, CI 에 추가). 수정 전 "ㄷ댓ㄱ글" FAIL, 수정 후 "댓글" PASS. SQL 없음.

## 2026-12-16 · 화면 하단 저작권 표시 (운영자 승인)

- 바꿈: `src/main.tsx` 에 `<footer className="legal">` 추가(불러오는 중·오류 화면 포함). `src/styles.css` 는 `#root` 를 세로 flex 로 하고 `.app` 을 `height: 100%` 에서 `flex: 1` 로 바꿔 한 줄만큼 본문이 줄어들게 함(겹치지 않음).
- 왜: SAP Copyright 페이지의 저작물 식별 문구(운영자가 전달). 상표 문단, README 고지, 주소 변경은 이번에 하지 않기로 함. 이 표시는 SAP 이용 약관 제4항 확인과는 별개. SQL 없음.

## 2026-12-15 · README 개발자용 절 분리, 검색 설명 정정, SAP 약관 조항 반영 (문서만, 앱 코드·화면·데이터 변경 없음)

- 바꿈: README "개발자용: 실행과 구조" 절 전체(78줄: 실행·검증·하고 싶은 일로 찾기 평가·버전 범위·구조·데이터 원칙)를 `docs/developing.md` 로 그대로 옮기고 README 에는 "개발자라면" 링크 한 줄만 남겼다(옮긴 글의 상대 링크 1곳만 폴더 기준으로 고침). README 목차 앵커와 `docs/README.md` 목록 갱신. 다른 문서에 그 절을 가리키는 앵커는 없었다.
- 핵심 기능 첫 항목: "하나의 검색창"은 실제 화면과 달랐다. `src/shell/ModeTabs.tsx`(탭 "이름으로 찾기"·"하고 싶은 일로 찾기"), `src/shell/Landing.tsx`(화면 제목 "이름을 알면 바로 찾기"·"무엇을 만들고 싶으세요?"), `src/App.tsx`(입력칸 안내), `src/Ask.tsx`("추천한 이유"·"생성형 AI 아님")를 읽고 다시 썼다. "숨기지 않고 적습니다." 문장 삭제.
- 약관: README 한계 표, 고지, `docs/data-sources-and-terms.md` 3장, `glossary.md`, `developer-guide.md` 5장을 SAP 웹사이트 이용 약관 제4·11·2항 수준으로 갱신(운영자가 2026-12-15 에 직접 읽은 내용). robots.txt(`Disallow: /docs/` 만)와 받는 주소는 `scripts/fetch-api.mjs`·`fetch-topics.mjs` 코드로 대조. 위반 단정·안전 단정 모두 쓰지 않음.
- 확인 못 한 것: api.json 이 OpenUI5(Apache 2.0) 범위인지, ui5.sap.com 별도 약관, 약관 원문 직접 열람(403), 법률 판단. 발표(12/17) 뒤 확인. SQL 없음.

## 2026-12-15 · SAP 이용 조건 고지 갱신, 자료 출처 문서, MVC 예외 정리 (문서만, 앱 코드·화면 변경 없음)

- 바꿈: `README.md` 한계 표 "SAP 이용 조건" 행과 고지 문단, `developer-guide.md` 5장 2번 행, 새 `docs/data-sources-and-terms.md`, `docs/README.md` 목차, `glossary.md`(스크래핑, OpenUI5 와 SAPUI5, Apache 2.0), `mvc-design.md` "현재 상태와 알려진 예외".
- 확인한 것: SAP 웹사이트 약관에 비상업적 조건·자동 데이터 추출 금지 조항이 있다는 검색 요약. OpenUI5 저장소는 Apache-2.0(GitHub API 직접 확인). 데이터 경로 존재와 개수(ko 96, abap 100/20/15, 개념 12)와 MVC 줄 번호는 main 에서 다시 확인.
- 확인 못 한 것: 약관 원문(sap.com 403), ui5.sap.com 적용 여부, SAPUI5 전용 라이브러리 라이선스, `api.json` 생성 과정. 법률 자문 아님. 발표(12/17) 뒤 확인 예정. SQL 없음.

## 2026-12-15 · 문서 정리: README 홍보용 재작성, 용어집, MVC 사실 확인 (문서만, 앱 코드·화면·데이터 변경 없음)

- 바꿈: `README.md` 를 문제, 해결, 핵심 기능, 바로 써 보는 법, 믿을 수 있게 만든 장치, 자동 갱신 흐름, 한계 순으로 다시 썼다(개발자용 실행·구조는 아래쪽에 유지). `docs/glossary.md` 용어집 신설(60개 용어). `docs/README.md` 문서 목록을 현재 파일에 맞게 다시 만들고 `developer-guide.md` 에 목차를 넣었다. 낡은 숫자(`testing.md`, `implementation-status.md`, `development-process.md`, `developer-guide.md`)에는 기준일과 2026-12-15 현재 값을 병기했다.
- MVC 확인: `developer-guide.md` 2.2·2.3, `mvc-design.md` 를 `src/` 파일과 대조해 고쳤다(자료 직접 로딩 파일 목록과 줄 번호 보강, `domain/help.ts` 가 `controller/routeState.ts` 를 가져오는 예외 추가). README 구조표의 "뷰는 그리기만 한다"는 틀려서 고쳤다.
- 숫자 확인: 단위 테스트 158(`npm test` 직접 실행), 버전 31(`data/versions.json` hosted), 1.154 검색 대상 3,554·멤버 49,611·라이브러리 61·한국어 상세 96·사람 검토 완료 0(`public/data/v/1.154/meta.json`), ABAP 100·tcode 20·비교 15·개념 12(`data/` 파일). E2E 285 는 이번에 다시 돌리지 않고 위 2026-12-15 기록을 인용했다.
- Build Command: `vercel.json` 에 없어 저장소로 확인되지 않는다. 배포 설정 기준 값으로 "(미확인)" 을 붙여 적었다.
- 자동화(수업 노트 대조 흐름)는 현재 꺼져 있는 설계안으로만 적었다. SQL 없음.

## 2026-12-15 · 생성자 "만드는 형태"에 필수 인자 표시 (운영자 승인)

- 원인: `newSnippet` 이 식별자(sId·sID·id)와 설정 객체(mSettings·settings)만 보고 나머지 위치 인자는 빼서, 그 밖의 필수 인자가 있는 클래스는 인자 없는 호출처럼 보였음. `defineSnippet` 은 식별자도 빼서 필수 sId 가 빠졌음.
- 고침: `snippets.ts` 에 `ctorArgs(doc, mode)` 추가, `newSnippet`·`defineSnippet` 이 함께 씀. 마지막 필수(또는 식별자·설정 객체) 인자까지 위치 순서대로 보임. 식별자 "myId", 설정 객체 `{ /* mSettings */ }`, 나머지는 `/* 이름: 자료형 */`(앞쪽 선택 인자는 `이름?`). 값은 지어내지 않음. 필수 sId 가 있는데 설정 객체가 없으면(Event·FilterAnd·FilterOr·CardProvider) "myId" 대신 자리표시. 주석 닫는 글자(`*/`)는 자료형에서 `* /` 로 바꿈. 화면 문구·구조·"실행해 확인하지 않음" 표시는 그대로. SQL 없음.
- 조사(1.154, 생성자 있는 2,071개): 필수 인자 누락 173개(전체 목록·분류는 `docs/ctor-required-args-2026-12-15.md`). 이전·이후 코드를 2,071개 전부에 돌려 `newSnippet` 이 달라진 것은 정확히 그 173개. `defineSnippet` 은 192개가 달라짐(173개 + 필수 sId 가 있던 sap.ui.vtm 등 19개, 모두 "myId" 추가). Button·JSONModel 은 변화 없음.
- 시험: 단위 156→158(필수 인자·define 형태 시험 2개 추가), E2E 282→285(ClientListBinding·sap.m.routing.Targets 생성자 탭·써 보기 3개 추가), 전부 통과(빌드 결과 preview). 시연 15단계(00~14) OK.
- 남은 한계: 자리표시를 쉼표로 이은 형태는 그대로 복사하면 문법 오류. 1.154 외 다른 버전은 조사하지 못함.

## 2026-12-15 · 설정 객체 안내를 인자가 있을 때만 (운영자 승인)

- 원인: `Constructor.tsx` 의 안내 두 줄과 `snippets.ts defineSnippet` 의 주석이 생성자 인자를 보지 않고 항상 출력됨.
- 고침: `snippets.ts settingsName()`(mSettings 또는 settings)이 있을 때만 출력. SQL 없음.
- 1.154 생성자 있는 클래스 2,071개: mSettings 1,496, settings 34(모두 sap.cux.home), 나머지는 안내 없음. 점 붙은 이름 변형 없음. `oSettings`·`runtimeSettings`(3개 클래스)는 컨트롤 설정 객체가 아니라 제외.
- `newSnippet` 은 sID(9개)·id 도 식별자 자리로 보고 "myId" 를 넣음.
- 남은 한계(안 고침): `new` 호출 형태는 식별자·설정 객체 말고 다른 위치 인자를 넣지 않음. 1.154 기준 그 밖에 필수 인자가 있는 클래스 173개는 그 인자가 빠진 형태로 나옴.

## 2026-12-15 · 생성자 탭 정형 문장 번역 (운영자 승인)

- `src/domain/ctorKo.ts`: 고정 번역 템플릿. 문장(인자는 설명 전체)이 정확히 일치할 때만 번역. 클래스 이름이 들어가는 문장은 그 클래스 이름과 같아야 함. 런타임 AI 호출·데이터 변경·SQL 없음. 한국어는 React 텍스트로만 넣음(HTML 아님).
- 1.154 기준 생성자 탭 2,071개: 한국어가 하나라도 보이는 클래스 1,736개, 전부 영어 335개. 설명은 전부 번역 1,333, 일부 389, 영어 271, 설명 없음 78. sId 1,324/1,477, mSettings 1,374/1,496.
- 조사(을/를) 오류를 피하려고 "새 X 객체를 만드는" 형태를 씀.

## 2026-12-14 · ABAP 안내 상자 문구 줄임

- `data/abap/{basics,tcodes,compare}.json` 의 `provenance.note` 를 두 줄로 바꿈(화면에 긴 작성 기록이 그대로 나와 읽기 어려웠음). 원문은 `docs/abap-data-history.md` 로 옮김.
- 줄바꿈을 위해 `.detail-empty .notice { white-space: pre-line; }` 추가. SQL 없음.
- ABAP 항목 상세 배지 3곳과 사용 설명서 표에서 “실행 안 해 봄”을 뺌(운영자 요청). `provenance.executed: false` 와 안내 상자 문장은 그대로, UI5 예제의 실행 확인 배지도 그대로.

## 2026-12-14 · 기능 추천(“하고 싶은 일로 찾기”) 정확도 개선

- 원인(개발 질문 분석): (1) 사전 낱말을 부분 문자열로 찾아 "표"가 "표시"에, "대화"가 "대화상자"에 걸림, (2) 멤버 추천이 어느 컨트롤 얘기인지 보지 않음, (3) 한국어 질문을 영어 공식 문장에만 맞춤(화면에 쓰는 한국어 번역을 검색에 안 씀), (4) 사전에 컨트롤 개념·동작 낱말이 적음.
- 바꾼 것: `recommend.ts` 긴 낱말 우선·한 글자 낱말 경계, 한국어 2-그램 점수(`koMatch.ts`), 작업 분류기 신호(`hybrid.ts recipePrior`), sap.m 가산. `memberRecommend.ts` 컨트롤 문맥(추천 상위 6개와 부모 클래스), 이벤트 말투 가산, 메서드 전용 동작 낱말(`intents.json` 의 `m: true`), 자동 생성 detach/fire 감점. `build-data.mjs` 가 `intent.json.gz` 에 한국어 요약(`k`)·부모(`x`)를 넣음(1.154 기준 181KB → 241KB). 평가 스크립트는 `rec-pipeline.mjs` 로 화면과 같은 계산을 씀.
- 자료 분리(과적합 방지):
  - 평가: `data/external/holdout-codex.json` 200문항. 프로젝트에 접근할 수 없는 빈 폴더에서 Codex(`codex exec -m gpt-6.1-sol -s read-only`, 프롬프트 `prompt-C-holdout.md`)가 작성. 개선 전에 만들었고 질문·틀린 사례를 열어 보지 않음(집계만 봄). 점수 크기·사전은 이 결과로 고치지 않음.
  - 개발: 같은 프롬프트의 별도 실행 `dev-codex.json`(평가 문장과 글자 2-그램 겹침 0.5 이상은 제외, 187문항), 기존 `recommend-eval.json` dev·test, `eval-set.json` 의 dev, 멤버 평가 dev. 사전 항목과 점수 크기는 이 자료로만 정함. 화면 공개에 쓰던 fresh·fresh2 문장은 열어 보지 않음.
  - 주의: 개발·평가 질문의 작성 모델과 프롬프트가 같아 말투가 비슷하다. 정답은 작성 AI 가 적은 것이라 빠진 대안이 있을 수 있다.
- 전후(상위 3개, `node scripts/eval-holdout.mjs`): 컨트롤 45/120(38%) → 75/120(63%), 멤버 8/79(10%) → 28/79(35%). 기존 새 질문(참고): 컨트롤 22/40 → 28/40(70%), 멤버 3/20 → 12/20(60%). 개발 자료: 컨트롤 46→85/113, 멤버 12→32/74.
- 화면 수치: `eval-holdout.mjs --publish` 로 `recommend-eval-result.json` 의 `fresh`, `recommend-members-eval-result.json` 의 `fresh2` 를 평가 세트 결과(더 크고 더 낮은 쪽)로 바꿈. 이전 40·20문항 결과는 `fresh_old`·`fresh2_old`.
- "먼저 확인할 것" 수치(`data/external/test-result.json`)는 일반 추천을 같이 써서 다시 측정(`eval-model.mjs external test 0.35 0.03 --again`): 표에 있는 작업 19→21/23, 그 밖 17→20/50. 기준값은 안 바꿈.
- 시연 문장: 컨트롤 1위 `FeedInput` 유지(FeedContent, FeedListItem). 메서드 목록은 insertComment·addComment·insertFeed·post·addFeed → post·attachPost·insertComment·insertAction·addComment 로 바뀜.
- 평가 세트는 두 번 쟀다(detach/fire 감점을 개발 자료로 넣은 뒤 재실행, 집계 동일).

## 2026-12-14 · 부정확 문구 3곳 추가 수정 (운영자 승인)

- `data/abap/compare.json` into-vs-appending(tagline·diff·rows[0]), `data/abap/basics.json` select-into-variants(summary·syntax 주석), builtin-types-fixed(term), deep-structure(term·summary·notes[0]).
- 원인: APPENDING 을 "맨 뒤에 붙임"으로, 가변 길이 STRING 을 "길이가 정해진 것"으로, Deep 을 내부 테이블 하나로 좁혀 씀. 앞 수정의 "남은 것"(deep-structure)도 이번에 해소.
- 근거(2026-12-14 에 직접 내려받아 대조, ABAP 7.52, https://help.sap.com/doc/abapdocu_752_index_htm/7.52/en-US/ 아래): abapinto_clause.htm, abendata_objects_structure.htm, abendeep_structure_glosry.htm, abenbuilt_in_types_complete.htm, abaptypes_simple.htm.
- Codex(`codex exec -m gpt-6-astra`) 뜻 검사: 최종 문장 6개 same. 3개(표 칸, Deep 요약, 타입 제목)는 첫 검사가 different 라 문장이나 근거 원문을 바꿔 다시 검사.
- 코드 주석·tagline·Deep 항목 term 은 짧은 이름표라 뜻 검사 대상에서 뺐다.
- 검토 기록(review.json)은 안 바꿨다.
- 실행한 SQL: 없음.

## 2026-12-14 · 사용 설명서 패널 (운영자 승인 목업 A안)

- 새 파일 `src/shell/Help.tsx`(패널), `src/domain/help.ts`(바로가기 주소, Esc 규칙), `test/help.test.ts`.
- `src/App.tsx`: 열림 상태는 `App` 에 둔다. `Shell` 은 `key={minor}` 라 버전을 바꾸면 새로 만들어진다. `.panes` 를 `.work` 로 감싸 패널을 옆에 놓는다.
- 바로가기는 주소의 `v` 를 유지한다(빼면 마지막에 고른 버전으로 돌아가 다시 불러온다).
- Esc 는 캡처 단계에서 읽는다. 검색창의 Esc 처리보다 먼저 값을 봐야 한 번에 둘 다 닫히지 않는다.
- 폭: 1200px 이상 옆에 460px, 901~1199px 위에 겹침(옆에 두면 상세 칸이 지나치게 좁아짐), 900px 이하 전체 화면. 휴대폰에서 "사용법" 버튼은 첫 줄 오른쪽(둘째 줄에 두면 버전 선택칸이 잘림).
- SQL 없음.
- 시험: 단위 147→150(test/help.test.ts 3개), E2E 260→277(21절 17개).

## 2026-12-14 · 틀린 문구 3곳 수정 (운영자 승인)

- `data/abap/basics.json` report-events notes[0] 의 괄호, `data/abap/compare.json` load-of-program 비교표 "쓰는 곳", nested-vs-deep(tagline·diff·rows 4개 줄). "담는 데이터" 줄은 "겹치는 경우"로 바꾸고, "값 넣기"·"출력" 줄 이름에 Deep 쪽이 내부 테이블 예임을 적었다.
- 원인: 4개 프로그램 종류로 한정된 정의를 "모든 프로그램 타입"으로, Deep 정의를 내부 테이블 하나로 좁혀 씀.
- 근거(2026-12-14 에 직접 내려받아 대조): https://help.sap.com/doc/abapdocu_752_index_htm/7.52/en-US/abapload-of-program.htm , https://help.sap.com/doc/abapdocu_752_index_htm/7.52/en-US/abendata_objects_structure.htm (ABAP 7.52).
- Codex(`codex exec -m gpt-6-astra`) 뜻 검사 6문장 same. "겹치는 경우" 줄은 첫 통과 뒤 모호해서 고쳐 다시 검사.
- 검토 기록(review.json)은 안 바꿨다. 바뀐 문장은 병합 때 textHash 가 달라 "AI 초안"이 된다.
- 남은 것: `basics.json` deep-structure 항목의 "Deep = 구조 안에 테이블"(요약·notes)은 승인 범위 밖이라 그대로.
- 실행한 SQL: 없음.

## 2026-12-14 · 교차 검증 2차 최종 제안 A·B 반영 (운영자 승인)

- `scripts/apply-cross-check-round2-a.mjs`(다시 돌리면 건너뜀). A) 교체 3건: ABAP insert-db notes[0], load-of-program-vs-initialization rows[0], parameter-passing notes[0]. Codex(`codex exec -m gpt-6-astra`) 뜻 검사가 same 인 문장만 반영. insert-db 첫 번역은 different("두 가지 형식" 누락)라 고쳐서 다시 검사해 same.
- 영어 원문은 help.sap.com 3개 페이지를 2026-12-14 에 새로 열어 문자열로 있음을 확인(INSERT, 7.31 Processing Blocks, Parameter Interface).
- B) 5건 중 4건(Form layout, message-list, select-order-distinct, secondary index)은 PR #23 에서 이미 needs-check. 새로 기록한 것은 자동 번역 `6a68aa9eb135299f` 1건(`mt-sample/ko.review.json`). 자동 번역·ABAP·비교 화면에는 문장 상태 배지가 없어 화면에는 표시되지 않는다(UI 구조는 안 바꿈).
- 집계: abap-basics 확인 필요 312 → 311, AI 번역 29 → 30. mt-sample 교차 검증됨 994 → 993, 확인 필요 6 → 7. 화면의 UI5 요약 숫자(696: 619/10/67)는 그대로.
- 남은 것(고치지 않음): `data/abap/basics.json` report-events 의 "LOAD-OF-PROGRAM … 모든 프로그램 타입의 생성자 역할", `data/abap/compare.json` 같은 비교표 "쓰는 곳" 줄의 "전역 초기화 (생성자 역할)".
- 시험: 단위 147/147, E2E 260/260(빌드 결과 preview), 시연 15단계 OK. 시험 개수 변화 없음.
- 실행한 SQL: 없음.

## 2026-12-11 · 화면 문구 정리 (운영자 승인 목업 추천안)

- `src/domain/check.ts`: `MODELS` 에서 gemini 제거(판정 패널 대기 줄·요약줄·번역 뜻 대조 줄이 모두 이 목록을 쓴다). `MODEL_NAME` 에서도 제거. `scripts/cross-check-merge.mjs` 는 같은 `MODELS` 를 가져오므로 Gemini 판정이 결과 파일에 있어도 병합에서 무시된다. 원본 검증 기록 파일은 지우지 않았다. `ok` 조건(정답+인용 2개 이상, 작성자 아닌 모델 1개 이상, 틀림 없음)은 그대로라 Claude·Codex 둘 다 통과한 문장만 "AI 검증 완료".
- `CHECK_LABEL.ok` "✓ 교차 검증됨" → "✓ AI 검증 완료".
- `src/ui.tsx` 의 `Origin` 컴포넌트 삭제(색 배지 "공식 문서에 명시"·"ERP Lens가 씀 (공식 아님)"). `Overview.tsx`·`Usage.tsx` 는 `basis` 가 있을 때 회색 "근거:" 줄만 남긴다. `Examples.tsx` 는 `ex.ai` 일 때만 "AI 초안" 배지. `Usage.tsx` 안내문·`Landing.tsx` 두 문장 수정. "사람이 검토" 계열 문구는 새로 넣지 않았다(목업 요약줄의 "사람이 검토한 것은 아님"도 지시에 따라 뺌).
- 요약줄(`CheckSummaryBar`): "Claude·Codex 두 AI가 공식 문서와 대조 · 배지를 누르면 근거". 한 AI만 판정했으면 "Claude AI가 공식 문서와 대조 · Codex 대기".
- ABAP·tcode·compare·개념·번역 샘플의 표시 상태는 건드리지 않음.
- 시험: 단위 146→147(ko-check.test.ts 에 새 시험 1개 추가, 기대값 2곳 수정), E2E 260/260(기대 문구 수정). scripts/walk-demo.mjs 는 이 브랜치에 없어 otter 작업 폴더의 사본으로 15단계(00~14) 모두 OK.

## 2026-12-11 · 화면 3문제 수정

- 왼쪽 목록(`Browse.tsx`)이 `kz ?? tk ?? 영어` 순서(`src/domain/listView.ts` 의 `listSummary`, Card.tsx 와 같은 순서)로 설명을 보이고 `KoBadge` 에 `mt` 를 넘긴다. 영어 원문일 때만 "영어 원문" 표시.
- `KoBadge` draft 문구를 "한국어 · AI 작성"으로 바꾸고 title 에 상세 안내(`DRAFT_HINT`)를 둔다. 사용처 5곳(Browse·Card·Ask·Scope·Versions)이 한 정의를 같이 쓴다. 범위 밖이라 안 바꾼 옛 문구: Overview.tsx:113, Landing, Scope.tsx:19, 개념, ABAP.
- 상세 머리 링크 "예제" → "공식 예제 보기(영어)". 예제 탭 이름 옆 있음/없음(`examplesMark`, 한국어 자료 로드 실패 때는 표시 안 함), 예제가 없으면 탭 안에 공식 예제 링크 안내(`Examples.tsx`). 탭 순서는 그대로.
- 시험: 단위 140→144(test/list-view.test.ts 4개), E2E 254→259(19c 신규 5개, 옛 문구 기대 2곳 수정). 정화기 시험 2종 통과.

## 2026-12-11 · 교차 검증 2차 제안 반영

- `scripts/apply-cross-check-round2.mjs`(다시 돌려도 같은 결과): A) 교체 2건 — ABAP insert-db notes[0], load-of-program-vs-initialization rows[0] 을 공식 원문(help.sap.com)의 AI 번역으로 교체(영어 원문이 근거 캐시에 문자열로 있음을 확인, Claude 가 뜻 대조, Codex 뜻 검사는 한도 때문에 `docs/cross-check/round2/codex-pending.json` 에 대기). B) 확인 필요 표시 5건 — Form layout, recipes message-list(MessagePopover), ABAP parameter-passing notes[0](ai-translation → needs-check), select-order-distinct 예시, 비교표 secondary index. 오경보 6건은 표시 안 함. C) 제거 — 1차 확인 필요 + 2차 두 모델 모두 근거 못 확인 16건 중 UI5 "언제 쓰나" 12건을 화면 데이터에서 빼 `removed.json` 에 보관(복구 가능), 필수 칸 4건(summary 2·recipes why 2)은 `removal-kept.json` 규칙대로 남김. D) 상향 참고 84건은 배지를 올리지 않음.
- 리뷰 파일: 틀림으로 표시한 항목은 1차 판정을 `reviews.<모델>.round1` 에 보존하고 2차 판정과 사람 확인 결과를 `round2` 에 기록. `stats.json` 은 리뷰 파일에서 다시 센다.
- 시험: ko-check.test.ts 의 숫자만 바꿈(확인 필요 21 → 10, 교차 검증됨 620 → 619, 문장 708 → 696, Controller 확인 필요 1 → 0). 단위 140 → 140(새 시험 없음).
- 실행한 SQL: 없음.

## 2026-12-10 · 보안 점검 낮음 5건 수정

- 1) `cleanHtml`(빌드 단계 HTML 정리)을 `scripts/clean-html.mjs` 로 분리하고, 금지 태그를 지운 뒤 새 태그가 다시 조립되는 입력(`<<x>img src=x onerror=alert(1)>`)을 더 안 바뀔 때까지 반복해 정리한다. 생성 데이터: 이전 코드와 새 코드로 전 버전(2079개 파일)을 빌드해 비교, 생성 시각(builtAt)만 빼고 완전히 같았다.
- 2) `scripts/version-guard.mjs`: `data/versions.json` 의 minor 는 `숫자.숫자`, path 는 `숫자.숫자.숫자`(또는 호스팅 별칭 `숫자.숫자`)만 허용, 아니면 오류. fetch-api·fetch-topics·discover-versions·build-data 에 적용. 요청서는 path 를 3단계만 허용하라고 했으나 실제 데이터에 별칭 7개(1.148, 1.136, 1.120, 1.108, 1.96, 1.84, 1.71)가 있어 2단계도 허용(제안).
- 3) CI: 정화기 공격 시험을 개발 서버 외에 빌드 결과물(`vite preview` + `vite build -c vite.sanitize-test.config.ts` 로 만든 `dist/sanitize-test.js`)로도 실행. `test-sanitize.mjs` 는 두 번째 인자로 모듈 주소를 받고, 대조 실험은 CSP 없는 빈 페이지에서 한다(빌드된 앱은 CSP 가 인라인 이벤트를 막아 원본도 실행되지 않기 때문). 시험 대상은 앱 번들 자체가 아니라 같은 번들러·설정으로 따로 빌드한 정화기 모듈이다.
- 4) 예제 러너(`/example-runner.html`) 응답 헤더 CSP 끝에 `sandbox allow-scripts` 추가(`public/_headers`, `vercel.json`). iframe 속성과 별개로 문서 자체가 불투명 출처가 된다. 예제 실행 E2E 통과.
- 5) CI 의 `npm ci` 를 `npm ci --ignore-scripts` 로. 로컬에서 같은 방식으로 설치해 타입 검사·테스트·빌드·정화기 시험이 통과함을 확인.
- 시험: 단위 135 → 140(새 5), typecheck 통과.
- 실행한 SQL: 없음.

## 2026-12-10 · 교차 검증: 공식 근거 재확인, 근거 없는 문장 제거

- 결정: 2026-12-09 사용자 결정. 공식 근거가 없는 문장은 공식 문서만으로 한 번 더 확인하고, 그래도 없으면 화면에서 뺀다.
- 재확인: `docs/cross-check/recheck/` 파이프라인(대상 추리기, 주제 URL, 공식 페이지 수집, 근거 묶음, Codex 판정, 합치기). UI5 API 전체(상속·열거형·deprecated·이벤트)와 ABAP help.sap.com 키워드 페이지만 근거로 썼다. 블로그·StackOverflow·SAP Community·learning.sap.com 은 쓰지 않았다. ABAP 치트시트는 공식 문서인지 불명확해 쓰지 않았다. Gemini 는 한도 소진으로 쓰지 않았다.
- 찾은 것: 재확인에서 공식 원문을 찾은 문장은 쉬운 한국어 번역으로 교체(번역 54건, 구조화 필드 3건, mt-sample 2건). 번역마다 Codex 뜻 검사. 구조화 수정 2건(compare rows[3], concepts filter.code[1])은 Codex 가 "different" 로 답해 원장에 표시했고 사람 확인이 필요하다.
- 제거: 418건(abap-basics 316, abap-tcodes 67, concepts 14, ko 21). 원문·사유·검토 시각·모델 판정을 `docs/cross-check/removed.json` 에 보관해 복구할 수 있다. `scripts/remove-unsourced.mjs` 는 배열 제거 뒤 리뷰 키·번역·원장 인덱스를 다시 매긴다.
- 못 빼는 것(보고만): 앱이 반드시 쓰는 필드(ko 개요 요약 1, recipes why 등 3), 점검 규칙상 마지막 하나는 남겨야 하는 목록(tcodes does 17, concepts notes 1). 268건은 `removal-kept.json`.
- 새 스크립트: `refresh-reviews.mjs`(리뷰 파일 갱신, 재실행 안전), `apply-mt-fixes.mjs`, `apply-structured-fixes.mjs`, `remove-unsourced.mjs`. `apply-official-fixes.mjs` 에 `--scope=recheck` 추가.
- 시험 수정: `test/ko-check.test.ts` 기대 수 708문장(교차 검증됨 620·확인 필요 21·AI 번역 67), `test/tcode.test.ts` 에서 SE80/SE84 설명 문장이 빠진 결과 반영, E2E 의 "테이블 보기" 검색은 SE11·SE16.
- 시험: typecheck, 단위, 빌드(데이터 점검 포함), E2E 254/254(이 워크트리 dev 서버 5291).
- 실행한 SQL: 없음.

## 2026-12-09 · 교차 검증: 확인 필요 문장 54건을 공식 원문의 AI 번역으로 교체

- 무엇을: `scripts/apply-official-fixes.mjs` 에 "확인 필요" 경로를 더했다. 상태가 needs-check 이고 모델 하나 이상의 인용이 공식 원문(`cross-check-run/evidence.json`, 공식 도메인)에 문자열로 있는 문장을, 그 원문 범위를 AI 가 옮긴 번역으로 바꾼다(원장 `official-fixes.json` 의 `mode: needs-check`). 교체: UI5 API 설명 36, recipes 9, ABAP basics 9 (합 54). 공식 근거가 없는 문장은 손대지 않았다(ko 64, recipes 8, ABAP basics 68, tcodes 7 은 근거 보강 재시도 뒤 숨김 후보).
- 번역 범위: 기본은 인용이 모두 들어가는 문장 범위. 앞 문장이 있어야 뜻이 통하면 번역 파일(`official-fix-translations.json`)의 `en` 을 같은 근거 원문의 더 넓은 일부로 둘 수 있다(검증: 근거 원문의 부분 문자열 + 확인된 인용 모두 포함). 번역 항목에 `skip` 이 있으면 사람이 보고 "이 칸에 맞지 않는 근거"라고 정한 것이라 바꾸지 않고 이유를 `notReplaced` 에 남긴다.
- 안 바꾼 11건: 코드·표 행 등 문장이 아닌 필드 7(ABAP syntax 1, compare rows 2, 개념 code 2, mt-sample 2), 인용이 이 칸과 다른 대상이라 뺀 "언제 쓰나" 4(NumberFormat 예제 코드 한 줄, XMLView.create 의 controller 옵션, Table 의 rows 집계, fixedColumnCount).
- 뜻 검사: 번역문마다 Codex(`codex exec`) "same". 처음 "different" 4건(read-table 의 and→이거나, App 의 Overview 제목 누락, Avatar 의 square→사각형, Image 의 '컨트롤' 추가)은 번역을 고쳐 다시 검사해 모두 통과. Codex 한도(12:26 초기화)와 Gemini 한도(약 156시간)로 막혀 있어 초기화 뒤에 돌렸다. 검사는 번역문이 바뀌면(`checkedKo`) 다시 하고, Codex 가 막히면 `--gemini-fallback` 으로 Gemini 를 시도하며 연속 3번 응답이 없으면 멈춘다(남은 문장은 그대로 대기).
- 원문에 "언제 쓰는지"가 없는 `whenToUse` 칸(공식 원문 번역만 들어감): App, Avatar, Image, Page, Select, Table, HorizontalLayout, DateFormat. 있는 것은 DynamicPage, Carousel, ColumnListItem, recipes form(Form 컨트롤).
- 데이터·상태: 바뀐 문자열 옆에 `<필드>Official` 근거(영어 원문·공식 URL·번역 모델·검사 결과·`replacedBecause`), 리뷰 항목은 `ai-translation`(옛 문장·판정은 `replacedFrom`). UI5 API 문장 상태 수: 교차 검증됨 620 · 확인 필요 104→68 · AI 번역 5→41. 화면 코드는 바꾸지 않았다(빌드가 `check` 필드로 배지를 만든다).
- 시험 수정: `test/ko-check.test.ts` 의 기대 수(Controller 확인 필요 3→1, AI 번역 2→4, 전체 104→68·5→41)와 E2E 의 Controller 요약·한 줄 설명 배지 기대(확인 필요 → AI 번역). 확인 필요 배지의 근거 패널은 E2E 에서 쓰던 문장이 번역으로 바뀌어 E2E 확인이 빠졌고(단위 시험의 상태·이유 매핑은 그대로), 따로 한 문장을 골라 다시 넣지는 않았다.
- 다시 돌리기: 두 번째 실행 diff 0 확인. 번역 초안은 작업자가 `근거 원문 시작·끝 문구 → 한국어` 표로 만들어 번역 파일에 넣었고(그 표는 저장소에 두지 않음), 파일의 `en` 이 근거 원문과 어긋나면 적용되지 않는다.
- 시험: typecheck, 단위 135, 빌드(ABAP 135·개념 12 점검 포함), E2E 255/255(이 워크트리 `vite preview` 4391 포트; 4173·5173 은 다른 작업 폴더 서버라 피함), 화면 캡처 `docs/cross-check/needs-check-translations/`.
- 실행한 SQL: 없음.

## 2026-12-09 · 교차 검증 배지 A안: 문장별 4단 배지와 헤더 요약

- 무엇을: 빌드(`scripts/build-data.mjs`)가 `docs/cross-check/results/ko/<api>.review.json` 을 새 `scripts/cross-check-merge.mjs` 로 줄여 `public/data/ko/<api>.json` 의 `check` 필드(문장 경로 → 상태·판정·인용·공식 URL·번역 정보)로 붙인다. 화면은 새 `src/detail/Check.tsx`(배지 버튼+근거 패널, 목록용 표, 머리 요약)와 `src/domain/check.ts`(상태·문구 계산, URL 정화)를 쓴다. 붙인 곳: 개요의 한 줄 설명·언제 쓰나요·비교, 멤버 목록(누를 수 없는 표)·멤버 펼침·멤버 상세 페이지(누르는 배지), 쓰기 전 확인. 상세 머리의 "한국어 · AI 초안 · 사람이 검토하지 않음" 배지는 상태가 AI 초안일 때 문장 배지 요약으로 바꿨다(기준 버전과 원문이 달라진 stale, 번역만 있는 API 는 기존 배지 그대로). 멤버 설명 아래 "AI 초안 · 사람이 검토하지 않음" 줄은 배지로 대체.
- 왜: 사용자 승인(2026-12-09) 배지 A안 목업(`badge-a-impl-7c3d.html`).
- 안전 규칙: 공식 원문 해시(officialHash)가 다르면 결과 전체를 버림, 문장 해시(textHash, sha1 앞 12자)가 다르면 그 문장은 AI 초안("판정한 뒤 문장이 바뀜"). "교차 검증됨"은 결과 파일 status 만 믿지 않고 다시 확인(맞음+인용 확인 2개 이상, Claude 가 아닌 모델의 맞음, 틀림 없음; 어긋나면 확인 필요로 강등). 인용은 evidenceFound=true 인 것만. 모델 이름은 claude·codex·gemini 만. 링크는 https 의 ui5.sap.com·sapui5.hana.ondemand.com·help.sap.com 만(빌드와 화면에서 두 번 거름), 근거 패널에 다른 링크는 없다.
- 결과: 96개 API 729문장 반영, 버림 0(교차 검증됨 620, 확인 필요 104, AI 번역 5). 쓰기 전 확인 문장 22개(Table 2개 API)는 교차 검증 대상이 아니어서 AI 초안.
- 색: 새 토큰 `--tr`·`--tr-bg`(보라, AI 번역)와 `--none`·`--none-bg`(회색, AI 초안), 다크 값 포함. 대비(E2E 측정) 라이트 5.43/6.11/6.33/4.68, 다크 7.77/8.52/7.94/5.79 (교차 검증됨/확인 필요/AI 번역/AI 초안).
- 시험: 단위 `test/ko-check.test.ts` 11개(상태 매핑, 해시 불일치, 강등, URL 정화, 실제 결과 729문장 수, 금지 문구). E2E 19b 절(머리 요약, 배지 누름→근거, 링크 1개·새 탭, 멤버 표, AI 번역 근거, 금지 문구, 대비 라이트·다크, 멤버 상세, 쓰기 전 확인 AI 초안, 390px 넘침).
- 실행한 SQL: 없음.

## 2026-12-09 · 교차 검증: 틀린 설명 6건을 공식 원문의 AI 번역으로 교체

- 무엇을: 새 스크립트 `scripts/apply-official-fixes.mjs` 가 리뷰 결과(`docs/cross-check/results/**/*.review.json`)에서 조건을 모두 만족하는 문장만 골라, 공식 원문 범위를 AI 가 번역한 문장으로 바꾼다. 이번 교체: UI5 API 설명 5건(`sap.m.Dialog` beginButton, `sap.m.StepInput` largerStep, `sap.m.Title` titleStyle, `sap.ui.core.mvc.Controller` onInit·onExit), recipes 1건(`date-get` → `DatePicker#getValue`).
- 조건: 모델 2개 이상 "틀림" + 인용이 공식 근거 원문(`cross-check-run/evidence.json`)에 문자열로 있음(merge.mjs 와 같은 정규화) + 공식 도메인 + 데이터 문장이 리뷰한 문장과 같음 + 번역 뜻 검사(Codex) "same". 한 모델만 틀림 22건(ABAP 12, UI5 5, recipes 1, 개념 2, 번역 2)은 바꾸지 않고 `results/official-fixes.json` 의 `notReplaced` 에 남겼다.
- 번역 범위: api.json 근거는 멤버 설명 처음부터 인용이 끝나는 문장까지(첫 문장이 정의라서), 그 밖은 인용을 문장 경계까지 넓힌 범위. 번역문은 `results/official-fix-translations.json` 에 영어 범위와 함께 두고, 영어 범위가 글자 그대로 같을 때만 적용한다.
- 데이터: 바뀐 문자열 옆에 `<필드>Official`(`textOfficial`, `whyOfficial`) 근거 필드(영어 원문, 공식 URL, api.json 원 주소, 번역 모델, Codex 검사 결과). 화면 코드는 바꾸지 않았다.
- 해시: 리뷰 항목의 `text`·`textHash` 를 새 문장으로 갱신하고 `status: "ai-translation"`, 옛 문장·옛 판정은 `replacedFrom` 에 보관. `basedOn.officialHash` 는 공식 원문이 바뀌지 않았으므로 그대로(빌드된 1.154 해시와 4파일 모두 같음을 확인).
- 다시 돌리기: 같은 입력이면 결과가 같다(두 번째 실행 diff 0 확인). merge.mjs 를 옛 items.json 으로 다시 돌려 리뷰 파일이 옛 문장으로 돌아가도 데이터는 그대로 두고 표시만 다시 붙인다(확인함). Codex 판정이 새로 끝나면 번역을 `official-fix-translations.json` 에 넣고 `--codex-check` 후 다시 실행한다.
- 시험: typecheck, 단위 122, 빌드(데이터 점검 포함), E2E 221, ABAP·개념 데이터 점검, 정화기 시험 통과.

## 2026-12-09 · 교차 검증 권고 3·4: 다크 모드 대비, 상세 탭 넘침·키보드

- 무엇을: (3) 강조색 면 위 글자 `.b-sel`(선택됨·현재 버전 배지)과 `.rank`(추천 순위, 두 곳)의 글자색을 `#fff` 에서 `var(--on-accent)` 로 바꿨다. 라이트는 그대로 흰색, 다크는 #0a1220. (4) API 상세·항목 상세의 탭 줄을 새 컴포넌트 `src/detail/DetailTabs.tsx` 로 묶었다. 넘치면 오른쪽 끝 흐림 + "더 보기 ▸" 버튼(누르면 탭 줄을 오른쪽으로 넘김), 넘긴 뒤에는 왼쪽 끝도 흐림, 끝까지 가면 버튼이 사라진다. 탭 묶음에는 Tab 한 번(선택 탭, tabIndex 0)으로 들어오고 ← → Home End 로 이동·선택한다(`src/domain/tabKeys.ts`). 선택 탭이 가려져 있으면 탭 줄만 가로로 넘겨 보이게 한다. 붙박이(sticky)·아래 선은 탭 줄을 감싼 `.tabs-wrap` 으로 옮겼다(흐림이 아래 선까지 지우지 않게).
- 왜: 교차 검증 통합안(브랜치 MinJae0528/cross-check-design 의 docs/cross-check/review/final.md) 3·4번, 사용자 승인. 다크에서 #6fb0ff 위 흰 글자는 약 2.3:1 로 WCAG AA 4.5:1 미달이었다. 탭 줄은 1400px 에서도 "이벤트" 근처에서 잘렸는데 더 있다는 표시가 없었고, 탭에 키보드 이동이 없었다.
- 목업과 다른 점: "더 보기" 는 마우스용 보조 버튼이라 Tab 순서·화면 낭독에서 뺐다(tabIndex -1, aria-hidden). 키보드는 화살표, 낭독기는 탭 목록 전체를 읽는다. 왼쪽 흐림은 목업에 없지만 넘긴 뒤 앞 탭이 가려졌다는 표시로 추가했다. 같은 탭 줄을 쓰는 항목 상세(MemberPage)에도 적용했다.
- 대비(E2E 측정): .b-sel·.rank 라이트 5.8 · 다크 8.3 (바꾸기 전 다크 약 2.3, 계산값).
- 시험: E2E 에 대비 4개(추천 화면 라이트·다크, 상세 머리 배지 라이트·다크), 상세 탭 1400px·390px 각 7개(넘침 표시, tabIndex, 더 보기, → End Home, 끝에서 처음으로). 단위 시험 `test/tab-keys.test.ts` 2개.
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

## 2026-12-11 · "사람이 검토하지 않음" 문구 제거

- 무엇을: 화면·자료·안내에서 "사람이 검토하지 않음", "사람 검토 안 함", "미검토" 문구를 뺐다. AI 작성 표시는 "AI 작성"으로 줄였고 "사람 검토 완료"(reviewed)는 그대로다. 상세 개요는 검토 완료일 때만 "사람 검토 완료"를 보이고, 상세 머리 요약의 "· 사람 검토 아님"은 뺐다.
- 왜: 운영자 결정(2026-12-11). 앞선 PR 의 목록 배지 정리를 앱 전체로 넓힘.
- 고친 파일: `src/detail/Overview.tsx`·`Check.tsx`, `src/shell/Abap.tsx`·`Concepts.tsx`·`Landing.tsx`·`Scope.tsx`, `data/ko/*.json`(reviewNote), `data/ui5/concepts.json`, `data/recipes.json`, `scripts/make-ko-brief.mjs`, `README.md`.
- 시험: `test/no-unreviewed-label.test.ts` 추가(화면·자료 원본에 옛 문구가 없는지 검사). `scripts/e2e.mjs` 개념 시험 2개의 기대값 변경.
- 남긴 것: 옛 설계·검토 문서(`docs/ui-copy-review.md`, `docs/cross-check/review/*`, `docs/mockups/*`, `docs/ui-gestalt/*`)는 당시 기록이라 그대로 둠.
- 실행한 SQL: 없음.
