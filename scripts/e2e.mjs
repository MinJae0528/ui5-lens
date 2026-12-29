// 완료 기준(9번) 사용자 흐름을 실제 브라우저(Edge)로 검증한다.  사용: 서버를 띄운 뒤  node scripts/e2e.mjs [URL] [스크린샷 폴더]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';

const URL_ = process.argv[2] ?? 'http://localhost:5173/';
const SHOTS = process.argv[3];
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'msedge', headless: true });
const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`); };
const names = (page) => page.$$eval('#cands .card-name', (els) => els.map((e) => e.textContent));
const shot = async (page, n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };

const cspViolations = [];
async function fresh(viewport = { width: 1400, height: 900 }) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && /Content[- ]Security[- ]Policy|Refused to (load|execute|apply|connect|frame)/i.test(m.text())) cspViolations.push(m.text().slice(0, 200)); });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.errs = errs;
  await page.goto(URL_);
  await page.waitForSelector('#q');
  return page;
}
async function type(page, text) {
  await page.fill('#q', text);
  // 디바운스가 끝나 검색어가 확정(URL 반영)되고 "검색 중…" 이 사라질 때까지 대기
  await page.waitForFunction((t) => new URLSearchParams(location.hash.replace(/^#\??/, '')).get('q') === t && !document.querySelector('.search-status')?.textContent.includes('검색 중'), text, { timeout: 5000 });
  await page.waitForSelector('#cands .card, .member-card, .empty, .rec-list .rec, [role=alert]', { timeout: 8000 });
}
async function inl(page, text) {
  await page.fill('.inline-search', text);
  await page.waitForFunction((t) => new URLSearchParams(location.hash.replace(/^#\??/, '')).get('mq') === (t || null), text);
}

// ---- 1. 검색 전 상태
let page = await fresh();
check('검색 전: 안내와 한국어 지원 범위 표시', (await page.textContent('.detail-empty .landing')).includes('한국어 설명(AI 작성)이 있습니다. AI 번역·AI 작성·AI 검증 완료 중 어느 것인지는 각 설명에 표시합니다') && (await page.textContent('.detail-empty .landing')).includes('영어 원문과 공식 링크'));
check('범위 칩에 버전·개수 표시', /1\.154/.test(await page.textContent('.scope-chip')));
check('버전 선택: 앱에 담긴 20개 버전(1.130~1.154)', (await page.$$eval('#ver option', (o) => o.length)) === 20);
await shot(page, '01-initial');

// ---- 2. Table 검색 → 동명 API 분리
await type(page, 'Table');
let list = await names(page);
check('Table: sap.m.Table 과 sap.ui.table.Table 이 각각 후보로 표시', list.includes('sap.m.Table') && list.includes('sap.ui.table.Table'), list.slice(0, 4).join(', '));
check('Table: 이름이 정확히 일치하는 두 후보가 상단 2개', new Set(list.slice(0, 2)).has('sap.m.Table') && new Set(list.slice(0, 2)).has('sap.ui.table.Table'));
check('후보 중복 없음', new Set(list).size === list.length);
const card0 = await page.textContent('#cands .card');
check('후보 카드: 라이브러리·종류·한국어 상태·용도 표시', /sap\.(m|ui\.table)/.test(card0) && card0.includes('class') && card0.includes('이럴 때 씁니다') && /AI 작성/.test(card0));
await shot(page, '02-table-candidates');

// ---- 3. 전체 이름/대소문자/별칭
await type(page, 'sap.m.table');
list = await names(page);
check('대소문자 변형 sap.m.table → 공식 표기 sap.m.Table 이 1순위', list[0] === 'sap.m.Table', list[0]);
check('1순위 사유: 전체 이름 일치', (await page.textContent('#cands .card .reasons')).includes('전체 이름 일치'));
await type(page, '표');
list = await names(page);
check('한국어 별칭 “표” → 두 Table', list.includes('sap.m.Table') && list.includes('sap.ui.table.Table'), list.join(', '));
await type(page, '팝업');
list = await names(page);
check('한국어 별칭 “팝업” → sap.m.Dialog 포함', list.includes('sap.m.Dialog'), list.join(', '));
await type(page, '입력창');
check('한국어 별칭 “입력창” → sap.m.Input', (await names(page))[0] === 'sap.m.Input');
await type(page, 'Dialog');
list = await names(page);
check('짧은 이름 Dialog → sap.m.Dialog 상단', list.slice(0, 3).includes('sap.m.Dialog'), list.slice(0, 3).join(', '));

// ---- 4. 없는 API
await type(page, 'ZzzNotAnApi');
await page.waitForFunction(() => document.querySelector('.empty')?.textContent.includes('이 앱에 담긴 UI5 자료에는 없습니다'), null, { timeout: 8000 }); // 추천 후보가 없다고 판명된 뒤의 안내
check('결과 없음 상태: 안내 표시, 후보 0개', (await page.textContent('.empty')).includes('이 앱에 담긴 UI5 자료에는 없습니다') && (await names(page)).length === 0);
await shot(page, '03-empty');

// ---- 5. 상세: 섞임 없음
await type(page, 'Table');
await page.click('#cands .card:has-text("sap.ui.table.Table") >> nth=0');
await page.waitForSelector('.api-name');
check('sap.ui.table.Table 선택 → 상세 이름', (await page.textContent('.api-name')) === 'sap.ui.table.Table');
await page.click('role=tab[name=/^메서드/]');
await inl(page, 'bindRows');
check('ui.table.Table 메서드에 bindRows 있음', (await page.$$eval('.member .m-name', (e) => e.map((x) => x.textContent))).includes('bindRows'));
await inl(page, 'getPopinLayout');
check('ui.table.Table 에 sap.m.Table 의 getPopinLayout 이 섞이지 않음', (await page.$$('.member')).length === 0);
await page.click('role=tab[name=/^속성/]');
await inl(page, 'autoPopinMode');
check('ui.table.Table 속성에 sap.m.Table 의 autoPopinMode 없음', (await page.$$('.member')).length === 0);
await inl(page, 'fixedColumnCount');
check('ui.table.Table 속성에 fixedColumnCount 있음', (await page.$$('.member')).length === 1);
await page.click('.member-head');
check('항목 펼침: 한국어·영문 원문·자료형·기본값·예제 표시', await page.$eval('.member-body', (b) => ['한국어', '영어 원문', '자료형', '기본값', '복사'].every((t) => b.textContent.includes(t))));
await shot(page, '04-ui-table-property');

// 다른 후보로 이동 (상세 헤더 chip)
await page.click('.siblings button:has-text("sap.m.Table")');
await page.waitForFunction(() => document.querySelector('.api-name')?.textContent === 'sap.m.Table');
await page.click('role=tab[name=/^메서드/]');
await inl(page, 'bindRows');
check('sap.m.Table 메서드에 ui.table 전용 bindRows 없음', (await page.$$('.member')).length === 0);
await inl(page, 'addColumn');
check('sap.m.Table 메서드에 addColumn 있음', (await page.$$('.member')).length >= 1);
await page.click('role=tab[name=/^속성/]');
await inl(page, 'fixedColumnCount');
check('sap.m.Table 속성에 ui.table 의 fixedColumnCount 없음', (await page.$$('.member')).length === 0);

// ---- 6. 직접/상속
await inl(page, '');
const ownCount = (await page.$$('.member')).length;
check('이 클래스 항목 기본: 상속 배지 없음', (await page.$$eval('.member .b-inh', (e) => e.length)) === 0 && ownCount > 0, `직접 ${ownCount}개`);
await page.check('text=상속받은 것도 보기');
const withInh = (await page.$$('.member')).length;
const inhBadge = await page.$eval('.member .b-inh', (e) => e.textContent);
check('상속 포함: 항목 증가 및 정의된 클래스 표시', withInh > ownCount && inhBadge.startsWith('상속 · sap.'), `${ownCount} → ${withInh}, 예: ${inhBadge}`);
await page.click('role=tab[name=/^상속/]');
const chain = await page.textContent('.chain');
check('상속 탭: sap.m.Table > sap.m.ListBase > sap.ui.core.Control 체인', chain.includes('sap.m.ListBase') && chain.includes('sap.ui.core.Control'));
await shot(page, '05-inheritance');

// ---- 7. 이벤트·집합·참조
await page.click('role=tab[name=/^이벤트/]');
check('이벤트 탭에 popinChanged', (await page.textContent('.members')).includes('popinChanged'));
await page.click('role=tab[name=/^구성 요소/]');
check('구성 요소 탭에 columns', (await page.textContent('.members')).includes('columns'));
await page.click('role=tab[name=/^연결/]');
check('연결(Association) 탭 표시(항목이 없으면 안내)', (await page.textContent('.tab-body')).length > 0);

// ---- 8. 사용 조건·예제·버전
await page.click('role=tab[name=/^쓰기 전 확인/]');
const usage = await page.textContent('.tab-body');
check('쓰기 전 확인: 먼저 갖춰야 할 것 / 대표 예제의 순서 / 이렇게 쓰기를 권합니다 구분', ['먼저 갖춰야 할 것', '대표 예제의 순서', '이렇게 쓰기를 권합니다'].every((t) => usage.includes(t)));
check('쓰기 전 확인: 색 배지(공식 문서에 명시·ERP Lens가 씀) 없이 회색 근거 줄만, 공식 아님·사람 검토 문구 없음', !usage.includes('공식 문서에 명시') && !usage.includes('ERP Lens가 씀') && !usage.includes('공식 아님') && !usage.includes('사람이 검토') && usage.includes('근거:'));
await page.click('role=tab[name=/^예제/]');
const ex = await page.textContent('.tab-body');
check('예제: 지원 버전에서 실행 확인 배지(검증 기록 연동)', /UI5 1\.154\.\d+에서 실행 확인/.test(ex));
await shot(page, '06-examples');
await page.click('role=tab[name=/^버전/]');
const ver = await page.textContent('.tab-body');
check('버전 탭: 대상 버전·출처·deprecated/제거됨/disabled 구분', ver.includes('1.154') && ver.includes('원문 확인값(해시)') && ver.includes('제거됨') && ver.includes('disabled'));
await shot(page, '07-versions');

// ---- 9. 한국어 미준비 상태
await type(page, 'sap.m.Bar');
await page.click('#cands .card >> nth=0');
await page.waitForFunction(() => document.querySelector('.api-name')?.textContent === 'sap.m.Bar');
// 상세 한국어가 없는 API 는 첫 문장 AI 번역(있으면)과 영어 원문을 함께 보여 준다. 번역도 없으면 "준비되지 않았습니다" 안내.
// 번역 표시는 “AI 번역”만 쓰고(사람 검토 문구 없음), 첫 문장만이라는 안내는 안내문·툴팁에 둔다.
{
  const note = await page.textContent('.tab-body .notice');
  check('번역만 있는 API: 안내문에 “AI 번역 · 첫 문장만”과 영어 원문, 사람 검토 문구 없음', note.includes('AI 번역 · 첫 문장만') && note.includes('영어 원문') && !note.includes('검토'), note);
  const badge = await page.$eval('.detail-head .badges .b-draft', (e) => ({ t: e.textContent, title: e.title }));
  check('번역 배지: 글자는 “AI 번역”뿐, 툴팁에 첫 문장만·영어 원문', badge.t === 'AI 번역' && badge.title === 'AI 번역 · 첫 문장만. 전체는 영어 원문', JSON.stringify(badge));
  await page.click('.detail .tabs [role=tab]:has-text("메서드")');
  await page.waitForSelector('.m-sum .badge');
  const small = await page.$$eval('.m-sum .badge', (e) => [...new Set(e.map((x) => `${x.textContent}|${x.title}`))]);
  check('번역 목록 배지(멤버): “AI 번역”과 같은 툴팁', small.join() === 'AI 번역|AI 번역 · 첫 문장만. 전체는 영어 원문', small.join(' / '));
  await page.click('.detail .tabs [role=tab]:has-text("개요")');
}
await shot(page, '08-ko-missing');
check('콘솔/페이지 오류 없음(데스크톱 흐름)', page.errs.length === 0, page.errs.join('|'));
await page.context().close();

// ---- 10. 키보드
page = await fresh();
await type(page, 'Table');
await page.press('#q', 'ArrowDown');
const activeId = await page.getAttribute('#q', 'aria-activedescendant');
check('키보드: ArrowDown 으로 활성 후보 이동(aria-activedescendant)', activeId === 'cand-1', activeId);
const second = (await names(page))[1];
await page.press('#q', 'Enter');
await page.waitForFunction((n) => document.querySelector('.api-name')?.textContent === n, second);
check('키보드: Enter 로 활성 후보 선택', (await page.textContent('.api-name')) === second, second);
await page.context().close();

// ---- 11. 로딩·오류 상태
page = await fresh();
await page.route('**/data/v/1.154/lib/sap.m.pack', async (r) => { await new Promise((s) => setTimeout(s, 1200)); r.continue(); });
await type(page, 'Table');
await page.click('#cands .card:has-text("sap.m.Table") >> nth=0');
check('상세 로딩 상태 표시', await page.waitForSelector('text=상세 정보를 불러오는 중', { timeout: 1000 }).then(() => true, () => false));
await page.waitForSelector('.api-name');
await page.unroute('**/data/v/1.154/lib/sap.m.pack');
await page.route('**/data/v/1.154/lib/sap.ui.table.pack', (r) => r.abort());
await page.click('.siblings button:has-text("sap.ui.table.Table")');
await page.waitForSelector('[role=alert]:has-text("공식 자료를 불러오지 못했습니다")');
check('조회 실패 상태: 오류 안내 + 가짜 데이터 대체 안 함', (await page.textContent('[role=alert]')).includes('불러오지 못한 내용은 지어내지 않습니다'));
await shot(page, '09-error');
await page.unroute('**/data/v/1.154/lib/sap.ui.table.pack');
await page.click('text=다시 시도');
await page.waitForFunction(() => document.querySelector('.api-name')?.textContent === 'sap.ui.table.Table');
check('다시 시도하면 복구', true);
await page.context().close();

// 11b. 클래스 상세는 블록 단위 범위 요청으로 받는다: 요청량, 범위 미지원 호스트, 잘린 응답, 오프라인
{
  page = await fresh();
  const reqs = [];
  page.on('response', (r) => { if (/\/lib\/.*\.pack$/.test(r.url())) reqs.push({ url: r.url(), status: r.status(), range: r.request().headers()['range'], len: Number(r.headers()['content-length'] ?? 0) }); });
  await type(page, 'Button');
  await page.click('#cands .card:has-text("sap.m.Button") >> nth=0');
  await page.waitForSelector('.api-name');
  await page.waitForTimeout(800);
  const total = reqs.reduce((a, r) => a + r.len, 0);
  check('상세: 라이브러리 파일 전체가 아니라 범위 요청(206)으로 블록만 받음, 합계 200KB 미만', reqs.length >= 1 && reqs.every((r) => r.status === 206 && r.range) && total < 200 * 1024, JSON.stringify({ n: reqs.length, total }));
  await page.context().close();

  // 범위 요청을 지원하지 않는 호스트(Range 무시, 200 으로 전체 응답)에서도 같은 화면
  page = await fresh();
  await page.route('**/lib/*.pack', (r) => { const h = { ...r.request().headers() }; delete h['range']; r.continue({ headers: h }); });
  await type(page, 'Button');
  await page.click('#cands .card:has-text("sap.m.Button") >> nth=0');
  await page.waitForSelector('.api-name');
  check('범위 미지원 호스트(200 전체 응답)에서도 상세가 열림', (await page.textContent('.api-name')) === 'sap.m.Button');
  await page.context().close();

  // 잘린 응답은 지어내지 않고 오류로 알리며, 정상으로 돌아오면 다시 시도로 복구
  page = await fresh();
  await page.route('**/lib/sap.m.pack', (r) => r.fulfill({ status: 206, body: Buffer.from('xx') }));
  await type(page, 'Button');
  await page.click('#cands .card:has-text("sap.m.Button") >> nth=0');
  await page.waitForSelector('[role=alert]:has-text("공식 자료를 불러오지 못했습니다")');
  await page.unroute('**/lib/sap.m.pack');
  await page.click('text=다시 시도');
  await page.waitForFunction(() => document.querySelector('.api-name')?.textContent === 'sap.m.Button');
  check('잘린 응답: 오류 안내 → 다시 시도로 복구', true);
  // 오프라인(앞 시험에서 전체 받기 대체 경로로 바뀐 상태라 sap.m 파일은 이미 메모리에 있어 아직 받지 않은 라이브러리로 시험): 받지 않은 블록이면 오류 안내, 연결이 돌아오면 다시 시도로 복구
  await type(page, 'ZoomNope');
  await type(page, 'sap.ui.table.Table');
  await page.context().setOffline(true);
  await page.click('#cands .card:has-text("sap.ui.table.Table") >> nth=0');
  await page.waitForSelector('[role=alert]:has-text("공식 자료를 불러오지 못했습니다")');
  check('오프라인: 받지 않은 블록은 오류 안내(가짜 내용 없음)', (await page.textContent('[role=alert]')).includes('불러오지 못한 내용은 지어내지 않습니다'));
  await page.context().setOffline(false);
  await page.click('text=다시 시도');
  await page.waitForFunction(() => document.querySelector('.api-name')?.textContent === 'sap.ui.table.Table');
  check('연결이 돌아오면 다시 시도로 복구', true);
  await page.context().close();
}

// 11c. 주소로 상세를 바로 열 때: 상속 체인 블록을 한꺼번에 받고, 이름 검색용 멤버 색인은 상세가 끝난 뒤에 받는다. 결과 화면은 같다.
{
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const p = await ctx.newPage();
  const ev = [];
  const t0 = Date.now();
  p.on('request', (r) => { const u = r.url(); if (/\/lib\/.*\.pack$/.test(u)) ev.push({ k: 'pack-start', t: Date.now() - t0 }); if (/members\.json\.gz$/.test(u)) ev.push({ k: 'members-start', t: Date.now() - t0 }); });
  p.on('response', (r) => { if (/\/lib\/.*\.pack$/.test(r.url())) ev.push({ k: 'pack-end', t: Date.now() - t0 }); });
  await p.goto(URL_ + '#?v=1.154&q=Button&api=sap.m.Button&tab=property');
  await p.waitForSelector('.m-name');
  await p.waitForFunction(() => /메서드·속성·이벤트 1\d\d/.test(document.body.textContent), null, { timeout: 15000 }).catch(() => {});
  const packEnd = Math.max(...ev.filter((e) => e.k === 'pack-end').map((e) => e.t));
  const memStart = ev.find((e) => e.k === 'members-start')?.t;
  const packStarts = ev.filter((e) => e.k === 'pack-start').map((e) => e.t);
  check('바로 열기: 이름 검색용 멤버 색인은 상세 블록을 다 받은 뒤에 요청', memStart !== undefined && memStart >= packEnd, JSON.stringify({ packEnd, memStart }));
  check('바로 열기: 조상 클래스 블록을 순서대로가 아니라 거의 동시에 요청(첫 요청과 마지막 요청 간격 300ms 이내)', packStarts.length >= 3 && Math.max(...packStarts) - Math.min(...packStarts) < 300, JSON.stringify(packStarts));
  check('바로 열기: 상세와 왼쪽 목록(메서드·속성·이벤트 개수)이 모두 표시', (await p.textContent('.api-name')) === 'sap.m.Button' && /메서드·속성·이벤트 1\d\d/.test(await p.textContent('body')));
  await ctx.close();
}

// 11d. 내용이 없는 "쓰기 전 확인"·"예제" 탭은 숨기고, 내용이 있거나 주소로 연 경우는 보인다
{
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const p = await ctx.newPage();
  const tabsOf = async () => p.$$eval('.detail-pane [role=tab]', (e) => e.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  await p.goto(URL_ + '#?v=1.154&q=Card&api=sap.f.Card'); await p.waitForSelector('.api-name');
  let t = await tabsOf();
  check('내용 없는 클래스(sap.f.Card): 쓰기 전 확인·예제 탭이 없음', !t.some((x) => /^쓰기 전 확인/.test(x)) && !t.some((x) => /^예제/.test(x)) && t.some((x) => /^상속/.test(x)) && t.some((x) => /^버전/.test(x)), t.join('|'));
  await p.goto(URL_ + '#?v=1.154&q=Table&api=sap.m.Table'); await p.waitForFunction(() => document.querySelector('.api-name')?.textContent === 'sap.m.Table');
  t = await tabsOf();
  check('내용 있는 클래스(sap.m.Table): 쓰기 전 확인·예제 탭이 그대로 있음', t.some((x) => /^쓰기 전 확인/.test(x)) && t.some((x) => /^예제/.test(x)), t.join('|'));
  await p.goto(URL_ + '#?v=1.154&q=Card&api=sap.f.Card&tab=examples'); await p.waitForSelector('[role=tab][aria-selected=true]:has-text("예제")', { timeout: 10000 }).catch(() => {});
  t = await tabsOf();
  check('주소로 예제 탭을 연 경우: 내용이 없어도 그 탭이 보이고 선택됨(예전 주소가 깨지지 않음)', t.some((x) => /^예제/.test(x)) && (await p.$eval('.detail-pane [role=tab][aria-selected=true]', (e) => e.textContent)).startsWith('예제'));
  await ctx.close();
}

// 11e. 주소의 버전·개념·ABAP 항목이 앱에 없으면 한 줄로 알린다(말없이 첫 화면으로 가지 않음). 있는 주소에는 안내가 없다
{
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const p = await ctx.newPage();
  const note = async () => p.$eval('.detail-pane > .notice[role=status]', (e) => e.textContent).catch(() => null);
  await p.goto(URL_ + '#?v=9.99&q=Button&api=sap.m.Button'); await p.waitForSelector('.api-name');
  check('없는 버전 주소: 기준 버전으로 열었다고 알림', /UI5 9\.99 자료가 없어 1\.154로 열었습니다/.test((await note()) ?? ''), String(await note()));
  await p.goto(URL_ + '#?m=concept&cp=nope'); await p.waitForSelector('.detail-pane > .notice[role=status]', { timeout: 10000 }).catch(() => {});
  check('없는 개념 주소: 항목을 찾지 못했다고 알림', /“nope” 항목을 찾지 못했습니다/.test((await note()) ?? ''), String(await note()));
  await p.goto(URL_ + '#?m=abap&ab=nope'); await p.waitForSelector('.detail-pane > .notice[role=status]', { timeout: 10000 }).catch(() => {});
  check('없는 ABAP 항목 주소: 항목을 찾지 못했다고 알림', /“nope” 항목을 찾지 못했습니다/.test((await note()) ?? ''), String(await note()));
  await p.goto(URL_ + '#?v=1.154&q=Button&api=sap.m.Button'); await p.waitForSelector('.api-name'); await p.waitForTimeout(500);
  check('있는 주소에는 안내가 없음', (await note()) === null);
  await ctx.close();
}

// ---- 12. 작은 화면: 목록 복귀 시 검색어·스크롤 유지
page = await fresh({ width: 420, height: 800 });
await type(page, 'a'); // 결과가 많은 검색
const n = (await names(page)).length;
await page.$eval('.cands', (el) => { el.scrollTop = 1500; });
await page.waitForTimeout(150);
const before = await page.$eval('.cands', (el) => el.scrollTop);
const target = await page.$eval('#cands .card:nth-child(14) .card-name', (e) => e.textContent).catch(() => null);
await page.evaluate(() => { const li = [...document.querySelectorAll('#cands .card')].find((c) => c.getBoundingClientRect().top > 100); li.click(); });
await page.waitForSelector('.api-name');
check('작은 화면: 상세 열면 목록 숨김, 내용 잘림 없음(가로 스크롤 없음)', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
await shot(page, '10-mobile-detail');
await page.click('text=← 검색 결과');
await page.waitForSelector('#cands .card');
const after = await page.$eval('.cands', (el) => el.scrollTop);
check('목록 복귀: 검색어 유지', (await page.inputValue('#q')) === 'a');
check('목록 복귀: 스크롤 위치 유지', before > 0 && Math.abs(after - before) < 3, `${before} → ${after} (후보 ${n}개)`);
await shot(page, '11-mobile-list');
await page.goBack().catch(() => {});
await page.context().close();

// ---- 13. 새로고침/URL 복원
page = await fresh();
await page.goto(URL_ + '#?q=Table&api=sap.ui.table.Table&tab=method&inh=1');
await page.waitForSelector('.api-name');
check('URL 해시로 상태 복원(검색어·API·탭·상속 포함)', (await page.inputValue('#q')) === 'Table' && (await page.textContent('.api-name')) === 'sap.ui.table.Table' && (await page.isChecked('text=상속받은 것도 보기')));
await page.context().close();


// ---- 14. 다중 버전
page = await fresh();
await page.selectOption('#ver', '1.130');
await page.waitForFunction(() => document.querySelector('.scope-chip')?.textContent.includes('1.130.'));
check('버전 전환: 1.130 으로 바뀌고 URL(v) 반영', (await page.evaluate(() => location.hash)).includes('v=1.130'));
await type(page, 'Table');
list = await names(page);
check('1.130 에서도 Table 검색 → 두 후보', list.includes('sap.m.Table') && list.includes('sap.ui.table.Table'), list.slice(0, 3).join(', '));
await page.click('#cands .card:has-text("sap.m.Table") >> nth=0');
await page.waitForSelector('.api-name');
check('1.130 상세: 대상 버전 1.130.x 표시', /UI5 1\.130\./.test(await page.textContent('.detail-head')));
const note130 = await page.textContent('.tab-body');
check('1.130: 한국어(1.154 기준)가 이 버전 원문과 달라 재검토 필요 경고', note130.includes('내용이 달라 다시 확인이 필요') && note130.includes('1.154'));
await page.click('role=tab[name=/^버전/]');
check('버전 탭: 버전별 존재 여부 매트릭스(20칸)', (await page.$$('.avail .av')).length === 20);
await page.reload();
await page.waitForSelector('.api-name');
check('새로고침 후에도 선택 버전 유지', /1\.130/.test(await page.inputValue('#ver')) );
await page.context().close();

// 선택한 버전 기억(localStorage) — 같은 컨텍스트에서 다시 열면 마지막 버전
{
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const p1 = await ctx.newPage();
  await p1.goto(URL_); await p1.waitForSelector('#ver');
  await p1.selectOption('#ver', '1.136');
  await p1.waitForFunction(() => document.querySelector('.scope-chip')?.textContent.includes('1.136.'));
  const p2 = await ctx.newPage();
  await p2.goto(URL_); await p2.waitForSelector('#ver');
  check('마지막으로 고른 버전을 기억(새 탭에서 1.136)', (await p2.inputValue('#ver')) === '1.136');
  await ctx.close();
}

// 버전에 따라 없는 API: sap.f.HeroBanner 는 1.152 에 있고 1.151 에는 없다(OpenUI5 자료로 직접 확인한 값)
page = await fresh();
await page.goto(URL_ + '#?v=1.152&q=HeroBanner&api=sap.f.HeroBanner&tab=versions');
await page.waitForSelector('.avail');
const cell = async (m) => page.$eval(`.avail .av:has(.av-v:text-is("${m}"))`, (e) => e.className);
const c152 = await cell('1.152'), c151 = await cell('1.151');
check('가용성: 1.152 는 있음(초록), 1.151 은 없음', c152.includes('av-1') && c151.includes('av-0'), `${c152} / ${c151}`);
await page.click('.avail .av:has(.av-v:text-is("1.151"))');
await page.waitForSelector('[role=alert]:has-text("공식 자료에 없습니다")');
check('없는 버전으로 전환: “없음” 안내, 내용을 지어내지 않음', (await page.textContent('[role=alert]')).includes('추측하지 않습니다'));
await shot(page, '12-not-in-version');
await page.click('[role=alert] .btn:has-text("로 보기") >> nth=0');
await page.waitForSelector('.api-name');
check('“로 보기” 로 존재하는 버전에 복귀', (await page.textContent('.api-name')) === 'sap.f.HeroBanner');
await page.context().close();

// 가장 오래된 버전(1.130)과 범위 패널
page = await fresh();
await page.selectOption('#ver', '1.130');
await page.waitForFunction(() => document.querySelector('.scope-chip')?.textContent.includes('1.130.'));
await type(page, 'Button');
check('1.130 에서 sap.m.Button 검색 가능', (await names(page)).includes('sap.m.Button'));
await page.click('.scope-chip');
check('범위 패널: 앱에 담긴 버전 20개와 목록에 없는 버전 안내', (await page.textContent('.scope')).includes('20개') && (await page.textContent('.scope')).includes('목록에 없는 마이너 버전'));
await shot(page, '13-scope');
await page.context().close();

// ---- 15. 멤버 단위 버전 판정
page = await fresh();
// 1.130 에는 없는 sap.m.Button 의 badgeStyle (최근 도입, OpenUI5 자료로 확인한 값)
await page.goto(URL_ + '#?v=1.154&q=Button&api=sap.m.Button&tab=property&mq=badgeStyle');
await page.waitForSelector('.member-head');
await page.click('.member-head >> nth=0');
await page.waitForSelector('.life .avail .av');
const life154 = await page.textContent('.life');
check('멤버 판정: 1.154 에서 badgeStyle 사용 가능', life154.includes('사용 가능'), life154.slice(0, 120));
check('멤버 판정: 앱에 담긴 20개 버전 칸', (await page.$$('.life .avail .av')).length === 20);
const c130 = await page.$eval('.life .av:has(.av-v:text-is("1.130"))', (e) => e.className);
const c154 = await page.$eval('.life .av:has(.av-v:text-is("1.154"))', (e) => e.className);
check('멤버 판정: badgeStyle 1.130 없음 / 1.154 있음', c130.includes('av-0') && c154.includes('av-1'), `${c130} / ${c154}`);
await page.click('.life .av:has(.av-v:text-is("1.130"))');
await page.waitForFunction(() => document.querySelector('.scope-chip')?.textContent.includes('1.130.'));
// 1.130 으로 바꾸면 이 항목은 목록에 없다(그 버전 자료에 없음) → 상세 탭에서 “다른 버전에 있는 항목” 확인
await page.goto(URL_ + '#?v=1.130&q=Button&api=sap.m.Button&tab=versions');
await page.waitForSelector('text=지금 버전');
await page.waitForFunction(() => document.querySelector('.tab-body')?.textContent.includes('badgeStyle'));
{
  // 표의 해당 행을 직접 본다(설명 문단에도 같은 문구가 있어 페이지 전체 텍스트로는 검증이 안 된다).
  const row = page.locator('tr[data-relation]:has(td.mono:text-is("badgeStyle"))');
  check('1.130 버전 탭: badgeStyle 은 “이 버전 이후 버전에서 도입됨”(아직 도입 전)', (await row.getAttribute('data-relation')) === 'not-yet' && (await row.textContent()).includes('이 버전 이후 버전에서 도입됨'));
}
// 최신 1.154 에서 사라진 메서드: sap.m.Table.enhanceAccessibilityState (앱에 담긴 버전 중 1.130 에만 있음)
await page.goto(URL_ + '#?v=1.154&q=Table&api=sap.m.Table&tab=versions');
await page.waitForFunction(() => document.querySelector('.tab-body')?.textContent.includes('enhanceAccessibilityState'));
{
  const row = page.locator('tr[data-relation]:has(td.mono:text-is("enhanceAccessibilityState"))');
  check('1.154: enhanceAccessibilityState 는 “이 버전 이전에 있다가 사라짐”(과거 버전에만 있음)', (await row.getAttribute('data-relation')) === 'removed' && (await row.textContent()).includes('이 버전 이전에 있다가 사라짐'));
}
await shot(page, '14-member-life');
await page.context().close();

// ---- 16. 기본 버전 = 한국어 기준 버전 1.154 (SAP CODE 아카데미 사용 버전)
page = await fresh();
check('기본 선택 버전이 1.154', (await page.inputValue('#ver')) === '1.154');
await page.goto(URL_ + '#?v=1.154&q=Table&api=sap.m.Table&tab=overview');
await page.waitForSelector('.api-name');
check('1.154 에서는 한국어 “재검토 필요” 경고가 없음', !(await page.textContent('.tab-body')).includes('내용이 달라 다시 확인이 필요'));
await page.goto(URL_ + '#?v=1.130&q=Table&api=sap.m.Table&tab=overview');
await page.waitForFunction(() => document.querySelector('.scope-chip')?.textContent.includes('1.130.'));
check('1.130 에서는 기준(1.154)과 달라 경고', (await page.textContent('.tab-body')).includes('내용이 달라 다시 확인이 필요'));
await page.context().close();

// ---- 17. 4개 모드: 이름·메서드 검색 / 기능 추천 / API 탐색 / 문서 가이드
page = await fresh();
{
  const tabs = await page.$$eval('.mode-tabs [role=tab]', (e) => e.map((x) => ({ t: x.querySelector('.mt-label').textContent, on: x.getAttribute('aria-selected') })));
  check('찾는 방법 탭 5개(이름, 하고 싶은 일, 라이브러리별, 공식 문서 목차, 개념 익히기), 기본은 이름', tabs.map((x) => x.t).join('|') === '이름으로 찾기|하고 싶은 일로 찾기|라이브러리별 보기|공식 문서 목차|개념 익히기' && tabs[0].on === 'true', JSON.stringify(tabs));
}
// 17a. 메서드 이름 검색 → 묶음 → 클래스 선택 → 멤버 상세(4탭)
await type(page, 'setText');
await page.waitForSelector('.member-card');
check('메서드 이름 검색: 같은 이름은 한 묶음(“N개 클래스에 있음”)', /\d+개 클래스에 있음/.test(await page.textContent('.member-card')));
check('종류 필터 알약에 개수 표시(메서드·속성…)', (await page.$$('.pills .pill')).length === 6);
await page.click('.member-card .decl button.link');
await page.click('.member-card .decl .chip:text-is("sap.m.Button")');
await page.waitForSelector('.member-page .api-name');
check('멤버 상세: 이름·위치(breadcrumb)·URL(mem=)', (await page.textContent('.member-page .api-name')).startsWith('setText') && (await page.textContent('.crumb')).includes('sap.m.Button') && (await page.evaluate(() => location.hash)).includes('mem=method%3AsetText'));
check('멤버 상세: 탭 4개(설명·사용법·버전·쓸 수 있는 클래스)', (await page.$$eval('.member-page .tabs [role=tab]', (e) => e.map((x) => x.textContent))).join('|') === '설명|사용법·예제|버전|쓸 수 있는 클래스');
check('멤버 상세: 인자 표와 접근자 관계(속성 text)', (await page.textContent('.tab-body')).includes('sText') && (await page.textContent('.tab-body')).includes('text'));
await page.click('.member-page .tabs [role=tab]:has-text(\"사용법·예제\")');
check('사용법 탭: 호출 형태와 sap.ui.define(모듈 경로)', await page.waitForSelector('.tab-body pre').then(async () => { const t = await page.textContent('.tab-body'); return t.includes('setText(') && t.includes('sap.ui.define') && t.includes('sap/m/Button'); }));
await page.click('.member-page .tabs [role=tab]:has-text(\"버전\")');
await page.waitForSelector('.life .avail .av');
check('버전 탭: 20개 버전 칸', (await page.$$('.life .avail .av')).length === 20);
await page.click('.member-page .tabs [role=tab]:has-text(\"쓸 수 있는 클래스\")');
await page.waitForSelector('text=상속받아 쓸 수 있는 클래스');
check('쓸 수 있는 클래스: 선언 클래스와 상속 클래스(ToggleButton) 표시', (await page.textContent('.tab-body')).includes('sap.m.Button') && (await page.textContent('.tab-body')).includes('sap.m.ToggleButton'));
await page.click('.crumb .link.mono');
await page.waitForSelector('.tabs [role=tab]:has-text("생성자")');
check('breadcrumb 의 클래스 이름 → 클래스 개요로 복귀', (await page.textContent('.api-name')) === 'sap.m.Button');
await page.context().close();

// 17b. 클래스 지정 검색
page = await fresh();
await type(page, 'Button#setText');
await page.waitForSelector('.member-card');
{
  // Button 이라는 이름의 클래스가 여러 라이브러리에 있으므로 묶음이 정상이다: 선언 클래스는 모두 …Button 이고 기본 라이브러리(sap.m.Button)가 앞에 온다.
  const chips = await page.$$eval('.member-card:first-child .decl .chip', (e) => e.map((x) => x.textContent));
  check('Button#setText: 클래스를 지정하면 이름이 Button 인 클래스들만, sap.m.Button 이 앞', (await page.textContent('.member-card:first-child .card-name')) === 'setText' && chips.length >= 1 && chips.every((c) => /\.Button$/.test(c)) && chips[0] === 'sap.m.Button', chips.join(','));
}
await page.context().close();

// 17c. 이름 모드에서 결과가 0개이면 하고 싶은 일로 찾기 상위 3개를 바로 보여 준다(목업 docs/mockups/name-empty-suggest.html). 결과가 있으면 추천 자료를 받지도 않는다.
{
  const reqs = [];
  page = await fresh();
  page.on('request', (r) => reqs.push(r.url()));
  const model = () => reqs.filter((u) => /recipe-model/.test(u)).length;
  await type(page, 'Button');
  await page.waitForTimeout(800);
  check('이름 결과가 있으면 추천 후보 구역 없음, 추천 모델 파일도 받지 않음', (await page.$$('.empty')).length === 0 && (await page.$$('.rec-sec')).length === 0 && model() === 0, 'model requests ' + model());
  await type(page, '날짜');
  await page.waitForSelector('.rec-sec .rec-btn');
  const cards = await page.$$eval('.rec-sec .rec-btn', (els) => els.map((e) => e.querySelector('.card-name').textContent));
  const emptyText = await page.textContent('.empty');
  check('결과 0개: 짧은 안내 + 후보 3개 + “이름 일치 아님” 표시', cards.length === 3 && cards.includes('sap.m.DatePicker') && emptyText.includes('이름이 일치하는 클래스나 메서드는 없습니다.') && (await page.textContent('.rec-sec .rec-title')).includes('이름 일치 아님'), cards.join(', '));
  check('후보 구역에는 안내 버튼 한 개(“더 보기”)만, 옛 파란 버튼은 없음', (await page.$$('.empty .btn.primary')).length === 0 && (await page.textContent('.rec-sec > .btn')).includes('더 보기'));
  check('접근성: 후보 버튼의 이름은 클래스 이름, 설명은 추천 이유', await page.$$eval('.rec-sec .rec-btn', (els) => els.every((e) => document.getElementById(e.getAttribute('aria-labelledby')).textContent === e.querySelector('.card-name').textContent && document.getElementById(e.getAttribute('aria-describedby')).textContent.includes('추천한 이유'))));
  await page.click('.rec-sec .rec-btn');
  await page.waitForFunction(() => location.hash.includes('api=sap'));
  check('후보를 누르면 그 클래스 상세가 열림', (await page.evaluate(() => location.hash)).includes('api=sap.m.'), await page.evaluate(() => location.hash));
  await page.goBack();
  await page.waitForSelector('.rec-sec .rec-btn');
  await page.click('.rec-sec > .btn');
  await page.waitForSelector('.rec-list .rec');
  check('“더 보기” → 하고 싶은 일로 찾기(같은 질문 유지)', (await page.evaluate(() => location.hash)).includes('m=feature') && (await page.inputValue('#q')) === '날짜');
  await page.context().close();
  // 후보도 없는 말은 옛 안내(파란 버튼 포함)로 끝난다
  page = await fresh();
  await type(page, 'ZzzNotAnApi');
  await page.waitForFunction(() => document.querySelector('.empty .btn.primary'), null, { timeout: 8000 });
  check('후보도 없는 입력: 옛 안내와 “하고 싶은 일로 찾기” 버튼', (await page.$$('.rec-sec')).length === 0);
  await page.context().close();
}

// 17d. 기능 추천 모드: 컨트롤 3 + 메서드, 클릭하면 상세
page = await fresh();
await page.goto(URL_ + '#?m=feature&q=' + encodeURIComponent('댓글을 다는 기능을 추가하고 싶어'));
await page.waitForSelector('.rec-list .rec');
const featRecs = await page.$$eval('.rec-sec:first-of-type .rec-list .rec .card-name', (e) => e.map((x) => x.textContent.replace(/^\d+/, '')));
check('기능 추천: 컨트롤 기본 3개, FeedInput 이 먼저', featRecs.length === 3 && featRecs[0] === 'sap.m.FeedInput', featRecs.join(', '));
check('하고 싶은 일로 찾기: 추천한 이유·생성형 AI 아님·정확도 고지', await (async () => { const t = await page.textContent('.rec-sec'); return t.includes('추천한 이유') && t.includes('생성형 AI 아님') && /\d+%/.test(t); })());
await page.waitForSelector('section[aria-label="추천 메서드"] .rec');
check('기능 추천: 추천 메서드·이벤트도 함께(클래스 이름과 함께 표시)', (await page.$$('section[aria-label="추천 메서드"] .rec')).length >= 1);
check('추천 메서드: 정확도가 낮은 실험적 기능이라는 고지와 자체 평가 수치를 함께 표시', await (async () => { const t = await page.textContent('section[aria-label="추천 메서드"]'); return t.includes('정확도가 낮은 실험적') && /\d+%/.test(t); })());
await page.click('section[aria-label="추천 메서드"] .rec >> nth=0');
await page.waitForSelector('.member-page .api-name');
check('추천 메서드 클릭 → 멤버 상세', (await page.$$('.member-page .tabs [role=tab]')).length === 4);
await page.context().close();

// 17e. 추천 자료 로딩 실패는 “결과 없음”과 다르게 알리고, 재시도하면 복구된다
page = await fresh();
await page.route('**/data/v/1.154/intent.json.gz', (r) => r.abort());
await page.goto(URL_ + '#?m=feature&q=' + encodeURIComponent('댓글을 다는 기능'));
await page.waitForSelector('[role=alert]:has-text("추천용 자료를 불러오지 못했습니다")');
check('추천 자료 실패: “불러오기에 실패”로 알리고 “찾지 못했습니다(결과 없음)” 문구는 쓰지 않음', (await page.$$('.empty')).length === 0 && (await page.textContent('[role=alert]')).includes('불러오기에 실패한 것입니다'));
await page.unroute('**/data/v/1.154/intent.json.gz');
await page.click('[role=alert] >> text=다시 시도');
await page.waitForSelector('.rec-list .rec', { timeout: 15000 });
check('추천 자료 실패 후 “다시 시도” → 추천 결과 복구', (await page.$$('.rec-list .rec')).length >= 3);
await page.context().close();

// 17f. API 탐색 모드: 라이브러리 → 클래스 → 생성자 탭(ui5.sap.com 탭 순서)
page = await fresh();
await page.click('#mode-browse');
await page.waitForSelector('.lib-list');
check('API 탐색: 라이브러리 목록(sap.m 포함, 개수 표시)', /sap\.m[\s\S]*\d+개/.test(await page.textContent('.lib-list')));
await page.click('.lib-row:has-text("sap.m") >> nth=0');
await page.waitForSelector('.class-list .class-row');
await page.fill('#clsq', 'Butt');
await page.waitForSelector('.class-row:has(.cname:text-is("Button"))');
await page.click('.class-row:has(.cname:text-is("Button"))');
await page.waitForSelector('.api-name');
check('API 탐색 → 클래스 선택 → 상세', (await page.textContent('.api-name')) === 'sap.m.Button');
check('개요: 제목 “언제 쓰나요”와 합친 탭 이름', await (async () => { await page.click('.detail .tabs [role=tab]:has-text("개요")'); const body = await page.textContent('.tab-body'); return body.includes('언제 쓰나요') &&body.includes('구성 한눈에 보기'); })());
check('클래스 탭 순서가 ui5.sap.com 과 같음(개요·생성자·속성·구성 요소·연결·이벤트·메서드)', await (async () => { const t = await page.$$eval('.detail .tabs [role=tab]', (e) => e.map((x) => x.textContent.replace(/[A-Za-z· 0-9+]+$/, '').trim() || x.textContent)); const want = ['개요', '생성자', '속성', '구성 요소(Aggregation)', '연결(Association)', '이벤트', '메서드']; return want.every((w, i) => t[i] && t[i].startsWith(w)); })());
await page.click('.detail .tabs [role=tab]:has-text("생성자")');
await page.waitForSelector('text=만드는 형태');
check('생성자 탭: 인자 표와 new 호출 형태', (await page.textContent('.tab-body')).includes('mSettings') && (await page.textContent('.tab-body')).includes('new sap.m.Button('));
check('생성자 탭(Button): mSettings 설정 객체 안내 있음', await (async () => { const t = await page.textContent('.tab-body'); return t.includes('mSettings 객체에는') && t.includes('쓸 수 있는 설정 이름'); })());
check('생성자 탭: 정형 문장은 한국어(AI 번역 표시) + 영어 원문 전체', await (async () => { const t = await page.textContent('.tab-body'); const k = await page.textContent('.ctor-ko'); return k.includes('새 Button 객체를 만드는 생성자입니다.') && k.includes('AI 번역') && t.includes('Constructor for a new') && t.includes('See sap.ui.base.ManagedObject#constructor'); })());
check('생성자 탭: sId·mSettings 설명 한국어, 영어 원문 펼치기', (await page.textContent('.tab-body .tbl')).includes('새 컨트롤의 초기 설정.') && (await page.$$('.tab-body .tbl details')).length === 2);
await page.goto(URL_ + '#?m=browse&api=sap.ui.model.json.JSONModel&tab=ctor');
await page.waitForSelector('.ctor-ko');
check('생성자 탭(JSONModel): 고유 설명은 영어 그대로, 안내 문구', (await page.textContent('.ctor-ko')).includes('나머지 설명은 번역하지 않았습니다') && (await page.textContent('.tab-body')).includes('When observation is activated') && (await page.$$('.tab-body .tbl details')).length === 0);
check('생성자 탭(JSONModel): 인자에 mSettings 가 없으면 설정 객체 안내 없음', await (async () => { const t = await page.textContent('.tab-body'); return t.includes('new sap.ui.model.json.JSONModel()') && !t.includes('mSettings') && !t.includes('쓸 수 있는 설정 이름'); })());
await page.goto(URL_ + '#?m=browse&api=sap.ui.model.ClientListBinding&tab=ctor');
await page.waitForSelector('text=만드는 형태');
check('생성자 탭(ClientListBinding): 필수 인자 3개가 자리표시로 보이고 “실행해 확인하지 않음” 표시 유지', await (async () => { const t = (await page.textContent('.tab-body')).replace(/\s+/g, ' '); return t.includes('new sap.ui.model.ClientListBinding(/* oModel: sap.ui.model.Model */, /* sPath: string */, /* oContext: sap.ui.model.Context */)') && t.includes('실행해 확인하지 않음'); })());
await page.goto(URL_ + '#?m=browse&api=sap.m.routing.Targets&tab=ctor');
await page.waitForSelector('text=만드는 형태');
check('생성자 탭(sap.m.routing.Targets): 필수 인자 oOptions 가 보임', (await page.textContent('.tab-body')).includes('new sap.m.routing.Targets(/* oOptions: object */)'));
await page.goto(URL_ + '#?m=browse&api=sap.m.routing.Targets&tab=overview');
await page.waitForSelector('text=써 보기');
check('개요 써 보기(sap.m.routing.Targets): sap.ui.define 형태에도 필수 인자가 보임', (await page.textContent('.tab-body')).includes('new Targets(/* oOptions: object */)'));
await page.context().close();

// 17g. 문서 목차(최신 문서 기준 하나, 1.154 에만 있음): 1.154 에서는 탭·목차·출처 표기가 있고, 목차 자료가 없는 버전에서는 탭이 숨겨지며 m=guide 주소는 한 줄 안내가 나온다.
page = await fresh();
await page.click('#mode-guide');
await page.waitForSelector('.guide .tree');
check('문서 목차: 목차 트리가 보이고 항목이 1,000개 넘음 + 출처 표기(링크·CC BY 4.0·변경 여부)가 하단에 있음', (await page.$$('.guide .tree .tnode')).length > 5 && /SAP-docs\/sapui5/.test(await page.textContent('.guide-credit')) && /CC BY 4\.0/.test(await page.textContent('.guide-credit')) && /문서 제목 목록만 추출/.test(await page.textContent('.guide-credit')));
await page.fill('#gq', 'data binding'); await page.waitForSelector('.topic-hits .class-row');
await page.click('.topic-hits .class-row');
await page.waitForSelector('.guide-page a.btn.primary');
check('문서 목차: 항목을 열면 공식 문서 링크가 ui5.sap.com 주소(topic 키)로 걸림', /^https:\/\/ui5\.sap\.com\/[^/]+\/#\/topic\/[0-9a-f]{32}$/.test(await page.getAttribute('.guide-page a.btn.primary', 'href')), await page.getAttribute('.guide-page a.btn.primary', 'href'));
await page.goto(URL_ + '#?v=1.153&q=&m=name'); await page.waitForSelector('.mode-tabs');
check('목차 자료가 없는 버전(1.153): 탭 4개, 공식 문서 목차 탭이 없음', !(await page.$('#mode-guide')) && (await page.$$('.mode-tabs [role=tab]')).length === 4);
await page.goto(URL_ + '#?v=1.153&m=guide'); await page.waitForSelector('.cands .notice[role=status]');
check('목차 자료가 없는 버전에서 m=guide 주소: 한 줄 안내(불러오기 실패 경고와 구분)', (await page.textContent('.cands .notice')).includes('공식 문서 목차는 이 앱에 담겨 있지 않습니다') && !(await page.$('[role=alert]')));
await page.context().close();

// 17h. 한국어 자료: “준비 안 됨(404)” 과 “조회 실패” 를 구분
page = await fresh();
await page.goto(URL_ + '#?q=Bar&api=sap.m.Bar');
await page.waitForSelector('.api-name');
check('한국어 파일이 없는 API(Bar): 실패 배너 없이 영어 원문 + AI 번역 안내', (await page.$$('[role=alert]:has-text("한국어 설명 자료를")')).length === 0 && (await page.textContent('.tab-body')).includes('영어 원문') && (await page.textContent('.tab-body')).includes('AI 번역 · 첫 문장만'));
await page.route('**/data/ko/sap.m.Table.json', (r) => r.abort());
await page.goto(URL_ + '#?q=Table&api=sap.m.Table');
await page.reload();
await page.waitForSelector('[role=alert]:has-text("한국어 설명 자료를")');
check('한국어 조회 실패(Table): “불러오지 못했습니다” 경고와 재시도 버튼', (await page.textContent('[role=alert]')).includes('다시 시도'));
await page.unroute('**/data/ko/sap.m.Table.json');
await page.click('[role=alert] >> text=다시 시도');
await page.waitForFunction(() => !document.querySelector('[role=alert]') || !document.querySelector('[role=alert]').textContent.includes('한국어 설명 자료를'), null, { timeout: 15000 });
check('재시도 후 한국어 설명 복구(경고 사라짐)', (await page.$$('[role=alert]:has-text("한국어 설명 자료를")')).length === 0 && (await page.textContent('.tab-body')).includes('반응형'));
await page.context().close();

// 17i. 잘못된 해시는 API 이름으로 채택되지 않는다
page = await fresh();
await page.goto(URL_ + '#?api=../../etc/passwd&q=x');
await page.waitForTimeout(800);
check('해시 api=../../etc/passwd: 상세가 열리지 않고 시작 화면 유지', (await page.$$('.api-name')).length === 0 && (page.errs ?? []).length === 0);
await page.context().close();

// ---- 18. 첫 화면·한눈에 보기·표기
page = await fresh();
check('첫 화면(데스크톱): 오른쪽에 시작 안내와 예시, 소개', await page.isVisible('.detail-empty .landing') && (await page.textContent('.detail-empty .about')).includes('학습자용') && (await page.textContent('.detail-empty .about')).includes('Demo Kit'));
check('첫 화면: 자체 평가 정확도 공개', /자체 평가에서 새 질문 \d+개 중 \d+%/.test(await page.textContent('.detail-empty .about')));
await page.click('#mode-feature');
await page.waitForSelector('.detail-empty .chip');
await page.click('.detail-empty .chip >> nth=0');
await page.waitForSelector('.rec-list .rec');
check('기능 추천 첫 화면 예시 클릭 → 바로 추천 결과', (await page.$$('.rec-sec:first-of-type .rec-list .rec')).length === 3);
await page.goto(URL_ + '#?v=1.154&q=Table&api=sap.m.Table');
await page.waitForSelector('.glance');
const gl = await page.textContent('.glance');
check('상세 맨 위 한눈에 보기: “1.154 에서 사용 가능”과 20개 점', gl.includes('1.154에서 사용 가능') && (await page.$$('.glance .dot')).length === 20);
await page.click('.glance .dot >> nth=3');
await page.waitForFunction(() => !document.querySelector('.scope-chip')?.textContent.includes('1.154.'));
check('점을 누르면 그 버전으로 전환', !(await page.textContent('.scope-chip')).includes('1.154.'));
await page.goto(URL_ + '#?v=1.154&q=Table&api=sap.m.Table&tab=versions');
await page.waitForSelector('.life-list');
const vt = await page.textContent('.tab-body');
check('클래스 버전 탭: 도입 표기(≤ 또는 정확한 도입)와 계산값 고지', (vt.includes('≤') || vt.includes('에서 도입') || vt.includes('사이에 도입')) && vt.includes('ERP Lens가 공식 api.json을 버전끼리 비교해 계산'));
await page.goto(URL_ + '#?v=1.154&q=Button&api=sap.m.Button&tab=property&mq=badgeStyle');
await page.waitForSelector('.member-head');
await page.click('.member-head >> nth=0');
await page.waitForSelector('.life .life-list');
const lt = await page.textContent('.life');
check('멤버: badgeStyle 은 1.130(없음)·1.133(있음) 사이 도입으로 표기(그 사이 버전은 앱에 없음)', lt.includes('사이에 도입') && lt.includes('1.130') && lt.includes('1.133'), lt.slice(0, 220));
await page.goto(URL_ + '#?v=1.154&q=Table&api=sap.m.Table&tab=method&mq=enhanceAccessibilityState');
await page.context().close();

// ---- 19. 예제 실행(격리된 iframe + 전용 페이지) — 인터넷(UI5 CDN) 필요
page = await fresh();
await page.goto(URL_ + '#?v=1.154&q=Table&api=sap.m.Table&tab=examples');
await page.waitForSelector('.example');
await page.click('.example >> nth=0 >> text=실행해 보기');
await page.waitForSelector('iframe.runframe');
const fe = await page.$eval('iframe.runframe', (f) => ({ sandbox: f.getAttribute('sandbox'), src: f.getAttribute('src') }));
check('예제 iframe: sandbox 는 allow-scripts 만(allow-same-origin 없음), 전용 페이지를 연다', fe.sandbox === 'allow-scripts' && /example-runner\.html$/.test(fe.src), JSON.stringify(fe));
const runner = await (async () => { for (let i = 0; i < 60; i++) { const f = page.frames().find((x) => /example-runner\.html/.test(x.url())); if (f) { try { if (await f.locator('.sapMListTbl tbody tr.sapMListTblRow').count() >= 1) return f; } catch {} } await page.waitForTimeout(500); } return null; })();
check('예제 iframe: 실제로 UI5 테이블이 렌더링됨(postMessage 로 코드 전달)', !!runner);
check('예제 iframe 안에서 부모 저장소에 접근 불가(opaque origin)', await (async () => { const f = page.frames().find((x) => /example-runner\.html/.test(x.url())); if (!f) return false; return f.evaluate(() => { try { return typeof window.parent.document.body === 'undefined'; } catch { return true; } }); })());
await page.context().close();

// 다른 출처의 사이트가 예제 실행 페이지를 (sandbox 없이) 끼워 넣고 코드를 보내도 실행하지 않는다.
// 미리보기·개발 서버에는 frame-ancestors 헤더가 없어 끼워 넣기 자체는 되므로, 페이지 안의 출처 검사만 시험된다.
{
  // 다른 출처 = 같은 PC 의 다른 포트. (page.route 로 꾸민 가짜 공개 사이트는 브라우저가 localhost 끼워 넣기를 막아 시험이 안 된다)
  const runnerUrl = new URL('example-runner.html', URL_).href;
  const other = createServer((_, res) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(`<!doctype html><iframe id="f" src="${runnerUrl}"></iframe>`); });
  await new Promise((ok) => other.listen(0, '127.0.0.1', ok));
  const ctx = await browser.newContext();
  const ap = await ctx.newPage();
  await ap.goto(`http://127.0.0.1:${other.address().port}/`);
  const f = await (async () => { for (let i = 0; i < 40; i++) { const x = ap.frames().find((fr) => /example-runner\.html/.test(fr.url())); if (x) { try { if (await x.$('#content')) return x; } catch {} } await ap.waitForTimeout(250); } return null; })();
  await ap.evaluate(() => document.getElementById('f').contentWindow.postMessage({ type: 'run', version: '1.154.0', code: 'document.title = "ran"' }, '*'));
  await ap.waitForTimeout(1500);
  const state = f ? await f.evaluate(() => ({ boot: !!document.getElementById('sap-ui-bootstrap'), title: document.title })) : null;
  check('예제 실행 페이지: 다른 출처가 끼워 넣고 보낸 코드는 무시(UI5 로딩·코드 실행 없음)', !!state && !state.boot && state.title !== 'ran', JSON.stringify(state));
  await ctx.close();
  other.close();
}

