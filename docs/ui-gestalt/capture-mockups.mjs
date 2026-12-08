// docs/ui-gestalt/mockups/*.html 의 화면(#s1, #s2)을 png 로 저장한다. 서버 필요 없음.
// 사용: node docs/ui-gestalt/capture-mockups.mjs
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const DIR = 'docs/ui-gestalt/mockups';
mkdirSync(`${DIR}/png`, { recursive: true });
const b = await chromium.launch({ channel: 'msedge', headless: true });
const page = await b.newPage({ viewport: { width: 1340, height: 900 } });
for (const [key, file] of [['a', 'a-quiet-tabs'], ['b', 'b-side-nav'], ['c', 'c-command-bar']]) {
  await page.goto(pathToFileURL(resolve(`${DIR}/${file}.html`)).href);
  await page.locator('#s1').screenshot({ path: `${DIR}/png/${key}-ui5-detail.png` });
  await page.locator('#s2').screenshot({ path: `${DIR}/png/${key}-abap.png` });
  console.log('저장', key);
}
await b.close();
