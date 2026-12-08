// 현재 앱 화면을 캡처하고, 반복 장식(강조바·↗·선택 상자·배지 등)을 화면별로 센다. 개발 서버(5173)가 떠 있어야 한다.
// 사용: node docs/ui-gestalt/capture-current.mjs [폴더] [light|dark] [폭]
//   예: node docs/ui-gestalt/capture-current.mjs docs/ui-gestalt/after-dark dark 1280  → 폴더/*.png, 폴더/counts.json
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = process.argv[2] ?? 'docs/ui-gestalt/current';
const SCHEME = process.argv[3] ?? 'light';
const WIDTH = Number(process.argv[4] ?? 1280);
mkdirSync(OUT, { recursive: true });
const U = 'http://localhost:5173/';
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: WIDTH, height: WIDTH < 600 ? 844 : 800 }, colorScheme: SCHEME });
const p = await ctx.newPage();

// 화면에 보이는 요소만 센다(display:none·크기 0 제외).
const count = () => p.evaluate(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const all = [...document.querySelectorAll('body *')].filter(vis);
  const bars = [];
  for (const e of all) {
    const s = getComputedStyle(e);
    const sides = ['Top', 'Bottom', 'Left', 'Right'].filter((k) => parseFloat(s[`border${k}Width`]) >= 2 && s[`border${k}Style`] !== 'none' && !/rgba\(0, 0, 0, 0\)|transparent/.test(s[`border${k}Color`]));
    const inset = /inset/.test(s.boxShadow) && /0px [23]px|[23]px 0px/.test(s.boxShadow);
    if (sides.length || inset) bars.push(`${e.tagName.toLowerCase()}.${[...e.classList].join('.')}`);
  }
  const arrows = all.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.includes('↗')));
  return {
    accentBars: bars.length, accentBarEls: [...new Set(bars)],
    externalArrow: arrows.length, externalArrowTexts: arrows.map((e) => e.textContent.trim().slice(0, 40)),
    selects: all.filter((e) => e.tagName === 'SELECT').length,
    comboboxRole: all.filter((e) => e.getAttribute('role') === 'combobox').length,
    tablists: all.filter((e) => e.getAttribute('role') === 'tablist').map((e) => e.getAttribute('aria-label')),
    badges: all.filter((e) => e.classList.contains('badge')).length,
    chips: all.filter((e) => /(^|\s)(chip|gchip|pill|scope-chip)(\s|$)/.test(e.className)).length,
    hints: all.filter((e) => e.classList.contains('mt-hint') || e.tagName === 'SMALL').length,
    btns: all.filter((e) => e.classList.contains('btn')).length,
    boxedPanels: all.filter((e) => { const s = getComputedStyle(e); return parseFloat(s.borderTopWidth) >= 1 && s.borderTopStyle !== 'none' && parseFloat(s.borderRadius) >= 6 && e.getBoundingClientRect().height > 40; }).length,
  };
});

const shots = [
  ['01-ui5-name-empty', async () => { await p.goto(U); await p.waitForSelector('#q'); }],
  ['02-ui5-name-results', async () => { await p.fill('#q', 'Table'); await p.waitForSelector('#cands .card', { timeout: 15000 }); }],
  ['03-ui5-detail-overview', async () => { await p.click('#cands .card >> nth=0'); await p.waitForSelector('.api-name'); }],
  ['04-ui5-detail-member', async () => { const t = p.locator('.tabs .tab'); const n = await t.count(); for (let i = 0; i < n; i++) { const tx = await t.nth(i).textContent(); if (/메서드/.test(tx)) { await t.nth(i).click(); break; } } await p.waitForTimeout(500); const h = p.locator('.member-head'); if (await h.count()) await h.first().click(); }],
  ['05-ui5-feature', async () => { await p.goto(U + '#m=feature&q=' + encodeURIComponent('표에 행 추가')); await p.reload(); await p.waitForTimeout(3000); }],
  ['06-ui5-browse', async () => { await p.goto(U + '#m=browse&lib=sap.m'); await p.reload(); await p.waitForTimeout(1500); }],
  ['07-ui5-guide', async () => { await p.goto(U + '#m=guide'); await p.reload(); await p.waitForTimeout(1500); const n = p.locator('.tnode button, .tnode a').first(); if (await n.count()) { await n.click().catch(() => {}); await p.waitForTimeout(600); } }],
  ['08-ui5-concept', async () => { await p.goto(U + '#m=concept'); await p.reload(); await p.waitForTimeout(1500); const r = p.locator('.cp-row').first(); if (await r.count()) { await r.click(); await p.waitForTimeout(600); } }],
  ['09-abap-syntax', async () => { await p.goto(U + '#m=abap'); await p.reload(); await p.waitForSelector('.member-head', { timeout: 15000 }); await p.click('.member-head >> nth=0'); }],
  ['10-abap-tcode', async () => { await p.goto(U + '#m=abap&az=tcode'); await p.reload(); await p.waitForSelector('.member-head', { timeout: 15000 }); await p.click('.member-head >> nth=0'); }],
  ['11-abap-compare', async () => { await p.goto(U + '#m=abap&az=compare'); await p.reload(); await p.waitForTimeout(1500); const h = p.locator('.member-head'); if (await h.count()) await h.first().click(); }],
];
const result = {};
for (const [name, go] of shots) {
  try {
    await go(); await p.waitForTimeout(800);
    await p.screenshot({ path: `${OUT}/${name}.png` });
    result[name] = { url: p.url(), ...(await count()) };
    console.log('ok', name, result[name].accentBars, result[name].externalArrow, result[name].selects);
  } catch (e) { result[name] = { error: String(e).slice(0, 200) }; console.log('FAIL', name, String(e).slice(0, 120)); }
}
writeFileSync(`${OUT}/counts.json`, JSON.stringify(result, null, 1));
await b.close();