// 모바일: 탭은 한 줄(가로 스크롤), 머리글은 낮게
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const mp = await ctx.newPage();
  await mp.goto(URL_ + '#?v=1.154&q=Table&api=sap.m.Table');
  await mp.waitForSelector('.glance');
  const tabsH = await mp.$eval('.tabs', (e) => e.getBoundingClientRect().height);
  const topH = await mp.$eval('.top', (e) => e.getBoundingClientRect().height);
  check('모바일: 탭이 한 줄(높이 70px 이하)', tabsH <= 70, `${tabsH}`);
  // 머리 줄이 제품 탭(UI5|ABAP)과 버전 선택까지 품으므로 두 줄까지 허용한다(예전에는 세 줄로 나뉘어 있었음).
  check('모바일: 머리글이 낮음(제품 탭·버전 포함, 높이 110px 이하)', topH <= 110, `${topH}`);
  const noScroll = await mp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  check('모바일: 가로 스크롤 없음', noScroll);
  await ctx.close();
}

// ---- 19b. 상위 탭(UI5 | ABAP)과 맥락 바
{
  let p = await fresh();
  const hash = () => p.evaluate(() => decodeURIComponent(location.hash));
  check('상위 탭 2개(UI5, ABAP), 기본은 UI5', (await p.$$eval('.ptab-list [role=tab]', (e) => e.map((x) => `${x.querySelector('b').textContent}:${x.getAttribute('aria-selected')}`).join('|'))) === 'UI5:true|ABAP:false');
  check('UI5: 버전 선택과 찾는 방법 탭 5개가 보임', (await p.isVisible('#ver')) && (await p.$$('.mode-tabs [role=tab]')).length === 5);
  await p.click('#mode-feature');
  await p.click('#ptab-abap');
  await p.waitForSelector('.gchips');
  check('ABAP: 버전 선택·범위 표시가 없고, 자리 채우기 안내 알약도 없음', (await p.$('#ver')) === null && (await p.$('.scope-chip')) === null && (await p.$('.ctx-note')) === null);
  check('ABAP: 그룹 칩(전체+10: 개념·환경·모듈화·ABAP Dictionary 포함)과 주소 m=abap', (await p.$$('.gchip')).length === 11 && /m=abap/.test(await hash()));
  await p.click('#ptab-ui5');
  await p.waitForSelector('#ver');
  check('UI5 로 돌아오면 직전에 쓰던 방법(하고 싶은 일로 찾기)이 열림', (await p.getAttribute('#mode-feature', 'aria-selected')) === 'true');
  await p.click('#ptab-abap');
  await p.waitForSelector('.gchips');
  await p.click('.gchip:has-text("데이터베이스")');
  await p.waitForFunction(() => decodeURIComponent(location.hash).includes('ag=데이터베이스'));
  check('그룹 "데이터베이스": 목록 12개', (await p.$$('.member-head')).length === 12);
  await p.reload(); await p.waitForSelector('.gchips');
  check('새로고침해도 ABAP·그룹 유지', (await p.textContent('.gchip[aria-pressed=true]')).startsWith('데이터베이스') && (await p.$$('.member-head')).length === 12);
  await p.click('.gchip:has-text("전체")');
  await p.click('.member-head >> nth=0');
  await p.waitForSelector('.detail-pane .api-name');
  check('ABAP 항목 상세가 열림', (await p.textContent('.detail-pane .api-name')).length > 0);
  await p.click('#ptab-ui5');
  await p.waitForSelector('#ver');
  await p.focus('#ptab-ui5'); await p.keyboard.press('ArrowRight');
  await p.waitForSelector('.gchips');
  check('상위 탭: 오른쪽 화살표로 ABAP 이동, 포커스가 따라감', (await p.evaluate(() => document.activeElement?.id)) === 'ptab-abap');
  check('상위 탭 전환 중 페이지 오류 없음', p.errs.length === 0, p.errs.join(' | '));
  await p.context().close();

  // 이름 검색의 "ABAP 기본에도 있습니다" 안내 → ABAP 탭에서 그 항목이 열린다
  p = await fresh();
  await type(p, 'select');
  await p.waitForSelector('.notice:has-text("ABAP 기본") .chip');
  await p.click('.notice:has-text("ABAP 기본") .chip >> nth=0');
  await p.waitForSelector('.detail-pane .api-name');
  check('이름 검색의 ABAP 안내 → ABAP 탭에서 항목 상세가 열림', (await p.getAttribute('#ptab-abap', 'aria-selected')) === 'true' && (await p.textContent('.detail-pane .api-name')).length > 0);
  await p.context().close();

  // 모바일(390px): 상위 탭이 둘 다 보이고 가로 스크롤이 없다
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const mp = await ctx.newPage();
  await mp.goto(URL_ + '#?m=abap'); await mp.waitForSelector('.gchips');
  const box = (sel) => mp.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right }; });
  const ta = await box('#ptab-ui5'), tb = await box('#ptab-abap');
  check('모바일: 상위 탭 두 개가 모두 화면 안에 보임', ta.l >= 0 && tb.r <= 390, `${ta.l}~${tb.r}`);
  check('모바일(ABAP): 가로 스크롤 없음', await mp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await mp.goto(URL_ + '#?m=name'); await mp.waitForSelector('#ver');
  check('모바일(UI5): 가로 스크롤 없음', await mp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await ctx.close();
}

// ---- 19b-2. 반복 장식 정리(A안, docs/ui-gestalt/plan.md): 탭 색 막대 없음(선택은 색으로), 설정은 머리 한 곳, 눈에 보이는 ↗ 없음
{
  const p = await fresh();
  // 선택 표시용 색 막대: 2px 이상 테두리·안쪽 그림자를 가진 탭 요소
  const bars = () => p.evaluate(() => [...document.querySelectorAll('[role=tab]')].filter((e) => {
    const s = getComputedStyle(e);
    const side = ['Top', 'Bottom', 'Left', 'Right'].some((k) => parseFloat(s[`border${k}Width`]) >= 2 && s[`border${k}Style`] !== 'none' && !/rgba\(0, 0, 0, 0\)|transparent/.test(s[`border${k}Color`]));
    return side || /inset/.test(s.boxShadow);
  }).map((e) => e.className));
  check('장식: 검색 화면에는 탭 색 막대가 없음(선택 탭은 색으로 구분)', (await bars()).length === 0, (await bars()).join(','));
  check('장식: 버전 선택은 머리 줄 안 한 곳', (await p.$$('#ver')).length === 1 && (await p.$('.top #ver')) !== null && (await p.$('.ctx #ver')) === null);
  // 화면에 보이는 글자 전체(innerText)에서 ↗ 를 센다. 새 탭 안내는 화면 낭독기용 숨김 글자(.sr-only)로만 남긴다.
  const arrows = () => p.evaluate(() => (document.body.innerText.match(/↗/g) ?? []).length);
  check('장식: 공식 사이트 링크 3개, 눈에 보이는 ↗ 0개, 새 탭 안내는 숨김 글자로', (await arrows()) === 0 && (await p.$$('.mode-links a[target=_blank]')).length === 3 && (await p.textContent('.mode-links .ext-label .sr-only')).includes('새 탭'), String(await arrows()));
  await type(p, 'Table');
  await p.click('#cands .card:has-text("sap.m.Table") >> nth=0');
  await p.waitForSelector('.detail-head .head-actions');
  check('장식: 상세 화면에도 탭 색 막대가 없음(API 정보 종류 탭 포함)', (await bars()).length === 0, (await bars()).join(','));
  // 선택 탭은 색으로만 구분: 글자색·배경이 선택 안 된 탭과 다르고, 글자와 배경의 대비가 4.5:1 이상
  const tabColors = () => p.evaluate(() => {
    const lum = (c) => { const [r, g, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x).backgroundColor; if (!/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c; } return 'rgb(255, 255, 255)'; };
    return ['.detail .tabs', '.mode-tabs'].map((sel) => {
      const on = document.querySelector(`${sel} [aria-selected=true]`), off = document.querySelector(`${sel} [aria-selected=false]`);
      const a = lum(getComputedStyle(on).color), b2 = lum(bgOf(on));
      const ratio = (Math.max(a, b2) + 0.05) / (Math.min(a, b2) + 0.05);
      return { sel, ratio: Math.round(ratio * 10) / 10, differs: getComputedStyle(on).color !== getComputedStyle(off).color && bgOf(on) !== bgOf(off) };
    });
  });
  for (const scheme of ['light', 'dark']) {
    await p.emulateMedia({ colorScheme: scheme });
    await p.waitForFunction((t) => document.documentElement.dataset.theme === t, scheme, { timeout: 3000 });
    const r = await tabColors();
    check(`장식(${scheme}): 선택 탭은 글자색·배경으로 구분, 대비 4.5:1 이상`, r.every((x) => x.differs && x.ratio >= 4.5), JSON.stringify(r));
  }
  await p.emulateMedia({ colorScheme: 'light' });
  check('장식: 상세 화면에도 눈에 보이는 ↗ 0개', (await arrows()) === 0, String(await arrows()));
  check('장식: 상세 머리의 공식 링크 2개(문서·예제)는 묶음 하나, 각 링크에 ↗ 없음', (await p.$$eval('.head-actions .ext-group a', (a) => a.map((x) => x.textContent).join('|'))) === '문서(영어)|공식 예제 보기(영어)' && (await p.$$eval('.head-actions .ext-group a', (a) => a.every((x) => x.target === '_blank' && /noopener/.test(x.rel)))));
  check('장식: 모양=기능 — 다른 검색 결과는 글자 링크, 필터는 붙은 분할 버튼, 상태 배지는 각진 표', await p.evaluate(() => {
    const sib = document.querySelector('.siblings button'), pill = document.querySelector('.pills .pill'), badge = document.querySelector('.detail-head .badge');
    return !!sib && sib.classList.contains('link') && getComputedStyle(pill).borderTopRightRadius === '0px' && parseFloat(getComputedStyle(badge).borderTopLeftRadius) <= 4;
  }));
  await p.context().close();
}

// ---- 19b-3. 휴대폰 폭(390px): 주요 화면 모두 가로 넘침 0 (문서 전체와 목록·상세 칸, 보이는 ↗ 0개)
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mp = await ctx.newPage();
  const screens = ['#?q=Table', '#?q=Table&api=sap.m.Table', '#?q=Table&api=sap.m.Table&tab=method', '#?q=Table&api=sap.m.Table&tab=versions',
    '#?q=setText&api=sap.m.Button&mem=method:setText', '#?q=setText&api=sap.m.Button&mem=method:setText&tab=musage', '#?m=browse&lib=sap.m', '#?m=guide', '#?m=concept&cp=binding',
    '#?m=abap&ab=data', '#?m=abap&az=tcode&ab=se38', '#?m=abap&az=compare&ab=into-vs-appending'];
  const bad = [];
  for (const h of screens) {
    await mp.goto(URL_ + h); await mp.reload();
    // 화면마다 그리는 요소가 달라 공통으로 칸(.pane)이 생긴 뒤 자료가 그려질 때까지 잠시 기다린다
    await mp.waitForSelector('.pane', { state: 'attached' }); await mp.waitForTimeout(1800);
    if (!(await mp.$('.pane .api-name, .pane .card, .pane .member-head, .pane .class-row, .pane .lib-row, .pane .tree, .pane .cp-list, .pane .cp-detail, .pane .notice'))) bad.push(`${h} 내용 없음`);
    const r = await mp.evaluate(() => ({ doc: document.documentElement.scrollWidth - window.innerWidth, pane: Math.max(0, ...[...document.querySelectorAll('.pane')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => e.scrollWidth - e.clientWidth)), arrows: (document.body.innerText.match(/↗/g) ?? []).length }));
    if (r.doc > 1 || r.pane > 1 || r.arrows > 0) bad.push(`${h} ${JSON.stringify(r)}`);
  }
  check(`모바일(390px): ${screens.length}개 화면 가로 넘침 0, 보이는 ↗ 0`, bad.length === 0, bad.join(' | '));
  await ctx.close();
}

