// 검색창 한글 조합 회귀 시험(실제 브라우저). 서버가 떠 있어야 한다: node scripts/test-ime.mjs [http://localhost:5173/]
//   브라우저는 기본 Edge. CI(리눅스)는 BROWSER_CHANNEL=chrome. 자료 파일은 아래의 작은 가짜 응답으로 대신하므로 data 없이 돈다.
// 방식: 검색어가 URL 에 반영되는 순간 화면을 잠깐 멈추고, 그 사이에 다음 조합 입력을 보낸다(느린 PC에서 자료를 처리할 때와 같은 순서).
import { chromium } from 'playwright-core';

const URL_ = process.argv[2] ?? 'http://localhost:5173/';
const DATA = {
  'versions.json': { baseMinor: '1.0', discoveredAt: '2026-01-01', versions: [{ minor: '1.0', version: '1.0.0' }] },
  'availability.json.gz': {}, 'availability.json': {}, 'aliases.json': { aliases: [] },
  'meta.json': { minor: '1.0', version: '1.0.0', fetchedAt: '2026-01-01', builtAt: '2026-01-01', docBase: '', dataKind: 'demo', libraries: {}, noApiJson: [], counts: { searchable: 0, detailedKo: 0, reviewedKo: 0 } },
  'index.json.gz': [],
};
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge', headless: true });
let failed = 0;

for (const mode of ['feature', 'name']) {
  const page = await (await browser.newContext()).newPage();
  await page.route('**/data/**', (r) => {
    const body = DATA[new URL(r.request().url()).pathname.split('/').pop()];
    return body ? r.fulfill({ json: body }) : r.fulfill({ status: 404, body: '' });
  });
  await page.addInitScript(() => {
    const orig = history.replaceState.bind(history);
    history.replaceState = (...a) => {
      orig(...a);
      console.log('q-written');
      const until = Date.now() + 300;
      while (Date.now() < until);
    };
  });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(URL_ + (mode === 'feature' ? '#?m=feature' : ''));
  await page.waitForSelector('#q', { timeout: 15000 });
  await page.focus('#q');
  const cdp = await page.context().newCDPSession(page);
  const written = () => page.waitForEvent('console', { predicate: (m) => m.text() === 'q-written', timeout: 3000 });
  const send = async (method, text) => {
    const w = written().catch(() => null); // 값이 같으면 URL 을 다시 쓰지 않는다
    await cdp.send(method, method === 'Input.insertText' ? { text } : { text, selectionStart: text.length, selectionEnd: text.length });
    await w;
  };
  // 두벌식 '댓글': ㄷ → 대 → 댓 (확정) → ㄱ → 그 → 글 (확정)
  for (const syllable of [['ㄷ', '대', '댓'], ['ㄱ', '그', '글']]) {
    for (const step of syllable) await send('Input.imeSetComposition', step);
    await send('Input.insertText', syllable.at(-1));
  }
  await page.waitForTimeout(1000);
  const value = await page.inputValue('#q');
  const q = await page.evaluate(() => new URLSearchParams(location.hash.slice(2)).get('q'));
  // 밖에서 바뀐 주소(뒤로 가기·직접 수정)는 여전히 입력창에 반영돼야 한다.
  await page.evaluate((m) => { location.hash = `#?${m === 'feature' ? 'm=feature&' : ''}q=table`; }, mode);
  await page.waitForTimeout(1000);
  const external = await page.inputValue('#q');
  const ok = value === '댓글' && q === '댓글' && external === 'table';
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${mode}: 입력창 "${value}", 주소 "${q}", 바깥 주소 변경 후 "${external}"`);
  await page.context().close();
}
await browser.close();
process.exit(failed ? 1 : 0);
