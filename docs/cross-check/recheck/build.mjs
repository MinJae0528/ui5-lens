// 재확인용 근거 묶음과 모델 호출 묶음을 만든다. 사용: node docs/cross-check/recheck/build.mjs
import { fileURLToPath } from 'node:url';
// 1단계 대비 넓힌 것: (UI5) 클래스 설명 전체 + 모든 멤버 설명 + 부모 클래스 설명 + enum 값 + 이름이 맞는 개념 문서,
// (ABAP·개념) 가리키던 공식 페이지 본문 + 그 안에서 걸린 관련 페이지(1단계).
import { writeFileSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { RUN, UI5_CACHE, VER, readJson, sha, plain, readPage, evidence1 } from './common.mjs';

const targets = readJson(join(RUN, 'targets.json'));
const ev1 = evidence1();
const topicMap = readJson(join(RUN, 'topic-map.json'));
const sym = new Map(); const libOf = new Map();
for (const f of readdirSync(UI5_CACHE).filter((x) => x.endsWith('.api.json.gz'))) {
  const lib = f.replace('.api.json.gz', '');
  for (const s of JSON.parse(gunzipSync(readFileSync(join(UI5_CACHE, f)))).symbols || []) { sym.set(s.name, s); libOf.set(s.name, lib); }
}
const apiUrl = (n) => `https://ui5.sap.com/${VER}/#/api/${n}`;
const srcUrl = (n) => `https://ui5.sap.com/${VER}/test-resources/${libOf.get(n).replaceAll('.', '/')}/designtime/api.json`;
const evidence = {};
const cap = (s, n) => (s.length > n ? s.slice(0, n) + ' …' : s);
const enumText = (type) => { const e = sym.get(String(type || '').replace(/\[\]$/, '')); return e && e.kind === 'enum' ? ` [Enum ${e.name} values: ${(e.properties || []).map((p) => p.name + (p.description ? ' (' + plain(p.description) + ')' : '')).join('; ')}]` : ''; };
const params = (m) => { const a = Array.isArray(m.parameters) ? m.parameters : m.parameters ? Object.entries(m.parameters).map(([name, v]) => ({ name, ...v })) : []; return a.length ? ' Parameters: ' + a.map((p) => `${p.name}${p.type ? ' (' + p.type + ')' : ''}: ${plain(p.description)}`).join('; ') : ''; };

function classFull(cls) {
  const id = 'rfull:' + cls; if (evidence[id]) return id;
  const s = sym.get(cls); if (!s) return null;
  const parts = [`${s.kind} ${s.name}${s.extends ? ' extends ' + s.extends : ''}. ${plain(s.description)}`];
  if (s.deprecated) parts.push(`Deprecated${s.deprecated.since ? ' since ' + s.deprecated.since : ''}: ${plain(s.deprecated.text)}`);
  const md = s['ui5-metadata'] || {};
  const mem = (kind, m) => { let t = `- ${kind} ${m.name}${m.type ? ' (' + m.type + ')' : ''}: ${plain(m.description)}`; if (m.defaultValue !== undefined && m.defaultValue !== '') t += ` Default: ${JSON.stringify(m.defaultValue)}.`; if (m.deprecated) t += ` Deprecated${m.deprecated.since ? ' since ' + m.deprecated.since : ''}: ${plain(m.deprecated.text)}`; return cap(t + params(m) + enumText(m.type), 900); };
  const lines = [];
  for (const g of ['properties', 'aggregations', 'associations', 'events']) for (const m of md[g] || []) lines.push(mem(g.replace(/ies$/, 'y').replace(/s$/, ''), m));
  for (const m of s.methods || []) lines.push(mem('method', m));
  parts.push('Members of this class:\n' + lines.join('\n'));
  let p = s.extends ? sym.get(s.extends) : null; let n = 0;
  while (p && n++ < 6) { parts.push(`Parent class ${p.name}: ${cap(plain(p.description), 1200)}`); p = p.extends ? sym.get(p.extends) : null; }
  evidence[id] = { url: apiUrl(cls), source: srcUrl(cls), text: cap(parts.join('\n'), 45000) };
  return id;
}
const pageId = (u, limit) => {
  const id = 'rpage:' + sha(u, 10); if (evidence[id]) return id;
  const p = readPage(u); if (!p || p.text.length < 150) return null;
  evidence[id] = { url: u, source: p.finalUrl || u, text: cap(p.text.replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n'), limit) };
  return id;
};
/** 페이지 하나 + 그 본문에서 걸린 관련 페이지(받아 둔 것만, 최대 8개, 합계 한도 안에서) */
function pageWithRelated(u, ownLimit = 12000, relLimit = 5000, total = 45000) {
  const ids = []; let used = 0;
  const own = pageId(u, ownLimit); if (own) { ids.push(own); used += evidence[own].text.length; }
  const p = readPage(u);
  for (const l of (p?.links ?? []).slice(0, 80)) {
    if (ids.length >= 9 || used >= total) break;
    if (l === u) continue;
    const rid = pageId(l, relLimit); if (rid && !ids.includes(rid)) { ids.push(rid); used += evidence[rid].text.length; }
  }
  return ids;
}
const extraSeeds = readJson(fileURLToPath(new URL('./extra-seeds.json', import.meta.url)));
const urlsOf = (t) => [...t.oldEv.filter((e) => e.startsWith('page:')).map((e) => ev1[e]?.url).filter(Boolean), ...(extraSeeds[t.cat]?.[t.group] ?? [])];

const items = [];
for (const t of targets) {
  let ev = [];
  if (t.cat === 'ko' || t.cat === 'recipes') {
    const cls = t.cat === 'ko' ? t.group : String(t.context).split('#')[0];
    ev.push(classFull(cls));
    for (const tp of topicMap[cls] ?? []) ev.push(pageId(`https://ui5.sap.com/${VER}/docs/topics/${tp.key}.html`, 9000));
  } else {
    for (const u of [...new Set(urlsOf(t))]) ev.push(...pageWithRelated(u));
    if (t.cat === 'concepts') for (const e of t.oldEv.filter((x) => x.startsWith('api:'))) ev.push(classFull(e.slice(4).split('#')[0]));
  }
  ev = [...new Set(ev.filter(Boolean))];
  items.push({ ...t, ev });
}
// 묶음: 같은 그룹끼리, 근거 글자 수 한도 안에서
const MAXI = 40, MAXC = 90000;
const batches = []; let cur = null;
const withEv = items.filter((i) => i.ev.length);
const noEv = items.filter((i) => !i.ev.length);
for (const it of withEv) {
  const newEv = it.ev.filter((e) => !cur?.ev.has(e));
  const addC = newEv.reduce((a, e) => a + evidence[e].text.length, 0) + it.text.length + 200;
  const key = it.cat + '|' + it.group;
  if (!cur || cur.cat !== it.cat || cur.items.length >= MAXI || cur.chars + addC > MAXC || (cur.key !== key && cur.chars + addC > MAXC * 0.7)) {
    cur = { id: `${it.cat}-${String(batches.filter((b) => b.cat === it.cat).length + 1).padStart(3, '0')}`, cat: it.cat, key, items: [], ev: new Set(), chars: 0 }; batches.push(cur);
  }
  cur.key = key; cur.items.push(it.id); newEv.forEach((e) => cur.ev.add(e)); cur.chars += addC;
}
writeFileSync(join(RUN, 'items.json'), JSON.stringify(items));
writeFileSync(join(RUN, 'evidence.json'), JSON.stringify(evidence));
writeFileSync(join(RUN, 'batches.json'), JSON.stringify(batches.map((b) => ({ ...b, ev: [...b.ev] }))));
const by = {}; for (const b of batches) by[b.cat] = (by[b.cat] ?? 0) + 1;
console.log(JSON.stringify({ items: items.length, withEvidence: withEv.length, noEvidencePages: noEv.length, batches: batches.length, byCat: by, maxChars: Math.max(...batches.map((b) => b.chars)) }));
if (noEv.length) { const c = {}; for (const i of noEv) c[i.cat + ' ' + i.group] = (c[i.cat + ' ' + i.group] ?? 0) + 1; console.log('근거 페이지를 못 받은 그룹:', c); }
