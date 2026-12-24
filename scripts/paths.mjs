import { join } from 'node:path';
// 화면 데이터의 원본(OpenUI5 npm 패키지에서 만든 api.json, gzip)은 저장소 안의 data/openui5/<마이너>/ 에 있다.
// 배포 때 외부에서 아무것도 받지 않는다. 만드는 방법: npm run gen:openui5 (scripts/gen-openui5-api.mjs)
export const DATA_DIR = join('data', 'openui5');
// 환경변수 UI5_LENS_CACHE 로 다른 폴더를 읽게 할 수 있다(실험용).
export const CACHE_DIR = process.env.UI5_LENS_CACHE ?? DATA_DIR;
