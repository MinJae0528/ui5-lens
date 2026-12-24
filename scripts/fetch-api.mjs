// 더 이상 외부에서 받지 않는다. (이전: ui5.sap.com 에서 api.json 을 자동 수집)
// 배포 호스트의 기존 Build Command(npm run fetch:api && npm run fetch:topics && npm run build)가 그대로 성공하도록 이름만 남겨 둔다.
// 화면 데이터의 원본은 저장소 안의 data/openui5/ 이고, 만드는 방법은 `npm run gen:openui5` (scripts/gen-openui5-api.mjs) 이다.
console.log('fetch:api — 더 이상 외부에서 받지 않습니다. api.json 은 저장소의 data/openui5/ (OpenUI5, Apache-2.0)를 씁니다. 새로 만들려면 npm run gen:openui5');
