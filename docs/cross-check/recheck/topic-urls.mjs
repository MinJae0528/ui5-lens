// UI5 개념 문서(topic) 중 컨트롤 이름과 제목이 맞는 것을 찾아 topic-urls.json 에 적는다 (ko·recipes 대상 클래스마다 최대 4개).
// 제목 비교만 하며 본문은 fetch.mjs 가 받는다. 사용: node docs/cross-check/recheck/topic-urls.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { RUN, UI5_CACHE, VER, readJson } from './common.mjs';
const tree = JSON.parse(gunzipSync(readFileSync(join(UI5_CACHE, 'topics.index.json.gz'))));
const flat = []; (function walk(ns, path) { for (const n of ns ?? []) { flat.push({ key: n.key, text: n.text, path }); walk(n.links, [...path, n.text]); } })(tree, []);
const SKIP = /what'?s new|change ?log|release|previous versions|deprecat|migration|obsolete/i;
const targets = readJson(join(RUN, 'targets.json'));
const classes = new Set();
for (const t of targets) { if (t.cat === 'ko') classes.add(t.group); if (t.cat === 'recipes') classes.add(String(t.context).split('#')[0]); }
const words = (cls) => cls.split('.').pop().replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
const urls = new Set(); const map = {};
for (const cls of classes) {
  const w = words(cls); if (w.length < 3) continue;
  const hit = flat.filter((n) => !SKIP.test(n.text) && !SKIP.test(n.path.join(' ')) && (n.text.toLowerCase() === w || n.text.toLowerCase().replace(/s$/, '') === w || n.text.toLowerCase().startsWith(w + ' ') || n.text.toLowerCase().endsWith(' ' + w) || n.text.toLowerCase().includes(w + ' control')))
    .sort((a, b) => a.text.length - b.text.length).slice(0, 4);
  if (hit.length) { map[cls] = hit.map((h) => ({ key: h.key, text: h.text, path: h.path.join(' > ') })); hit.forEach((h) => urls.add(`https://ui5.sap.com/${VER}/docs/topics/${h.key}.html`)); }
}
writeFileSync(join(RUN, 'topic-urls.json'), JSON.stringify([...urls]));
writeFileSync(join(RUN, 'topic-map.json'), JSON.stringify(map, null, 1));
console.log('classes', classes.size, 'with topics', Object.keys(map).length, 'urls', urls.size);
