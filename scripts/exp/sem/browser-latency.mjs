// 브라우저(Edge, wasm)에서 transformers.js 로 질문 임베딩의 첫 계산 지연을 잰다. 서버: 연구용 scratch 의 web/server.mjs(포트 8099).
// 사용: node scripts/exp/sem/browser-latency.mjs <모델 폴더 e5s|minilm> <csp 0|1>
import { chromium } from 'playwright-core';
const [m, csp] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'msedge', headless: true });
const p = await b.newPage(); const errs = []; p.on('console', (x) => { if (x.type() === 'error') errs.push(x.text().slice(0, 200)); }); p.on('pageerror', (e) => errs.push('pageerror ' + String(e).slice(0, 200)));
let bytes = 0; p.on('response', async (r) => { try { const l = r.headers()['content-length']; if (l) bytes += +l; } catch {} });
await p.goto(`http://127.0.0.1:8099/web/t.html?m=${m}&csp=${csp}`);
await p.waitForFunction(() => (window.__log ?? '').includes('DONE'), null, { timeout: 280000 }).catch(() => {});
console.log(await p.evaluate(() => window.__log), 'transfer MB (content-length 합)', (bytes / 1e6).toFixed(1)); console.log('console errors:', errs.slice(0, 4));
await b.close();
