// OpenUI5(Apache-2.0)의 npm 패키지(@openui5/*)에서 라이브러리별 api.json 을 만들어 data/openui5/<마이너>/ 에 gzip 으로 저장한다.
// npm 패키지에는 api.json 이 없고 소스(JSDoc 주석)만 있어서, UI5 CLI 의 `ui5 build jsdoc` 으로 생성한다. ui5.sap.com 에는 요청하지 않는다.
//   node scripts/gen-openui5-api.mjs 1.154 1.148     # 마이너를 지정 (없으면 data/versions.json 의 openui5 표시 버전 전체)
//   GEN_CONCURRENCY=3 (동시에 만들 버전 수, 기본 2)   GEN_WORK=<작업 폴더>(기본: 임시 폴더, 저장소 밖)
// 한 버전에 라이브러리 21개를 만드는 데 몇 분 걸린다(1.154 에서 약 8분, 개발 PC 기준). 배포(Vercel) 때는 실행하지 않는다.
import { mkdir, writeFile, readFile, rm, access } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { assertSafeVersions } from './version-guard.mjs';
import { DATA_DIR } from './paths.mjs';

export const UI5_CLI_VERSION = '4.1.0';
// 1.154 에서 OpenUI5 저장소 src/ 에 있고 npm 에도 올라온 API 라이브러리(테마 라이브러리와 웹 컴포넌트 래퍼 제외)
export const OPENUI5_LIBS = ['sap.f', 'sap.html', 'sap.m', 'sap.tnt', 'sap.ui.codeeditor', 'sap.ui.commons', 'sap.ui.core', 'sap.ui.documentation', 'sap.ui.dt', 'sap.ui.fl', 'sap.ui.integration', 'sap.ui.layout', 'sap.ui.mdc', 'sap.ui.rta', 'sap.ui.suite', 'sap.ui.support', 'sap.ui.table', 'sap.ui.testrecorder', 'sap.ui.unified', 'sap.ui.ux3', 'sap.uxap'];

const WORK = process.env.GEN_WORK ?? join(tmpdir(), 'ui5-lens-gen');
const CONC = Number(process.env.GEN_CONCURRENCY ?? 2);
const isWin = process.platform === 'win32';
const exists = (p) => access(p).then(() => true, () => false);

function run(cmd, args, cwd) {
  return new Promise((res) => {
    const p = spawn(cmd, args, { cwd, shell: isWin, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
    p.on('close', (code) => res({ code, out }));
  });
}
const cmpVer = (a, b) => a.localeCompare(b, undefined, { numeric: true });

async function npmJson(args) {
  const r = await run('npm', args, WORK);
  if (r.code !== 0) throw new Error(`npm ${args.join(' ')}: ${r.out.slice(0, 300)}`);
  return JSON.parse(r.out);
}

async function genMinor(minor, coreVersions) {
  const ver = coreVersions.filter((v) => v.startsWith(minor + '.') && /^\d+\.\d+\.\d+$/.test(v)).sort(cmpVer).at(-1);
  if (!ver) return { minor, ok: false, why: 'npm 에 이 마이너가 없음' };
  const dir = join(WORK, minor);
  await rm(dir, { recursive: true, force: true });
  await mkdir(join(dir, 'webapp'), { recursive: true });
  // 이 버전에 npm 패키지가 있는 라이브러리만 의존성에 넣는다
  const libs = [];
  for (const l of OPENUI5_LIBS) {
    const r = await run('npm', ['view', `@openui5/${l}@${ver}`, 'version'], WORK);
    if (r.code === 0 && r.out.trim() === ver) libs.push(l);
  }
  const deps = Object.fromEntries(libs.map((l) => [`@openui5/${l}`, ver]));
  await writeFile(join(dir, 'package.json'), JSON.stringify({ name: 'gen', version: '1.0.0', private: true, dependencies: deps, devDependencies: { '@ui5/cli': UI5_CLI_VERSION } }, null, 1));
  await writeFile(join(dir, 'ui5.yaml'), 'specVersion: "3.0"\ntype: application\nmetadata:\n  name: gen\n');
  await writeFile(join(dir, 'webapp', 'manifest.json'), JSON.stringify({ _version: '1.1.0', 'sap.app': { id: 'gen' } }));
  let r = await run('npm', ['install', '--no-audit', '--no-fund'], dir);
  if (r.code !== 0) r = await run('npm', ['install', '--no-audit', '--no-fund'], dir); // 동시에 여러 버전을 설치하면 가끔 실패해서 한 번 더 시도한다
  if (r.code !== 0) return { minor, ok: false, why: 'npm install 실패: ' + r.out.slice(-300) };
  r = await run('npx', ['ui5', 'build', 'jsdoc', '--all'], dir);
  if (r.code !== 0) return { minor, ok: false, why: 'ui5 build jsdoc 실패: ' + (r.out.match(/Error Message:\s*([^\n]+)/)?.[1] ?? r.out.slice(-300)) };
  const out = join(DATA_DIR, minor);
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
  const manifest = { minor, version: ver, source: 'openui5-npm', generator: `@ui5/cli ${UI5_CLI_VERSION} (ui5 build jsdoc)`, generatedAt: new Date().toISOString(), libraries: {}, noApiJson: [] };
  for (const l of OPENUI5_LIBS) {
    const f = join(dir, 'dist', 'test-resources', ...l.split('.'), 'designtime', 'api.json');
    if (!(await exists(f))) { manifest.noApiJson.push(l); continue; }
    const text = await readFile(f, 'utf8');
    const j = JSON.parse(text);
    await writeFile(join(out, `${l}.api.json.gz`), gzipSync(text, { level: 9 }));
    manifest.libraries[l] = { apiJsonVersion: j.version, symbols: j.symbols?.length ?? 0, sha256: createHash('sha256').update(text).digest('hex'), bytes: text.length };
  }
  await writeFile(join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
  await rm(dir, { recursive: true, force: true });
  return { minor, ok: true, version: ver, libs: Object.keys(manifest.libraries).length, symbols: Object.values(manifest.libraries).reduce((a, b) => a + b.symbols, 0) };
}

await mkdir(WORK, { recursive: true });
const vfile = JSON.parse(await readFile('data/versions.json', 'utf8'));
assertSafeVersions(vfile.versions);
const wanted = process.argv.slice(2);
const targets = (wanted.length ? wanted : vfile.versions.filter((v) => v.openui5).map((v) => v.minor));
if (!targets.length) { console.error('만들 버전이 없습니다. 마이너를 인자로 주세요.'); process.exit(1); }
const coreVersions = await npmJson(['view', '@openui5/sap.ui.core', 'versions', '--json']);
const results = [];
let i = 0;
await Promise.all(Array.from({ length: CONC }, async () => {
  while (i < targets.length) {
    const m = targets[i++];
    const t0 = Date.now();
    let r;
    try { r = await genMinor(m, coreVersions); } catch (e) { r = { minor: m, ok: false, why: e.message.slice(0, 300) }; }
    results.push(r);
    console.log(`${r.ok ? 'OK  ' : 'FAIL'} ${m} ${r.ok ? `${r.version} 라이브러리 ${r.libs}개 심볼 ${r.symbols}개` : r.why} [${((Date.now() - t0) / 60000).toFixed(1)}분]`);
  }
}));
const bad = results.filter((r) => !r.ok);
console.log(`\n완료: 성공 ${results.length - bad.length}개, 실패 ${bad.length}개 ${bad.map((b) => b.minor).join(' ')}`);
process.exit(bad.length ? 2 : 0);
