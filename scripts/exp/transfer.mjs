// 하고 싶은 일로 찾기 첫 검색의 전송량(Chrome 개발자 도구 encodedDataLength 합계). 사용: node scripts/exp/transfer.mjs http://127.0.0.1:4173/ [질문]
import { chromium } from 'playwright-core';
const url = process.argv[2], q = process.argv[3] ?? '날짜 선택';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await browser.newContext(); const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page); await cdp.send('Network.enable');
const files = new Map(); let total = 0;
cdp.on('Network.responseReceived', (e) => files.set(e.requestId, e.response.url));
cdp.on('Network.loadingFinished', (e) => { total += e.encodedDataLength; const u = files.get(e.requestId) ?? ''; files.set(e.requestId, [u, e.encodedDataLength]); });
await page.goto(`${url}#?m=feature&q=${encodeURIComponent(q)}`);
await page.waitForSelector('.rec-sec .rec, .rec-list .rec, section[aria-label="추천 메서드"] .rec', { timeout: 30000 });
await page.waitForTimeout(1500);
console.log('총 전송', Math.round(total / 1024) + 'KB');
for (const v of files.values()) if (Array.isArray(v) && v[1] > 20000) console.log('  ', Math.round(v[1] / 1024) + 'KB', v[0].replace(url, ''));
await browser.close();
