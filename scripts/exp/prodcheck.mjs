// 운영 확인: 지연 로드 시점, 전송 크기, 로드 실패 동작, 제한 회선 지연. 사용: node scripts/exp/prodcheck.mjs https://ui5-lens-ten.vercel.app/
import { chromium } from 'playwright-core';
const url = process.argv[2];
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const SEL = '.rec-sec .rec, .rec-list .rec, section[aria-label="추천 메서드"] .rec';
async function run({ hash, block = false, throttle = false, wait = SEL }) {
  const ctx = await browser.newContext(); const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page); await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  if (throttle) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
  if (block) await page.route('**/embed-model.bin.gz', (r) => r.abort());
  const reqs = new Map(); let total = 0; const t0 = Date.now(); let tEmbed = null;
  cdp.on('Network.responseReceived', (e) => reqs.set(e.requestId, { url: e.response.url, enc: e.response.headers['content-encoding'] ?? e.response.headers['Content-Encoding'] ?? '' }));
  cdp.on('Network.loadingFinished', (e) => { total += e.encodedDataLength; const r = reqs.get(e.requestId); if (r) { r.bytes = e.encodedDataLength; if (/embed-model/.test(r.url)) tEmbed = Date.now() - t0; } });
  await page.goto(url + hash);
  let ok = true; try { await page.waitForSelector(wait, { timeout: 60000 }); } catch { ok = false; }
  const tShown = Date.now() - t0; await page.waitForTimeout(1500);
  const embed = [...reqs.values()].find((r) => /embed-model/.test(r.url));
  const out = { total: Math.round(total / 1024), ok, tShown, embedReq: !!embed, embedBytes: embed?.bytes ?? 0, embedEnc: embed?.enc ?? '' };
  await ctx.close(); return out;
}
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log('첫 화면', await run({ hash: '', wait: 'body' }));
console.log('이름 검색', await run({ hash: '#?m=name&q=' + encodeURIComponent('Button'), wait: 'body' }));
console.log('하고 싶은 일', await run({ hash: '#?m=feature&q=' + encodeURIComponent('날짜 선택') }));
console.log('로드 실패', await run({ hash: '#?m=feature&q=' + encodeURIComponent('날짜 선택'), block: true }));
for (const [label, block] of [['임베딩 있음', false], ['임베딩 차단(이전 동작)', true]]) {
  const ts = []; for (let i = 0; i < 3; i++) ts.push((await run({ hash: '#?m=feature&q=' + encodeURIComponent('날짜 선택'), block, throttle: true })).tShown);
  console.log('제한 회선(1.6Mbps/150ms)', label, ts, '중앙값', med(ts) + 'ms');
}
await browser.close();
