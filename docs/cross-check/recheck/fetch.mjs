// 재확인용 공식 페이지 받기: (1) 대상 문장이 가리키던 페이지의 본문, (2) 그 본문 안에서 걸린 관련 페이지(1단계, 페이지당 최대 8개).
import { fileURLToPath } from 'node:url';
// help.sap.com 은 스크립트로 그려지므로 Edge(headless)로 렌더링해 <article> 본문을 읽고, ui5.sap.com 토픽은 정적 HTML 이다.
// 공식 도메인(help.sap.com, ui5.sap.com, sapui5.hana.ondemand.com)만 받는다. 이어 받기 가능. 사용: node docs/cross-check/recheck/fetch.mjs
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { RUN, readJson, evidence1, pageFile, OFFICIAL, VER, UI5_CACHE } from './common.mjs';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';

mkdirSync(join(RUN, 'pages'), { recursive: true });
const targets = readJson(join(RUN, 'targets.json'));
const ev1 = evidence1();
const seeds = new Set();
for (const t of targets) for (const id of t.oldEv) { const e = ev1[id]; if (e && id.startsWith('page:')) seeds.add(e.url); }
// 번역해 둔 개념 문서 목록(topics index)에서 컨트롤 이름과 맞는 토픽도 받는다 (build 단계가 쓰는 topics.json)
const topicsFile = join(RUN, 'topic-urls.json');
const extra = existsSync(topicsFile) ? readJson(topicsFile) : [];
extra.forEach((u) => seeds.add(u));
const extraSeeds = readJson(fileURLToPath(new URL('./extra-seeds.json', import.meta.url)));
for (const g of Object.values(extraSeeds)) if (typeof g === 'object') for (const l of Object.values(g)) l.forEach((u) => seeds.add(u));
console.log('seed pages', seeds.size);

const isHelp = (u) => /^https:\/\/help\.sap\.com\//.test(u);
const stripHtml = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
const relatedLimit = 8;
const done = new Map(); // url -> page
async function save(u, o) { writeFileSync(pageFile(u), JSON.stringify(o)); done.set(u, o); }

const browser = await chromium.launch({ channel: 'msedge', headless: true });
async function fetchHelp(pg, u) {
  try {
    const r = await pg.goto(u, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await pg.waitForSelector('article', { timeout: 20000 }).catch(() => {});
    await pg.waitForTimeout(300);
    const res = await pg.evaluate(() => {
      const a = document.querySelector('article') || document.querySelector('main') || document.body;
      return { text: a.innerText, links: [...a.querySelectorAll('a[href]')].map((x) => x.href), title: document.title };
    });
    const finalUrl = pg.url();
    const notFound = /page-not-found/.test(finalUrl) || /Page not found/i.test(res.text.slice(0, 300));
    let text = res.text.replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim();
    if (text.length > 24000) text = text.slice(0, 24000);
    await save(u, { url: u, finalUrl, ok: !notFound && r && r.status() < 400 && text.length >= 100, status: r?.status(), title: res.title, text, links: [...new Set(res.links.map((x) => x.split('#')[0]))] });
  } catch (e) { await save(u, { url: u, ok: false, reason: String(e).slice(0, 200) }); }
}
async function fetchStatic(u) {
  try {
    const r = await fetch(u, { redirect: 'follow' });
    const h = await r.text();
    const links = [...h.matchAll(/href="([^"]*topics\/[0-9a-f]{32}\.html[^"]*)"/g)].map((m) => new URL(m[1], u).href.split('#')[0]);
    let text = stripHtml(h);
    if (text.length > 24000) text = text.slice(0, 24000);
    await save(u, { url: u, ok: r.ok && text.length >= 100, status: r.status, text, links: [...new Set(links)] });
  } catch (e) { await save(u, { url: u, ok: false, reason: String(e).slice(0, 200) }); }
}
async function one(pg, u) {
  if (!OFFICIAL.test(u)) return;
  if (existsSync(pageFile(u))) { done.set(u, readJson(pageFile(u))); return; }
  if (isHelp(u)) await fetchHelp(pg, u); else await fetchStatic(u);
  process.stdout.write('.');
}
async function pool(urls, N = 8) {
  let i = 0; const list = [...urls];
  await Promise.all(Array.from({ length: N }, async () => { const pg = await browser.newPage(); while (i < list.length) await one(pg, list[i++]); await pg.close(); }));
}
await pool(seeds);
// 관련 페이지 1단계
const related = new Set();
for (const u of seeds) {
  const p = done.get(u); if (!p?.ok) continue;
  const base = u.replace(/[^/]+$/, '');
  const cand = (p.links ?? []).filter((x) => OFFICIAL.test(x) && x !== u && !seeds.has(x) && !/\/docs\/?$/.test(x) && !/login|landscape|abap-keyword-documentation$/.test(x));
  // 같은 폴더(같은 문서 묶음)에 있는 것을 먼저
  cand.sort((a, b) => Number(b.startsWith(base)) - Number(a.startsWith(base)));
  cand.slice(0, relatedLimit).forEach((x) => related.add(x));
}
console.log('\nrelated pages', related.size);
await pool(related);
await browser.close();
const ok = [...done.values()].filter((p) => p.ok).length;
console.log(`\ndone pages=${done.size} ok=${ok}`);
