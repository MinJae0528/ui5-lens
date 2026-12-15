# 자료 출처와 이용 조건

기준일: 2026-12-15. 법률 자문이 아닙니다. 아래는 직접 확인한 것과 확인하지 못한 것을 나눠 적은 현황이며, "안전하다"거나 "SAP 의 허락을 받았다"는 뜻이 아닙니다.

## 1. 화면의 자료는 어디서 오나

| 화면의 내용 | 출처 | 저장소 경로 | 갱신 |
| --- | --- | --- | --- |
| UI5 이름, 자료형, 기본값, 상속, 버전 | SAP 공식 `api.json` | 저장소에 없음(`npm run fetch:api` 로 받음) | 배포 때마다 `fetch:api`, `fetch:topics` 로 새로 받음 |
| 한국어 API 상세 96개 | AI 가 쓴 초안 | `data/ko/` | 저장소에 고정 |
| UI5 개념 12개 | AI 가 쓴 초안 | `data/ui5/concepts.json` | 저장소에 고정 |
| ABAP 문법 100개, tcode 20개, 헷갈리는 짝 15개 | 수업 노트를 바탕으로 AI 가 쓴 것 | `data/abap/basics.json`, `tcodes.json`, `compare.json` | 저장소에 고정 |
| 공식 설명 첫 문장의 번역 | AI 번역 캐시 | `data/mt/ko.jsonl` | 저장소에 고정 |

수업 노트와 노션 자체는 이 저장소에 없습니다. 위 경로는 2026-12-15 저장소에서 존재를 확인했습니다.

## 2. 최신성 (법 문제와는 별개)

SAP 가 내용을 바꾸면 다음 배포 때 새 `api.json` 이 받아져 화면에 반영됩니다. 한국어 설명에는 원문 해시(내용을 줄여 비교하는 값)를 같이 저장해 두고, 원문이 달라지면 "재검토 필요" 표시가 붙게 설계했습니다(`scripts/ko-stamp.mjs` 주석 기준, 이번에 동작을 새로 시험하지는 않았습니다). 이것은 내용이 낡지 않게 하는 장치이고, 아래 이용 조건과는 상관이 없습니다.

## 3. SAP 이용 조건: 아직 확인이 끝나지 않았습니다

확인한 것
- [SAP 웹사이트 이용 약관](https://www.sap.com/corporate/en/legal/terms-of-use.html)에 비상업적 사용 조건과 자동 데이터 추출(스크래핑, 텍스트·데이터 마이닝) 금지 조항이 있다고 검색 요약으로 확인했습니다.
- OpenUI5 저장소([UI5/openui5](https://github.com/UI5/openui5))는 Apache License 2.0 입니다(`LICENSE.txt`, `REUSE.toml` 의 `path="**"` 항목 SPDX Apache-2.0, 저작권 "SAP SE or an SAP affiliate company and OpenUI5 contributors"). 소스 안 JSDoc 주석도 같은 저장소의 파일입니다(2026-12-15 GitHub API 로 직접 확인). `api.json` 은 이 JSDoc 에서 만들어지는 것으로 알고 있으나 생성 과정은 직접 확인하지 못했습니다.
- 이 프로젝트는 비상업적 학생 프로젝트이고, SAP 와 무관하다고 고지하며, 항목마다 공식 원문 링크를 붙입니다.

확인하지 못한 것
- 약관 원문 전체(sap.com 접속 시 403)와, 그 약관이 ui5.sap.com 의 API 자료에 그대로 적용되는지.
- 이 프로젝트는 배포 때 ui5.sap.com 에서 `api.json` 을 자동으로 받으므로 위 금지 조항과 충돌할 수 있습니다.
- ui5.sap.com 의 SAPUI5 에는 OpenUI5 저장소에 없는 라이브러리(sap.ushell, sap.suite, sap.fe, sap.gantt, sap.apf 등, 이 앱 1.154 데이터에도 있음)가 있고, 그 부분이 Apache 2.0 으로 공개됐는지 확인하지 못했습니다. SAPUI5 는 SAP 제품 라이선스 조건이 따로 있다고 [SAP 커뮤니티 FAQ](https://pages.community.sap.com/topics/ui5/faq)가 밝힙니다.
- 번역을 설명의 첫 문장만 하는 이유가 법 때문인지는 기록이 없어 적지 않습니다.

계획: 발표(12/17) 뒤에 SAP 약관 원문과 `api.json` 생성 과정을 확인합니다.

## 4. 서버와 DB가 없는 이유

ERP Lens 는 정적 사이트입니다. 서버 프로그램과 데이터베이스(DB), 로그인이 없고, 미리 만든 파일만 내려 줍니다. 조회용이라 로그인과 저장이 필요 없기 때문입니다. 저장이나 로그인이 필요한 기능이 생기면 그때 추가합니다([개발자 안내서](developer-guide.md) 0장, 4.3).

관련: [용어집](glossary.md), [README 한계 표](../README.md#한계)