// ---- 19b-4. 교차 검증 권고 3: 강조색 면 위 글자(선택됨 배지 .b-sel, 추천 순위 .rank)는 라이트·다크 모두 대비 4.5:1 이상
{
  const p = await fresh();
  await p.goto(URL_ + '#?m=feature&q=' + encodeURIComponent('댓글을 다는 기능을 추가하고 싶어'));
  await p.waitForSelector('.rec-list .rec');
  await p.click('.rec-list .rec >> nth=0');
  await p.waitForSelector('.rec .b-sel');
  const ratios = () => p.evaluate(() => {
    const lum = (c) => { const [r, g, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    return ['.rec .b-sel', '.rec .rank'].map((sel) => {
      const e = document.querySelector(sel); if (!e) return { sel, ratio: 0 };
      const s = getComputedStyle(e), a = lum(s.color), b = lum(s.backgroundColor);
      return { sel, ratio: Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 10) / 10 };
    });
  });
  for (const scheme of ['light', 'dark']) {
    await p.emulateMedia({ colorScheme: scheme });
    await p.waitForFunction((t) => document.documentElement.dataset.theme === t, scheme, { timeout: 3000 });
    const r = await ratios();
    check(`대비(${scheme}): 선택됨 배지·추천 순위 글자 대비 4.5:1 이상`, r.length === 2 && r.every((x) => x.ratio >= 4.5), JSON.stringify(r));
  }
  // API 상세 머리의 현재 버전 배지(.b-sel)
  await p.goto(URL_ + '#?q=Table&api=sap.m.Table');
  await p.waitForSelector('.detail-head .b-sel');
  for (const scheme of ['light', 'dark']) {
    await p.emulateMedia({ colorScheme: scheme });
    await p.waitForFunction((t) => document.documentElement.dataset.theme === t, scheme, { timeout: 3000 });
    const r = await p.$eval('.detail-head .b-sel', (e) => {
      const lum = (c) => { const [r, g, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const s = getComputedStyle(e), a = lum(s.color), b = lum(s.backgroundColor);
      return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 10) / 10;
    });
    check(`대비(${scheme}): API 상세 머리의 버전 배지 글자 대비 4.5:1 이상`, r >= 4.5, String(r));
  }
  await p.context().close();
}

// ---- 19b-5. 교차 검증 권고 4: 상세 탭 줄이 넘치면 흐림 + "더 보기", 탭은 Tab 한 번으로 들어오고 ← → Home End 로 이동
{
  for (const w of [1400, 390]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
    const p = await ctx.newPage();
    await p.goto(URL_ + '#?q=Table&api=sap.m.Table');
    await p.waitForSelector('.detail [role=tablist] [role=tab]');
    await p.waitForTimeout(300);
    const st = () => p.evaluate(() => {
      const wrap = document.querySelector('.tabs-wrap'), list = wrap.querySelector('[role=tablist]'), more = wrap.querySelector('.tabs-more');
      const tabs = [...list.querySelectorAll('[role=tab]')];
      return {
        over: list.scrollWidth > list.clientWidth + 1, right: wrap.classList.contains('more-r'), moreShown: !!more && getComputedStyle(more).display !== 'none',
        tabIdx: tabs.map((t) => t.tabIndex).join(''), sel: tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true'), n: tabs.length,
        focus: tabs.indexOf(document.activeElement), scroll: list.scrollLeft,
        lastIn: (() => { const r = tabs.at(-1).getBoundingClientRect(), L = list.getBoundingClientRect(); return r.right <= L.right + 1; })(),
      };
    });
    let s = await st();
    check(`상세 탭(${w}px): 넘치면 오른쪽 흐림·"더 보기" 표시`, s.over && s.right && s.moreShown, JSON.stringify(s));
    check(`상세 탭(${w}px): 선택 탭만 Tab 키 순서(tabIndex 0), 나머지 -1`, s.tabIdx === '0' + '-1'.repeat(s.n - 1), s.tabIdx);
    await p.click('.tabs-more');
    await p.waitForTimeout(500);
    check(`상세 탭(${w}px): "더 보기" 누르면 오른쪽으로 넘김`, (await st()).scroll > 0, String((await st()).scroll));
    await p.focus('.detail [role=tab][aria-selected=true]');
    await p.keyboard.press('ArrowRight');
    s = await st();
    check(`상세 탭(${w}px): → 키로 다음 탭 선택·초점 이동`, s.sel === 1 && s.focus === 1 && /tab=ctor/.test(await p.evaluate(() => location.hash)), JSON.stringify(s));
    await p.keyboard.press('End');
    await p.waitForTimeout(500);
    s = await st();
    check(`상세 탭(${w}px): End 키로 마지막 탭, 화면 안으로 넘겨지고 "더 보기" 사라짐`, s.sel === s.n - 1 && s.focus === s.n - 1 && s.lastIn && !s.right && !s.moreShown, JSON.stringify(s));
    await p.keyboard.press('ArrowRight');
    check(`상세 탭(${w}px): 마지막에서 → 는 처음으로`, (await st()).sel === 0);
    await p.keyboard.press('ArrowLeft');
    await p.keyboard.press('Home');
    s = await st();
    check(`상세 탭(${w}px): Home 키로 첫 탭`, s.sel === 0 && s.focus === 0, JSON.stringify(s));
    await ctx.close();
  }
}

// ---- 19c. ABAP 구역(문법 사전 | tcode 사전)
{
  let p = await fresh();
  const hash = () => p.evaluate(() => decodeURIComponent(location.hash));
  await p.goto(URL_ + '#?m=abap'); await p.waitForSelector('.azones');
  check('ABAP 구역 탭 3개, 기본은 문법 사전', (await p.$$eval('.azones [role=tab]', (e) => e.map((x) => `${x.querySelector('.az-label').textContent}:${x.getAttribute('aria-selected')}`).join('|'))) === '문법 사전:true|tcode 사전:false|헷갈리는 짝:false');
  check('ABAP 탭 안내(문법·tcode·비교)는 마우스 안내와 화면 낭독기로 제공', /tcode/.test(await p.getAttribute('#ptab-abap', 'title')) && /tcode/.test(await p.textContent('#ptab-abap')));
  await p.click('.gchip:has-text("개념·환경")');
  check('문법 사전: 개념·환경 그룹 11개', (await p.$$('.member-head')).length === 11);
  await p.click('.member-head:has-text("TSTC 테이블")');
  await p.waitForSelector('.detail-pane .api-name');
  check('개념 항목 상세에 "관련 tcode" 칩', (await p.$$('.detail-pane .relchip')).length >= 2);
  await p.click('.detail-pane .relchip:has-text("SE93")');
  await p.waitForSelector('.hops');
  check('관련 tcode 칩 → tcode 사전의 SE93 상세, 주소에 az=tcode&ab=se93', (await p.textContent('.detail-pane .api-name')).startsWith('SE93') && /az=tcode/.test(await hash()) && /ab=se93/.test(await hash()));
  check('tcode 사전: 그룹 칩(전체+3)과 목록 20개', (await p.$$('.gchip')).length === 4 && (await p.$$('.member-head')).length === 20);
  // 검색: 이름·하고 싶은 일·명령
  await p.fill('#tcode-q', '테이블 보기');
  check('"테이블 보기" → SE11·SE16 (SE84 설명 문장은 근거 없음으로 뺐다)', (await p.$$eval('.member-head .m-name', (e) => e.map((x) => x.textContent).sort().join(','))) === 'SE11,SE16');
  await p.fill('#tcode-q', '/nse38');
  check('"/nse38" → 명령 항목과 SE38 이 함께, 설명 줄 표시', (await p.$$eval('.member-head .m-name', (e) => e.map((x) => x.textContent).join('|'))) === 'Command Field|SE38' && (await p.textContent('.cmd-explain')).includes('/n') && (await p.textContent('.cmd-explain')).includes('ABAP Editor'));
  await p.fill('#tcode-q', 'se11');
  check('"se11" → SE11 이 맨 위', (await p.textContent('.member-head .m-name >> nth=0')) === 'SE11');
  await p.fill('#tcode-q', '');
  await p.click('.gchip:has-text("이관·설정")');
  check('그룹 "이관·설정": 목록 5개', (await p.$$('.member-head')).length === 5);
  await p.click('.gchip:has-text("전체")');
  await p.click('.member-head:has-text("SE38")');
  await p.waitForSelector('.hop');
  const hop = await p.textContent('.hops');
  check('SE38 상세: 입력(/nse38) → 열리는 곳, 할 수 있는 일', hop.includes('/nse38') && hop.includes('ABAP Editor') && (await p.textContent('.detail-pane')).includes('이 화면에서 할 수 있는 일'));
  check('tcode 상세: 공식 문서 링크가 새 탭·noopener', (await p.$$eval('.detail-pane a[href^="https://"]', (a) => a.length > 0 && a.every((x) => x.target === '_blank' && /noopener/.test(x.rel)))));
  await p.click('.detail-pane .relchip.concept');
  await p.waitForSelector('.detail-pane .api-name');
  check('개념 칩 → 문법 사전의 개념 항목, 주소에서 az 가 사라짐', (await p.textContent('.detail-pane .api-name')).includes('프로그램 만들기') && !/az=tcode/.test(await hash()) && (await p.getAttribute('#az-syntax', 'aria-selected')) === 'true');
  await p.click('#az-tcode'); await p.waitForSelector('#tcode-q');
  await p.click('.member-head:has-text("SE11")'); await p.waitForSelector('.hops');
  await p.reload(); await p.waitForSelector('.hops');
  check('새로고침해도 tcode 사전·SE11 상세 유지', (await p.textContent('.detail-pane .api-name')).startsWith('SE11') && (await p.getAttribute('#az-tcode', 'aria-selected')) === 'true');
  await p.click('.member-head:has-text("Command Field")'); await p.waitForSelector('.tbl');
  check('Command Field 상세: 명령 표 7행', (await p.$$('.tbl tbody tr')).length === 7);
  await p.focus('#az-tcode'); await p.keyboard.press('ArrowLeft');
  await p.waitForSelector('#abap-q');
  check('구역 탭: 왼쪽 화살표로 문법 사전 이동, 포커스가 따라감', (await p.evaluate(() => document.activeElement?.id)) === 'az-syntax' && !/az=tcode/.test(await hash()));
  await p.click('#ptab-ui5'); await p.waitForSelector('#ver');
  await p.click('#ptab-abap'); await p.waitForSelector('.azones');
  check('UI5 갔다가 ABAP 으로 돌아오면 문법 사전에서 시작', (await p.getAttribute('#az-syntax', 'aria-selected')) === 'true');
  check('ABAP 구역 전환 중 페이지 오류 없음', p.errs.length === 0, p.errs.join(' | '));
  await p.context().close();

  // 옛 ABAP 주소는 그대로 문법 사전 항목으로 열린다
  p = await fresh();
  await p.goto(URL_ + '#?m=abap&ab=select'); await p.waitForSelector('.detail-pane .api-name');
  check('옛 주소(#?m=abap&ab=select): 문법 사전의 SELECT 상세', (await p.textContent('.detail-pane .api-name')) === 'SELECT' && (await p.getAttribute('#az-syntax', 'aria-selected')) === 'true');
  await p.context().close();

  // 모바일(390px): 구역 탭·tcode 상세가 화면 안에 들어오고 가로 스크롤이 없다
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const mp2 = await ctx2.newPage();
  await mp2.goto(URL_ + '#?m=abap&az=tcode&ab=se38'); await mp2.waitForSelector('.hops');
  check('모바일(tcode 사전): 가로 스크롤 없음', await mp2.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  const zr = await mp2.$eval('.azones', (e) => ({ l: e.getBoundingClientRect().left, r: e.getBoundingClientRect().right }));
  check('모바일: 구역 탭이 화면 안에 보임', zr.l >= 0 && zr.r <= 391, `${zr.l}~${zr.r}`);
  await mp2.goto(URL_ + '#?m=abap&az=tcode&ab=cmd'); await mp2.waitForSelector('.tbl');
  check('모바일(Command Field 표): 페이지 가로 스크롤 없음', await mp2.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await ctx2.close();
}

// ---- 19d. ABAP 헷갈리는 짝(구역 3번째): 목록·비교표·문법 항목과의 왕복, 주소 복원
{
  let p = await fresh();
  const hash = () => p.evaluate(() => decodeURIComponent(location.hash));
  await p.goto(URL_ + '#?m=abap'); await p.waitForSelector('.azones');
  await p.click('#az-compare'); await p.waitForSelector('#compare-q');
  check('헷갈리는 짝: 목록 15개, 그룹 칩 없음, 주소 az=compare', (await p.$$('.member-head')).length === 15 && (await p.$$('.gchip')).length === 0 && /az=compare/.test(await hash()));
  await p.click('.member-head:has-text("INTO TABLE vs APPENDING TABLE")'); await p.waitForSelector('.cmp-tbl');
  check('비교 상세: 한 줄 차이와 표(머리 2칸+항목 3행)', (await p.textContent('.detail-pane .lead')).includes('APPENDING') && (await p.$$('.cmp-tbl tbody tr')).length === 3 && (await p.$$('.cmp-tbl thead th')).length === 3);
  await p.click('.detail-pane .relchip:has-text("PACKAGE SIZE")'); await p.waitForSelector('.detail-pane .api-name:has-text("PACKAGE SIZE")');
  check('"자세히 보기" 칩 → 문법 사전의 PACKAGE SIZE 상세(az 사라짐)', (await p.getAttribute('#az-syntax', 'aria-selected')) === 'true' && !/az=compare/.test(await hash()) && /ab=package-size/.test(await hash()));
  check('문법 상세 아래 "이 항목과 헷갈리는 짝" 칩', (await p.textContent('.detail-pane')).includes('이 항목과 헷갈리는 짝'));
  await p.click('.detail-pane .relchip:has-text("INTO TABLE vs APPENDING TABLE")'); await p.waitForSelector('.cmp-tbl');
  check('짝 칩 → 비교 화면으로 이동, 주소에 az=compare&ab=into-vs-appending', /az=compare/.test(await hash()) && /ab=into-vs-appending/.test(await hash()));
  await p.reload(); await p.waitForSelector('.cmp-tbl');
  check('새로고침해도 같은 비교 유지', (await p.textContent('.detail-pane .api-name')).startsWith('INTO TABLE'));
  await p.click('.member-head:has-text("Standard vs Sorted vs Hashed")'); await p.waitForSelector('.cmp-tbl');
  check('3열 비교(Standard·Sorted·Hashed): 머리 4칸', (await p.$$('.cmp-tbl thead th')).length === 4);
  await p.fill('#compare-q', 'xyzxyz');
  check('검색 결과 없음 안내', (await p.textContent('.empty')).includes('맞는 비교가 없습니다'));
  await p.fill('#compare-q', 'Domain');
  check('"Domain" 검색 → Domain vs Data Element · Value Table vs Check Table', (await p.$$('.member-head')).length === 2);
  await p.goto(URL_ + '#?m=abap&ab=select'); await p.waitForSelector('.detail-pane .api-name');
  check('옛 주소(#?m=abap&ab=select)는 그대로 문법 사전의 SELECT', (await p.textContent('.detail-pane .api-name')) === 'SELECT');
  await p.focus('#az-tcode'); await p.keyboard.press('ArrowRight'); await p.waitForSelector('#compare-q');
  check('구역 탭: tcode 에서 오른쪽 화살표로 헷갈리는 짝 이동, 포커스가 따라감', (await p.evaluate(() => document.activeElement?.id)) === 'az-compare');
  check('헷갈리는 짝 중 페이지 오류 없음', p.errs.length === 0, p.errs.join(' | '));
  await p.context().close();
  const mp3 = await (await browser.newContext({ viewport: { width: 390, height: 800 } })).newPage();
  await mp3.goto(URL_ + '#?m=abap&az=compare&ab=standard-sorted-hashed'); await mp3.waitForSelector('.cmp-tbl');
  check('모바일(헷갈리는 짝, 3열 표): 가로 스크롤 없음', await mp3.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await mp3.context().close();
}

// ---- 19d. 화면 모드(라이트·다크): 첫 방문은 시스템 설정, 버튼 2개로 선택, 선택은 저장
{
  const mk = async (colorScheme, init) => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, colorScheme });
    if (init) await ctx.addInitScript(init);
    const p = await ctx.newPage();
    await p.goto(URL_); await p.waitForSelector('#q');
    return p;
  };
  const th = (p) => p.evaluate(() => document.documentElement.dataset.theme);
  const bg = (p) => p.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const pressed = (p) => p.$$eval('.theme-toggle .tt-btn', (b) => b.map((x) => x.getAttribute('aria-pressed')).join(','));

  let p = await mk('dark');
  check('테마: 시스템이 다크면 첫 방문은 다크, 달 버튼이 눌림', (await th(p)) === 'dark' && (await pressed(p)) === 'false,true', `${await th(p)} ${await pressed(p)}`);
  const darkBg = await bg(p);
  check('테마: 버튼 2개(라이트·다크)에 이름과 안내 글자가 있음', (await p.$$eval('.theme-toggle .tt-btn', (b) => b.map((x) => `${x.getAttribute('aria-label')}/${x.title}`).join('|'))) === '밝은 화면으로/밝은 화면으로|어두운 화면으로/어두운 화면으로');
  await p.click('#theme-light');
  check('테마: 다크 시스템에서 라이트 버튼 → 라이트로 바뀌고 배경색이 달라짐', (await th(p)) === 'light' && (await pressed(p)) === 'true,false' && (await bg(p)) !== darkBg);
  await p.reload(); await p.waitForSelector('#q');
  check('테마: 새로고침해도 고른 라이트 유지(시스템은 다크)', (await th(p)) === 'light' && (await pressed(p)) === 'true,false');
  await p.emulateMedia({ colorScheme: 'light' }); await p.emulateMedia({ colorScheme: 'dark' });
  check('테마: 고른 뒤에는 시스템 설정이 바뀌어도 고른 값이 우선', (await th(p)) === 'light');
  await p.hover('#theme-dark');
  check('테마: 직접 고른 상태에서는 시스템과 같은 모드 버튼에 되돌림 안내가 붙음', (await p.getAttribute('#theme-dark', 'aria-label')) === '어두운 화면으로 (누르면 컴퓨터 설정대로 돌아감)' && (await p.getAttribute('#theme-light', 'aria-label')) === '밝은 화면으로');
  await p.click('#theme-dark');
  check('테마: 시스템과 같은 모드(다크) 버튼 → 저장이 지워지고 시스템 설정 따르기로 복귀', (await th(p)) === 'dark' && (await p.evaluate(() => localStorage.getItem('ui5lens.theme'))) === null && (await p.getAttribute('#theme-dark', 'aria-label')) === '어두운 화면으로');
  await p.emulateMedia({ colorScheme: 'light' });
  await p.waitForFunction(() => document.documentElement.dataset.theme === 'light', null, { timeout: 3000 });
  check('테마: 복귀한 뒤에는 시스템 설정 변화를 다시 따라감', (await th(p)) === 'light');
  await p.reload(); await p.waitForSelector('#q');
  check('테마: 복귀 상태가 새로고침 후에도 유지(저장값 없음, 시스템 라이트)', (await th(p)) === 'light' && (await p.evaluate(() => localStorage.getItem('ui5lens.theme'))) === null);
  await p.context().close();

  p = await mk('light');
  check('테마: 시스템이 라이트면 첫 방문은 라이트, 해 버튼이 눌림', (await th(p)) === 'light' && (await pressed(p)) === 'true,false');
  await p.emulateMedia({ colorScheme: 'dark' });
  await p.waitForFunction(() => document.documentElement.dataset.theme === 'dark', null, { timeout: 3000 });
  check('테마: 고르기 전에는 시스템 설정 변화를 따라감', (await th(p)) === 'dark' && (await pressed(p)) === 'false,true');
  await p.emulateMedia({ colorScheme: 'light' });
  await p.waitForFunction(() => document.documentElement.dataset.theme === 'light', null, { timeout: 3000 });
  await p.focus('#theme-dark'); await p.keyboard.press('Enter');
  check('테마: 키보드(Enter)로 다크 선택, 저장값 dark', (await th(p)) === 'dark' && (await p.evaluate(() => localStorage.getItem('ui5lens.theme'))) === 'dark');
  await p.context().close();

  p = await mk('light', () => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
  check('테마: 저장소가 막혀도 화면이 정상(시스템 설정으로 시작)', (await th(p)) === 'light' && (await p.$('#q')) !== null);
  await p.click('#theme-dark');
  check('테마: 저장소가 막혀도 이번 방문에서는 버튼이 동작', (await th(p)) === 'dark');
  await p.context().close();

  p = await mk('light', () => { try { localStorage.setItem('ui5lens.theme', 'purple'); } catch { /* 무시 */ } });
  check('테마: 손상된 저장값은 무시하고 시스템 설정을 따름', (await th(p)) === 'light');
  await p.context().close();

  const ctxM = await browser.newContext({ viewport: { width: 390, height: 800 }, colorScheme: 'dark' });
  const mp = await ctxM.newPage(); await mp.goto(URL_); await mp.waitForSelector('#q');
  const tb = await mp.$eval('.theme-toggle', (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right }; });
  check('테마(모바일): 버튼이 화면 안에 보이고 가로 스크롤 없음', tb.l >= 0 && tb.r <= 391 && await mp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${tb.l}~${tb.r}`);
  await ctxM.close();
}

// ---- 19e. UI5 개념 익히기: 목록·검색·상세·백링크·뒤로 가기·API 왕복·선과 상자 겹침
{
  const ids = ['mvc', 'view-controller', 'define', 'jsonmodel', 'binding', 'binding-mode', 'i18n', 'fragment', 'routing', 'formatter', 'filter', 'errors'];
  // 선의 좌표(d)를 선분으로 풀어 화면의 상자 영역과 비교한다. 연결 대상이 아닌 상자를 지나거나, 선끼리 겹치거나, 상자 글자가 잘리면 문제다.
  const geometry = () => {
    const g = document.querySelector('.cp-graph'), o = g.querySelector('svg').getBoundingClientRect();
    const boxes = [...g.querySelectorAll('.cp-node')].map((n) => { const r = n.getBoundingClientRect(); return { id: n.dataset.id || 'empty', l: r.left - o.left, t: r.top - o.top, r: r.right - o.left, b: r.bottom - o.top, clip: n.scrollHeight > n.clientHeight + 1 || n.scrollWidth > n.clientWidth + 1 }; });
    const bad = boxes.filter((x) => x.clip).map((x) => `clip ${x.id}`);
    const hit = (q, x, m) => Math.max(q[0], q[2]) > x.l - m && Math.min(q[0], q[2]) < x.r + m && Math.max(q[1], q[3]) > x.t - m && Math.min(q[1], q[3]) < x.b + m;
    const segs = [];
    const paths = [...g.querySelectorAll('path.cp-edge')];
    for (const p of paths) {
      const tk = p.getAttribute('d').match(/[MHV]|-?[\d.]+/g); let c = '', x = 0, y = 0, len = 0; const mine = [];
      for (let i = 0; i < tk.length; i++) {
        if (/[MHV]/.test(tk[i])) { c = tk[i]; continue; }
        if (c === 'M') { x = +tk[i]; y = +tk[++i]; continue; }
        const nx = c === 'H' ? +tk[i] : x, ny = c === 'V' ? +tk[i] : y; mine.push([x, y, nx, ny]); len += Math.abs(nx - x) + Math.abs(ny - y); x = nx; y = ny;
      }
      if (Math.abs(len - p.getTotalLength()) > 0.5) bad.push('length');
      const a = p.dataset.a, z = p.dataset.b, A = boxes.find((q) => q.id === a), Z = boxes.find((q) => q.id === z);
      const on = (px, py, q) => !!q && px >= q.l - 1 && px <= q.r + 1 && py >= q.t - 1 && py <= q.b + 1;
      if (!mine.length || !on(mine[0][0], mine[0][1], A) || !on(x, y, Z)) bad.push(`end ${a}>${z}`);
      for (const q of boxes) { const end = q.id === a || q.id === z; for (const m of mine) if (hit(m, q, end ? -1.5 : 2)) bad.push(`${a}>${z} through ${q.id}`); }
      for (const m of mine) segs.push({ m, k: `${a}>${z}` });
    }
    for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
      const P = segs[i], Q = segs[j]; if (P.k === Q.k) continue;
      const [a, c, d, e] = P.m, [f, h, k, l] = Q.m;
      if (Math.max(a, d) >= Math.min(f, k) - 1.5 && Math.min(a, d) <= Math.max(f, k) + 1.5 && Math.max(c, e) >= Math.min(h, l) - 1.5 && Math.min(c, e) <= Math.max(h, l) + 1.5) bad.push(`${P.k} x ${Q.k}`);
    }
    return { bad, edges: paths.length };
  };
  const at = async (p, id) => { await p.evaluate((i) => { location.hash = `#?m=concept&cp=${i}`; }, id); await p.waitForSelector(`.cp-detail[data-cp="${id}"] .cp-graph`); };

  let p = await fresh();
  const hash = () => p.evaluate(() => location.hash);
  await p.click('#mode-concept');
  await p.waitForSelector('.cp-list .cp-row');
  check('개념: 목록 12개, AI 작성 표시·옛 검토 문구 없음과 비제휴 고지', (await p.$$('.list-pane .cp-row')).length === 12 && /AI 작성/.test(await p.textContent('.list-pane')) && !(await p.textContent('.list-pane')).includes('사람이 검토하지 않음') && (await p.textContent('.list-pane')).includes('SAP가 보증하거나 후원하지 않습니다'));
  check('개념: 처음 화면에 시작 항목과 백링크 순 목록', (await p.textContent('.cp-home')).includes('처음이라면') && (await p.$$('.cp-home .cp-row')).length === 12);
  await p.fill('.cp-search', '팝업');
  check('개념 검색 “팝업” → Fragment 항목', (await p.$$eval('.list-pane .cp-row', (e) => e.map((x) => x.dataset.id))).includes('fragment'));
  await p.fill('.cp-search', 'zzzz');
  check('개념 검색 결과 없음 안내', (await p.textContent('.list-pane .empty')).includes('맞는 개념이 없습니다'));
  await p.fill('.cp-search', '');
  await p.click('.list-pane .pill:has-text("데이터")');
  check('개념 묶음 “데이터” → 4개', (await p.$$('.list-pane .cp-row')).length === 4);
  await p.click('.list-pane .pill:has-text("전체")');
  await p.click('.list-pane .cp-row[data-id="binding"]');
  await p.waitForSelector('.cp-detail[data-cp="binding"]');
  check('개념 상세: 주소 cp, AI 작성 표시, 읽기용 예제, 실행 버튼 없음', (await hash()).includes('cp=binding') && (await p.textContent('.cp-detail .badges')).includes('AI 작성') && !(await p.textContent('.cp-detail')).includes('사람이 검토하지 않음') && (await p.textContent('.cp-detail')).includes('실행해 확인하지 않음') && (await p.$('.cp-detail iframe')) === null && !(await p.textContent('.cp-detail')).includes('실행해 보기'));
  check('개념 상세: 가는 링크 6, 백링크 1(JSONModel 설명의 문장)', (await p.$$('.cp-out .cp-link')).length === 6 && (await p.$$('.cp-back .cp-link')).length === 1 && (await p.textContent('.cp-back .cp-quote')).includes('컨트롤의 속성과 이어 줍니다'));
  check('개념 상세: 공식 문서 링크는 UI5 1.154 문서 주제 주소', (await p.$$eval('.cp-detail a[href]', (e) => e.every((a) => /^https:\/\/ui5\.sap\.com\/1\.154\.0\/#\/topic\/[0-9a-f]{32}$/.test(a.href)) && e.length > 0)));
  await shot(p, 'concept-binding');
  await p.click('.cp-text .cp-wl[data-id="formatter"]');
  await p.waitForSelector('.cp-detail[data-cp="formatter"]');
  check('본문 링크 → 이동, “뒤로: 바인딩 종류” 표시', (await p.textContent('.cp-trail')).includes('뒤로: 바인딩 종류'));
  await p.$eval('.cp-back .cp-link[data-id="define"]', (e) => e.scrollIntoView({ block: 'center' }));
  const y = await p.$eval('.detail-pane', (e) => e.scrollTop);
  await p.click('.cp-back .cp-link[data-id="define"] em');
  await p.waitForSelector('.cp-detail[data-cp="define"]');
  check('백링크 → 이동, 새 개념은 맨 위에서 시작', (await p.$eval('.detail-pane', (e) => e.scrollTop)) === 0);
  await p.click('.cp-trail');
  await p.waitForSelector('.cp-detail[data-cp="formatter"]');
  await p.waitForTimeout(100);
  const back = await p.$eval('.detail-pane', (e) => e.scrollTop);
  check('“뒤로” → 이전 개념, 보던 위치 복원', y > 0 && Math.abs(back - y) < 4, `${y} → ${back}`);
  await p.goBack(); await p.waitForSelector('.cp-detail[data-cp="binding"]');
  await p.goForward(); await p.waitForSelector('.cp-detail[data-cp="formatter"]');
  check('브라우저 뒤로·앞으로가 개념 사이를 오감', (await hash()).includes('cp=formatter'));
  await p.click('.cp-graph button.cp-node[data-id="binding"]');
  await p.waitForSelector('.cp-detail[data-cp="binding"]');
  check('작은 그림의 이웃 상자 → 이동', (await hash()).includes('cp=binding'));
  await p.click('.cp-api[data-api="sap.m.List"]');
  await p.waitForFunction(() => document.querySelector('.api-name')?.textContent === 'sap.m.List');
  check('함께 보는 API → API 상세, 주소에 개념 유지', /m=concept/.test(await hash()) && /cp=binding/.test(await hash()) && /api=sap\.m\.List/.test(await hash()));
  await p.reload(); await p.waitForSelector('.api-name');
  check('새로고침해도 API 상세와 개념 유지', (await p.textContent('.api-name')) === 'sap.m.List' && (await p.textContent('.detail .btn.back')) === '← 개념으로');
  await p.click('text=← 개념으로');
  await p.waitForSelector('.cp-detail[data-cp="binding"]');
  check('“개념으로” → api 만 지우고 개념 복귀', !/api=/.test(await hash()) && /cp=binding/.test(await hash()));
  await p.click('.cp-tolist');
  await p.waitForSelector('.cp-home');
  check('“개념 목록” → cp 를 지우고 처음 화면', !/cp=/.test(await hash()));
  await p.evaluate(() => { location.hash = '#?m=concept&cp=no-such'; });
  await p.waitForTimeout(150);
  check('없는 개념 id → 목록과 처음 화면', (await p.$$('.cp-home')).length === 1 && (await p.$$('.list-pane .cp-row')).length === 12);
  await p.click('#ptab-abap'); await p.waitForSelector('.gchips');
  await p.click('#ptab-ui5'); await p.waitForSelector('.cp-list');
  check('ABAP 에 다녀오면 개념 익히기로 돌아옴', (await p.getAttribute('#mode-concept', 'aria-selected')) === 'true');
  check('개념 화면 페이지 오류 없음', p.errs.length === 0, p.errs.join(' | '));
  await p.context().close();

  for (const [w, h] of [[1280, 900], [1000, 800], [901, 800], [390, 844], [360, 780]]) {
    p = await fresh({ width: w, height: h });
    const problems = []; let edges = 0, hovers = 0, wide = 0;
    for (const id of ids) {
      await at(p, id); await p.mouse.move(0, 0); await p.waitForTimeout(30);
      const r = await p.evaluate(geometry); edges += r.edges; problems.push(...r.bad.map((x) => `${id}: ${x}`));
      const links = (await p.$$('.cp-out .cp-link')).length + (await p.$$('.cp-back .cp-link')).length;
      if (r.edges !== links || links === 0) problems.push(`${id}: edges ${r.edges} links ${links}`);
      if (await p.evaluate(() => { const d = document.querySelector('.detail-pane'); return document.documentElement.scrollWidth > window.innerWidth + 1 || d.scrollWidth > d.clientWidth + 1; })) wide++;
      for (const n of await p.$$('.cp-graph button.cp-node')) {
        await n.hover(); hovers++;
        const hr = await p.evaluate(geometry); problems.push(...hr.bad.map((x) => `${id} hover: ${x}`));
        if (!(await p.$('.cp-edge.hot'))) problems.push(`${id}: hover 강조 없음`);
      }
    }
    check(`개념 그림 ${w}px: 12항목에서 선-상자 겹침·선끼리 교차·글자 잘림 0건`, problems.length === 0 && edges === 32, `선 ${edges}, 올림 ${hovers}, 문제 ${problems.length} ${problems.slice(0, 3).join(' | ')}`);
    check(`개념 상세 ${w}px: 가로 스크롤 없음`, wide === 0, `${wide}`);
    if (w === 390) {
      await p.click('.cp-tolist');
      await p.waitForSelector('.list-pane .cp-row');
      check('모바일: 고른 찾는 방법 탭(개념 익히기)이 화면 안에 보임', await p.$eval('#mode-concept', (e) => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= window.innerWidth + 1; }));
      check('모바일 개념: 목록에서는 상세가 숨고, 항목을 누르면 목록이 숨음', !(await p.isVisible('.detail-pane')) && await (async () => { await p.click('.list-pane .cp-row[data-id="mvc"]'); await p.waitForSelector('.cp-detail[data-cp="mvc"]'); return !(await p.isVisible('.list-pane')); })());
    }
    await p.context().close();
  }
  // 점검기 자체 확인: 일부러 상자를 지나는 선으로 바꾸면 잡혀야 한다.
  p = await fresh();
  await at(p, 'binding');
  await p.evaluate(() => { const e = document.querySelector('.cp-graph path.cp-edge'); const n = document.querySelector('.cp-graph'); e.setAttribute('d', `M0,24 H${n.clientWidth} V${n.clientHeight - 20}`); });
  check('겹침 점검기: 일부러 잘못 그은 선을 잡음', (await p.evaluate(geometry)).bad.length > 0);
  await p.context().close();
}

// ---- 19b. 교차 검증 배지: 문장별 4종 배지(누르면 근거) + 머리 요약
{
  const CTRL = URL_ + '#?api=sap.ui.core.mvc.Controller';
  const contrast = () => {
    const rgb = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    const lum = (s) => { const [r, g, b] = rgb(s); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    return [...document.querySelectorAll('.chk-sum .badge, .cb')].map((e) => {
      const st = getComputedStyle(e); const a = lum(st.color), b = lum(st.backgroundColor);
      return { c: e.className, r: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
    });
  };
  const p = await fresh();
  await p.goto(CTRL);
  await p.waitForSelector('.detail-head .chk-sum');
  const sum = await p.$$eval('.chk-sum .badge', (e) => e.map((x) => x.textContent));
  check('교차 검증 머리 요약: AI 검증 완료 4 · AI 번역 4 (0개인 확인 필요·AI 초안은 생략)', sum.join('|') === '✓ AI 검증 완료4|AI 번역(공식 원문)4', sum.join('|'));
  const head = await p.textContent('.detail-head');
  check('머리: “AI 초안 · 사람이 검토하지 않음” 배지 대신 요약, Claude·Codex 두 AI, Gemini 없음', !head.includes('사람이 검토하지 않음') && /Claude·Codex 두 AI가 공식 문서와 대조/.test(head) && !head.includes('Gemini') && head.includes('한국어 문장 8개'), head.slice(0, 200));
  check('한 줄 설명 문장 배지: AI 번역(공식 원문), 닫혀 있음', (await p.textContent('.lead .cb')) === 'AI 번역(공식 원문)▾' && (await p.getAttribute('.lead .cb', 'aria-expanded')) === 'false' && !(await p.isVisible('.lead + .ev')));
  await shot(p, '19b-check-closed');
  await p.click('.lead .cb');
  const ev = await p.textContent('.lead + .ev');
  check('배지 누름 → 근거: 공식 영어 원문·뜻 대조(Codex 같음)·Gemini 줄 없음·교체 전 문장(확인 필요였음)', (await p.getAttribute('.lead .cb', 'aria-expanded')) === 'true' && ev.includes('A generic controller implementation') && /Codex\s*원문과 뜻이 같음/.test(ev) && !ev.includes('Gemini') && ev.includes('아직 교차 검증 전'), ev.slice(0, 200));
  const links = await p.$$eval('.ev a', (a) => a.map((x) => ({ h: x.href, t: x.textContent, tg: x.target, rel: x.rel })));
  check('근거 링크: 공식 URL 하나뿐(글자 링크, 새 탭·noopener, ↗ 없음)', links.length === 1 && /^https:\/\/ui5\.sap\.com\/1\.154\.0\/#\/api\/sap\.ui\.core\.mvc\.Controller$/.test(links[0].h) && links[0].t.startsWith('ui5.sap.com API 참조') && !links[0].t.includes('↗') && links[0].tg === '_blank' && /noopener/.test(links[0].rel), JSON.stringify(links));
  await shot(p, '19b-check-open-light');
  await p.click('.detail .tabs [role=tab]:has-text("메서드")');
  await p.waitForSelector('.member-head');
  const tags = await p.$$eval('.member-head', (e) => e.map((x) => `${x.querySelector('.m-name')?.textContent}:${x.querySelector('.m-sum [class*="s-"]')?.textContent ?? '-'}`));
  check('메서드 목록: 한국어 문장마다 상태 표시(누를 수 없는 표, 줄 버튼 안에 버튼 없음)', tags.includes('onInit:AI 번역(공식 원문)') && tags.includes('byId:✓ AI 검증 완료') && tags.includes('onAfterRendering:AI 번역(공식 원문)') && (await p.$$('.member-head button')).length === 0, tags.join(' '));
  await p.click('.member-head:has(.m-name:text-is("onInit"))');
  await p.click('.member-body .cb.s-tr');
  const tr = await p.textContent('.member-body .ev');
  check('AI 번역 배지 근거: 공식 영어 원문·뜻 대조(Codex 같음)·Gemini 줄 없음·교체 전 문장', tr.includes('This method is called upon initialization of the View') && /Codex\s*원문과 뜻이 같음/.test(tr) && !tr.includes('Gemini') && tr.includes('아직 교차 검증 전') && tr.includes('컨트롤러가 만들어질 때'), tr.slice(0, 200));
  const all = await p.textContent('body');
  check('화면 문구: “3모델”·“사람이 검토함” 없음', !/3\s*모델|3개 모델|사람이 검토함/.test(all));
  const lc = await p.evaluate(contrast);
  check('라이트: 배지 글자 대비 4.5:1 이상', lc.length > 0 && lc.every((x) => x.r >= 4.5), lc.map((x) => `${x.c.split(' ').pop()}=${x.r.toFixed(2)}`).join(' '));
  await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  const dc = await p.evaluate(contrast);
  check('다크: 배지 글자 대비 4.5:1 이상', dc.length > 0 && dc.every((x) => x.r >= 4.5), dc.map((x) => `${x.c.split(' ').pop()}=${x.r.toFixed(2)}`).join(' '));
  await shot(p, '19b-check-tr-dark');
  await p.goto(URL_ + '#?api=sap.ui.core.mvc.Controller&mem=method:onExit&tab=mdesc');
  await p.waitForSelector('.member-page .cb');
  check('멤버 상세 페이지: 한국어 문장에 AI 번역 배지, 옛 “AI 초안 · 사람이 검토하지 않음” 문구 없음', (await p.textContent('.member-page .cb')).startsWith('AI 번역(공식 원문)') && !(await p.textContent('.member-page')).includes('사람이 검토하지 않음'));
  await p.goto(URL_ + '#?api=sap.m.Table&tab=usage');
  await p.waitForSelector('.tab-body .cb');
  check('쓰기 전 확인: 교차 검증 결과가 없는 문장은 AI 초안 배지', (await p.$$eval('.tab-body .cb', (e) => e.every((x) => x.textContent.startsWith('AI 초안')) && e.length > 0)));
  for (const t of ['light', 'dark']) {
    await p.evaluate((x) => { document.documentElement.dataset.theme = x; }, t);
    const c = (await p.evaluate(contrast)).filter((x) => /s-draft/.test(x.c));
    check(`AI 초안 배지 대비(${t}) 4.5:1 이상`, c.length > 0 && c.every((x) => x.r >= 4.5), c.length ? c[0].r.toFixed(2) : '없음');
  }
  await p.context().close();

  const m = await fresh({ width: 390, height: 844 });
  await m.goto(CTRL);
  await m.waitForSelector('.chk-sum');
  await m.click('.lead .cb');
  const wide = await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  check('390px: 요약·근거 펼침에서 가로 넘침 없음', !wide);
  await shot(m, '19b-check-390');
  await m.context().close();
}

// ---- 19c. 화면 3문제: 목록 한국어(AI 번역), 새 배지 문구, 예제 탭 안내
{
  const p = await fresh();
  await p.goto(URL_ + '#?m=browse&lib=sap.f');
  await p.waitForSelector('.class-list .class-row');
  const row = '.class-row:has(.cname:text-is("CardBadgeCustomData"))';
  await p.waitForSelector(row);
  const rowText = await p.textContent(row);
  check('목록: 직접 쓴 한국어가 없고 번역이 있는 항목은 영어 원문 대신 한국어 번역 + AI 번역 배지', rowText.includes('AI 번역') && !rowText.includes('Holds a single key/value') && /[가-힣]/.test(await p.textContent(`${row} .csum`)), rowText.slice(0, 160));
  await shot(p, '19c-list-ko');
  const draft = await p.$$eval('.class-list .badge.b-draft', (e) => e.map((x) => ({ t: x.textContent, title: x.title })).filter((x) => x.t.startsWith('한국어')));
  check('목록: AI 작성 배지는 “한국어 · AI 작성”, 마우스 안내 문장 포함, 옛 문구 없음', draft.length > 0 && draft.every((x) => x.t === '한국어 · AI 작성' && x.title === '문장별 교차 검증 결과와 사람 검토 여부는 상세 화면에서 확인할 수 있습니다.') && !(await p.textContent('.class-list')).includes('사람이 검토하지 않음'), JSON.stringify(draft[0]));
  await p.goto(URL_ + '#?api=sap.f.cards.CardBadgeCustomData&tab=examples');
  await p.waitForSelector('.no-examples');
  const tab = await p.textContent('role=tab[name=/^예제/]');
  check('예제 없는 API: 탭 이름에 없음 표시, 탭 안에 공식 예제 링크 안내', tab.replace(/\s/g, '') === '예제없음' && (await p.textContent('.no-examples .big a')) === '공식 예제 보기(영어)' && /\/#\/entity\/sap\.f\.cards\.CardBadgeCustomData$/.test(await p.getAttribute('.no-examples .big a', 'href')) && (await p.getAttribute('.no-examples .big a', 'target')) === '_blank', tab);
  check('상세 머리 링크 이름: 공식 예제 보기(영어), 화살표 없음', (await p.$$eval('.head-actions .ext-group a', (a) => a.map((x) => x.textContent).join('|'))) === '문서(영어)|공식 예제 보기(영어)' && !(await p.textContent('.head-actions')).includes('↗'));
  await shot(p, '19c-examples-empty');
  await p.goto(URL_ + '#?api=sap.m.Table&tab=examples');
  await p.waitForSelector('.example');
  check('예제 있는 API(sap.m.Table): 탭 이름에 있음 표시, 안내 상자는 없음', (await p.textContent('role=tab[name=/^예제/]')).replace(/\s/g, '') === '예제있음' && (await p.$('.no-examples')) === null);
  await shot(p, '19c-examples-present');
  await p.context().close();
}

// ---- 21. 사용 설명서 패널
{
  const p = await fresh();
  const open = () => p.$('.help').then((e) => !!e);
  const focusId = () => p.evaluate(() => document.activeElement?.id || document.activeElement?.className);
  await p.click('.help-btn');
  await p.waitForSelector('.help');
  const text = await p.$eval('.help', (e) => e.textContent);
  check('설명서: 버튼으로 열리고 세 묶음이 있으며 초점이 닫기로 감', ['화면 구성', '기능 사용법', '표시의 뜻'].every((t) => text.includes(t)) && (await p.getAttribute('.help-btn', 'aria-expanded')) === 'true' && (await focusId()) === 'help-close', await focusId());
  check('설명서: 화살표 기호·발표 순서·사람 검토 문구 없음', !/[\u2190-\u21ff\u25b6\u25b8\u25c0\u203a]|사람이 검토|사람 검토|따라 해|발표|다음/.test(text));
  await p.keyboard.press('Escape');
  check('설명서: Esc 로 닫히고 초점이 사용법 버튼으로', !(await open()) && (await focusId()) === 'help-btn', await focusId());
  await p.click('.help-btn');
  await type(p, 'Table');
  await p.focus('#q');
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => document.querySelector('#q').value === '');
  check('설명서: 검색어가 있는 검색창의 Esc 는 검색어만 지우고 설명서는 유지', await open());
  await p.keyboard.press('Escape');
  check('설명서: 빈 검색창에서 Esc 는 설명서를 닫음', !(await open()));

  await p.click('.help-btn');
  await p.focus('#q');
  await p.keyboard.press('Escape');
  check('설명서: 검색창에서 Esc 로 닫아도 초점은 검색창에 남음', !(await open()) && (await focusId()) === 'q', await focusId());

  await p.click('.help-btn');
  await p.$eval('.help', (h) => h.querySelectorAll('details').forEach((d) => { d.open = true; }));
  await p.focus('.help a[href="#?m=feature"]');
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelector('.app').dataset.mode === 'feature');
  await p.waitForTimeout(300);
  const kept = await p.evaluate(() => document.activeElement?.getAttribute('href') ?? document.activeElement?.id);
  check('설명서: 키보드로 바로가기를 눌러도 초점이 그 바로가기에 남음', kept === '#?m=feature', kept);

  const links = await p.$$eval('.help a', (a) => a.map((x) => x.getAttribute('href')));
  const bad = [];
  for (const href of links) {
    await p.$eval('.help', (h) => h.querySelectorAll('details').forEach((d) => { d.open = true; }));
    await p.click(`.help a[href="${href}"]`);
    const want = new URLSearchParams(href.slice(2));
    const ok = await p.waitForFunction(([m, az, api, tab]) => {
      const app = document.querySelector('.app');
      const zone = !az || document.querySelector(`#az-${az}`)?.getAttribute('aria-selected') === 'true';
      const detail = !api || document.querySelector('.api-name')?.textContent === api;
      const tabOk = !tab || !!document.querySelector('.tabs [aria-selected="true"]')?.textContent.startsWith(tab === 'versions' ? '버전' : '예제');
      return app?.dataset.mode === m && zone && detail && tabOk;
    }, [want.get('m') ?? 'name', want.get('az'), want.get('api'), want.get('tab')], { timeout: 8000 }).then(() => true, () => false);
    if (!ok || !(await open())) bad.push(href);
  }
  check(`설명서: 바로가기 ${links.length}개가 모두 해당 화면을 열고 패널은 유지`, links.length === 11 && bad.length === 0, bad.join(' '));

  await p.click('.help a[href*="q=Table"]');
  await p.waitForSelector('#ver');
  await p.selectOption('#ver', '1.136');
  await p.waitForFunction(() => document.querySelector('.scope-chip')?.textContent.includes('1.136'));
  check('설명서: UI5 버전을 바꿔도 열린 채로 남음', await open());
  await p.click('.help a[href*="q=Table"]');
  await p.waitForFunction(() => location.hash.includes('q=Table'));
  check('설명서: 바로가기는 고른 버전을 유지', (await p.evaluate(() => location.hash)).startsWith('#?v=1.136&') && (await p.inputValue('#ver')) === '1.136', await p.evaluate(() => location.hash));
  await shot(p, '21-help-wide');
  await p.context().close();
}
for (const [width, scheme] of [[390, 'light'], [390, 'dark'], [320, 'light'], [1000, 'dark'], [1400, 'light'], [1400, 'dark']]) {
  const p = await fresh({ width, height: 760 });
  await p.emulateMedia({ colorScheme: scheme });
  await p.click('.help-btn');
  await p.waitForSelector('.help');
  await p.$eval('.help', (h) => h.querySelectorAll('details').forEach((d) => { d.open = true; }));
  const m = await p.evaluate(() => {
    const h = document.querySelector('.help'), b = h.querySelector('.help-body'), r = h.getBoundingClientRect(), c = h.querySelector('#help-close').getBoundingClientRect();
    return { left: r.left, right: r.right, w: r.width, over: b.scrollWidth - b.clientWidth, page: document.documentElement.scrollWidth - innerWidth, close: c.right <= innerWidth && c.top >= 0, theme: document.documentElement.dataset.theme, bg: getComputedStyle(h).backgroundColor };
  });
  const full = width <= 900 ? m.left === 0 && m.w === width : m.w === 460;
  check(`설명서 ${width}px ${scheme}: 화면 안에 있고 가로 넘침 없음`, full && m.right <= width && m.over <= 0 && m.page <= 0 && m.close && m.theme === scheme && m.bg === (scheme === 'dark' ? 'rgb(26, 32, 43)' : 'rgb(255, 255, 255)'), JSON.stringify(m));
  await shot(p, `21-help-${width}-${scheme}`);
  if (width === 390 && scheme === 'light') {
    await p.click('.help a[href*="q=Table"]');
    await p.waitForFunction(() => !document.querySelector('.help'));
    await p.waitForFunction(() => document.querySelector('#q')?.value === 'Table', null, { timeout: 5000 }).catch(() => {}); // 닫힌 직후 입력창 반영이 한 박자 늦을 수 있다
    check('설명서 휴대폰 폭: 바로가기를 누르면 패널이 닫히고 화면이 열림', (await p.inputValue('#q')) === 'Table');
  }
  await p.context().close();
}

// ---- 20. 보안: CSP 가 적용된 빌드(preview)에서 위반이 없어야 한다
{
  const p = await fresh();
  const hasCsp = !!(await p.$('meta[http-equiv="Content-Security-Policy"]'));
  console.log(hasCsp ? '(이 서버는 CSP meta 가 적용된 빌드입니다)' : '(이 서버는 개발 모드라 CSP meta 가 없습니다 — 빌드 결과에서 다시 확인하세요)');
  if (hasCsp) {
    const csp = await p.$eval('meta[http-equiv="Content-Security-Policy"]', (e) => e.content);
    check('CSP meta: 인라인 스크립트·eval·외부 출처 없음', !/unsafe-inline|unsafe-eval|https?:/.test(csp) && /default-src 'none'/.test(csp), csp);
  }
  check(`전 과정에서 CSP 위반 0건${hasCsp ? '' : ' (개발 모드: 참고용)'}`, cspViolations.length === 0, cspViolations.slice(0, 3).join(' | '));
  await p.context().close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} 통과`);
process.exit(failed.length ? 1 : 0);
