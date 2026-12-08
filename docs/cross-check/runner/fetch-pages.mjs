// 공식 페이지 본문을 받아 run/pages/<sha>.json 에 저장 (이어 받기 가능).
// help.sap.com /docs/ 는 스크립트로 그려지는 화면이라 Edge(headless)로 렌더링해 본문 글자를 읽는다. ui5.sap.com 토픽은 정적 HTML.
import { chromium } from 'file:///C:/Users/yangm/orca/workspaces/ui5-lens/auk/node_modules/playwright-core/index.mjs';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const RUN = new URL('.', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
const urls = JSON.parse(readFileSync(RUN + 'page-urls.json', 'utf8'));
mkdirSync(RUN + 'pages', { recursive: true });
const ALLOWED = /^https:\/\/(help\.sap\.com|ui5\.sap\.com|sapui5\.hana\.ondemand\.com)\//;
const b = await chromium.launch({ channel: 'msedge', headless: true });
const todo = urls.filter((u) => !existsSync(RUN + 'pages/' + createHash('sha1').update(u).digest('hex').slice(0, 16) + '.json'));
console.log('todo', todo.length, 'of', urls.length);
async function one(p, u) {
  const f = RUN + 'pages/' + createHash('sha1').update(u).digest('hex').slice(0, 16) + '.json';
  if (!ALLOWED.test(u)) { writeFileSync(f, JSON.stringify({ url: u, ok: false, reason: 'not-official-domain' })); return; }
  try {
    const r = await p.goto(u, { waitUntil: 'networkidle', timeout: 60000 });
    await p.waitForTimeout(1500);
    let t = await p.evaluate(() => document.body.innerText);
    const finalUrl = p.url();
    const cut = t.search(/\nOn this page\n|\nWas this page helpful\?|\nPrivacy\nTerms of use|해당 사이트의 쿠키/);
    if (cut > 0) t = t.slice(0, cut);
    const toc = t.indexOf('Table of Contents');
    if (toc >= 0) t = t.slice(toc);
    if (t.length > 16000) t = t.slice(0, 16000);
    const notFound = /page-not-found/.test(finalUrl) || /Page not found/i.test(t.slice(0, 500));
    writeFileSync(f, JSON.stringify({ url: u, finalUrl, ok: !notFound && r && r.status() < 400, status: r?.status(), text: t }));
  } catch (e) { writeFileSync(f, JSON.stringify({ url: u, ok: false, reason: String(e).slice(0, 200) })); }
}
const N = 4; let i = 0;
await Promise.all(Array.from({ length: N }, async () => { const p = await b.newPage(); while (i < todo.length) { const u = todo[i++]; await one(p, u); process.stdout.write('.'); } }));
await b.close();
console.log('\ndone');
