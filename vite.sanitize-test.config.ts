import { defineConfig } from 'vite';

// CI 전용: 정화기(src/security/sanitize.ts)를 운영 빌드와 같은 번들러·압축 설정으로 한 번 더 빌드해 dist/sanitize-test.js 로 둔다.
// 이 파일을 vite preview 로 서빙해 scripts/test-sanitize.mjs 가 "빌드된 결과"를 시험한다(개발 서버는 소스를 그대로 변환해 주므로 빌드 결과와 다를 수 있다).
// 배포하는 dist 에는 들어가지 않는다: CI 에서만 실행하고, 배포(vercel)는 npm run build 를 쓴다.
export default defineConfig({
  base: './',
  publicDir: false,
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    lib: { entry: 'src/security/sanitize.ts', formats: ['es'], fileName: () => 'sanitize-test.js' },
  },
});
