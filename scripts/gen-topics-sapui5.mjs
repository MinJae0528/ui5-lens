// 문서 목차(제목·loio 키·계층)를 SAP-docs/sapui5 (CC-BY-4.0) 의 docs/index.md 에서 한 번만 뽑아 저장소에 둔다.
// 쓰는 법: node scripts/gen-topics-sapui5.mjs <SAP-docs/sapui5 를 받은 폴더> <마이너 버전, 예: 1.154>
// 읽는 것: docs/index.md 와, 각 문서 파일의 첫 줄 `<!-- loio<32자리> -->` 뿐이다. 문서 본문은 읽지도 복사하지도 않는다.
// 앱을 빌드하거나 배포할 때는 외부 요청이 없다(결과 파일만 쓴다). 출처 표기는 NOTICE 와 문서 목차 화면 하단에 있다.
import { readFileSync, writeFileSync, openSync, readSync, closeSync, existsSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, dirname } from 'node:path';

const [root, minor] = process.argv.slice(2);
if (!root || !/^\d+\.\d+$/.test(minor ?? '')) { console.error('사용법: node scripts/gen-topics-sapui5.mjs <폴더> <마이너, 예 1.154>'); process.exit(1); }
const docs = join(root, 'docs');

function firstLine(file) {
  const fd = openSync(file, 'r'), buf = Buffer.alloc(120);
  const n = readSync(fd, buf, 0, 120, 0); closeSync(fd);
  return buf.subarray(0, n).toString('utf8').split(/\r?\n/)[0];
}
const unesc = (s) => s.replace(/\\([\\`*_{}\[\]()#+\-.!<>|~])/g, '$1').replace(/\s+/g, ' ').trim();

const lines = readFileSync(join(docs, 'index.md'), 'utf8').split(/\r?\n/);
const rootNodes = [], stack = []; // stack: [깊이, 노드]
let skipped = 0, total = 0;
for (const ln of lines) {
  const m = /^(\s*)-\s+\[(.+)\]\(([^)\s]+\.md)\)\s*$/.exec(ln);
  if (!m) continue;
  const depth = Math.floor(m[1].replace(/\t/g, '    ').length / 4);
  const file = join(docs, decodeURIComponent(m[3]));
  let key = null;
  if (existsSync(file)) { const k = /^<!--\s*loio([0-9a-f]{32})\s*-->/.exec(firstLine(file)); if (k) key = k[1]; }
  while (stack.length && stack[stack.length - 1][0] >= depth) stack.pop();
  const parent = stack.length ? stack[stack.length - 1][1] : null;
  // 키가 없는 항목은 건너뛰되 하위 항목이 올라붙지 않도록 자리만 잡는다.
  const node = { key, text: unesc(m[2]), links: [] };
  if (!key) { skipped++; stack.push([depth, { key: null, text: '', links: parent ? parent.links : rootNodes, skip: true }]); continue; }
  (parent ? parent.links : rootNodes).push(node); total++;
  stack.push([depth, node]);
}
const prune = (a) => a.map((n) => (n.links.length ? n : { key: n.key, text: n.text })).map((n) => (n.links ? { ...n, links: prune(n.links) } : n));
let out = prune(rootNodes);
if (out.length === 1 && out[0].links) out = out[0].links; // 맨 위 한 칸(문서 전체 제목)은 빼고 그 아래 장부터 둔다
const dir = join('data', 'openui5', minor);
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'topics.index.json.gz'), gzipSync(JSON.stringify(out), { level: 9 }));
console.log(`항목 ${total}개 저장(키 없는 ${skipped}개 제외) → ${join(dir, 'topics.index.json.gz')}`);
