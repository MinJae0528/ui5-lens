// 미리 받기 효과: 하고 싶은 일 탭을 연 뒤 TYPE_MS 만큼 있다가 질문을 넣고 결과가 보일 때까지(제한 회선 3회 중앙값). 사용: node scripts/exp/preloadcheck.mjs <url> [입력까지 ms]
import { chromium } from 'playwright-core';
const url = process.argv[2], typeMs = Number(process.argv[3] ?? 4000);
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const SEL = '.rec-sec .rec, .rec-list .rec, section[aria-label="추천 메서드"] .rec';
const ts = [], bytes = [];
for (let i = 0; i < 3; i++) {
  const ctx = await browser.newContext(); const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page); await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
  let total = 0; cdp.on('Network.loadingFinished', (e) => { total += e.encodedDataLength; });
  await page.goto(url + '#?m=feature'); await page.waitForSelector('#q', { timeout: 60000 });
  await page.waitForTimeout(typeMs);
  const t0 = Date.now(); await page.fill('#q', '날짜 선택');
  await page.waitForSelector(SEL, { timeout: 90000 }); ts.push(Date.now() - t0);
  await page.waitForTimeout(500); bytes.push(Math.round(total / 1024)); await ctx.close();
}
console.log(url, 'typeMs', typeMs, '입력→결과(ms)', ts, '중앙값', [...ts].sort((a, b) => a - b)[1], '탭 전송KB', bytes);
await browser.close();
