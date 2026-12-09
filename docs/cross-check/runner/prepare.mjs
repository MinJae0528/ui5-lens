// 검증 단위(items)와 공식 근거(evidence)를 만들고 모델 호출 묶음(batches)으로 나눈다.
// 근거는 공식 출처만: ui5.sap.com api.json(로컬 캐시, 원 URL 기록), ui5.sap.com 문서 토픽, help.sap.com 페이지(렌더링 본문).
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
const REPO = 'C:/Users/yangm/orca/workspaces/ui5-lens/auk/';
const RUN = new URL('.', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
const { mtUnit, mtKey } = await import('file:///' + REPO + 'scripts/mt-unit.mjs');
const J = (p) => JSON.parse(readFileSync(REPO + p, 'utf8'));
const sha = (s, n = 12) => createHash('sha1').update(s).digest('hex').slice(0, n);
const VER = '1.154.0';
const CACHE = (process.env.LOCALAPPDATA + '/ui5-lens-cache/1.154/').replace(/\\/g, '/');

export const plain = (h) => String(h ?? '').replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
  .replace(/\{@link\s+([^\s}]+)(?:\s+([^}]*))?\}/g, (m, a, b) => b || a).replace(/\s+/g, ' ').trim();

// ---------- api.json 심볼 ----------
const sym = new Map(); const libOf = new Map();
for (const f of readdirSync(CACHE).filter((f) => f.endsWith('.api.json.gz'))) {
  const lib = f.replace('.api.json.gz', '');
  const a = JSON.parse(gunzipSync(readFileSync(CACHE + f)));
  for (const s of a.symbols || []) { sym.set(s.name, s); libOf.set(s.name, lib); }
}
const apiUrl = (n) => `https://ui5.sap.com/${VER}/#/api/${n}`;
const srcUrl = (n) => `https://ui5.sap.com/${VER}/test-resources/${libOf.get(n).replaceAll('.', '/')}/designtime/api.json`;
const evidence = {}; // id -> {url, source, text}
function enumText(type) {
  const t = String(type || '').replace(/\[\]$/, ''); const e = sym.get(t);
  if (!e || e.kind !== 'enum') return '';
  return ` Enum ${t} values: ` + (e.properties || []).map((p) => `${p.name}${p.description ? ' (' + plain(p.description) + ')' : ''}`).join('; ');
}
function chain(n) { const out = []; let s = sym.get(n); while (s && out.length < 15) { out.push(s); s = s.extends ? sym.get(s.extends) : null; } return out; }
function classEv(n) {
  const id = 'api:' + n; if (evidence[id]) return id;
  const s = sym.get(n); if (!s) return null;
  let t = `${s.kind} ${s.name}${s.extends ? ' extends ' + s.extends : ''}. ${plain(s.description)}`;
  if (s.deprecated) t += ` Deprecated${s.deprecated.since ? ' since ' + s.deprecated.since : ''}: ${plain(s.deprecated.text)}`;
  if (s.experimental) t += ' Experimental.';
  evidence[id] = { url: apiUrl(n), source: srcUrl(n), text: t };
  return id;
}
function memberEv(cls, kind, name) {
  const id = `api:${cls}#${kind}:${name}`; if (evidence[id]) return id;
  for (const s of chain(cls)) {
    const md = s['ui5-metadata'] || {};
    let m = null;
    if (kind === 'property') m = (md.properties || []).find((x) => x.name === name);
    if (kind === 'aggregation') m = (md.aggregations || []).find((x) => x.name === name);
    if (kind === 'association') m = (md.associations || []).find((x) => x.name === name);
    if (kind === 'event') m = (md.events || []).find((x) => x.name === name) || (s.events || []).find((x) => x.name === name);
    if (kind === 'method') m = (s.methods || []).find((x) => x.name === name || x.name === s.name + '.' + name);
    if (!m) continue;
    let t = `${kind} "${name}" of ${s.name}${s.name !== cls ? ' (inherited by ' + cls + ')' : ''}. ${plain(m.description)}`;
    if (m.type) t += ` Type: ${m.type}.`;
    if (m.defaultValue !== undefined && m.defaultValue !== '') t += ` Default value: ${JSON.stringify(m.defaultValue)}.`;
    if (m.cardinality) t += ` Cardinality: ${m.cardinality}.`;
    if (m.deprecated) t += ` Deprecated${m.deprecated.since ? ' since ' + m.deprecated.since : ''}: ${plain(m.deprecated.text)}`;
    const params = Array.isArray(m.parameters) ? m.parameters : m.parameters ? Object.entries(m.parameters).map(([name, v]) => ({ name, ...v })) : null;
    if (params) t += ' Parameters: ' + params.map((p) => `${p.name}${p.type ? ' (' + p.type + ')' : ''}${p.optional ? ' optional' : ''}: ${plain(p.description)}`).join('; ');
    if (m.returnValue) t += ` Returns: ${m.returnValue.type || ''} ${plain(m.returnValue.description)}`;
    t += enumText(m.type);
    evidence[id] = { url: apiUrl(s.name), source: srcUrl(s.name), text: t };
    return id;
  }
  return null;
}
// ---------- 공식 페이지 ----------
const ALLOWED = /^https:\/\/(help\.sap\.com|ui5\.sap\.com|sapui5\.hana\.ondemand\.com)\//;
function pageEv(u) {
  if (!ALLOWED.test(u)) return null;
  const f = RUN + 'pages/' + createHash('sha1').update(u).digest('hex').slice(0, 16) + '.json';
  if (!existsSync(f)) return null;
  const p = JSON.parse(readFileSync(f, 'utf8'));
  if (!p.ok || !p.text || p.text.length < 200) return null;
  const id = 'page:' + sha(u, 10);
  evidence[id] = { url: u, source: p.finalUrl || u, text: p.text.replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n') };
  return id;
}

// ---------- items ----------
const items = []; // {id, cat, target, group, field, text, ev:[...], note}
const add = (o) => { o.ev = (o.ev || []).filter(Boolean); o.id = `${o.cat}|${o.target}|${o.field}`; items.push(o); };

// 1) data/ko
for (const f of readdirSync(REPO + 'data/ko').sort()) {
  const k = J('data/ko/' + f); const cls = k.api; const cEv = classEv(cls);
  const base = { cat: 'ko', target: 'data/ko/' + f, group: cls };
  add({ ...base, field: 'overview.summary', text: k.overview.summary, ev: [cEv] });
  (k.overview.whenToUse || []).forEach((w, i) => add({ ...base, field: `overview.whenToUse[${i}].text`, text: w.text, ev: [cEv] }));
  (k.overview.compare || []).forEach((c, i) => add({ ...base, field: `overview.compare[${i}].text`, text: c.text, ev: [cEv, classEv(c.api)] }));
  for (const [key, v] of Object.entries(k.members || {})) {
    const [kind, name] = key.split(':');
    add({ ...base, field: 'members.' + key, text: v.text, ev: [memberEv(cls, kind, name)], context: `${cls} ${kind} ${name}` });
  }
}
// 2) ABAP basics
const basics = J('data/abap/basics.json');
const bById = new Map(basics.entries.map((e) => [e.id, e]));
const linkEv = (e) => (e.links || []).map((l) => pageEv(l.url));
for (const e of basics.entries) {
  const base = { cat: 'abap-basics', target: 'data/abap/basics.json', group: e.id, context: `ABAP ${e.term}` };
  const ev = linkEv(e);
  add({ ...base, field: `${e.id}.summary`, text: e.summary, ev });
  if (e.whenToUse) add({ ...base, field: `${e.id}.whenToUse`, text: e.whenToUse, ev });
  if (e.syntax) add({ ...base, field: `${e.id}.syntax`, text: e.syntax, ev, kind: 'code' });
  (e.notes || []).forEach((n, i) => add({ ...base, field: `${e.id}.notes[${i}]`, text: n, ev }));
}
// 3) tcodes
const tc = J('data/abap/tcodes.json');
for (const e of tc.entries) {
  const base = { cat: 'abap-tcodes', target: 'data/abap/tcodes.json', group: e.id, context: `tcode ${e.code} ${e.name}` };
  const ev = linkEv(e);
  add({ ...base, field: `${e.id}.summary`, text: `${e.code} (${e.name}): ${e.summary}`, ev });
  (e.routes || []).forEach((r, i) => add({ ...base, field: `${e.id}.routes[${i}]`, text: `입력 "${r.input}" → ${r.opens} (${r.when})`, ev }));
  (e.does || []).forEach((d, i) => add({ ...base, field: `${e.id}.does[${i}]`, text: d, ev }));
  (e.notes || []).forEach((n, i) => add({ ...base, field: `${e.id}.notes[${i}]`, text: n, ev }));
}
// 4) compare
const cmp = J('data/abap/compare.json');
for (const e of cmp.entries) {
  const ev = (e.related || []).flatMap(([id]) => bById.get(id) ? linkEv(bById.get(id)) : []);
  const base = { cat: 'abap-compare', target: 'data/abap/compare.json', group: e.id, context: `ABAP 비교: ${e.title}` };
  add({ ...base, field: `${e.id}.diff`, text: e.diff, ev });
  (e.rows || []).forEach((r, i) => add({ ...base, field: `${e.id}.rows[${i}]`, text: `${r[0]}: ${e.heads?.[0] ?? 'A'} = ${r[1]} / ${e.heads?.[1] ?? 'B'} = ${r[2]}`, ev }));
}
// 5) concepts
const con = J('data/ui5/concepts.json');
const unlink = (s) => String(s).replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, '$1').replace(/\[\[([^\]]+)\]\]/g, '$1');
for (const e of con.entries) {
  const ev = [...(e.links || []).map((l) => l.topic ? pageEv(`${con.docBase}/docs/topics/${l.topic}.html`) : pageEv(l.url)), ...(e.apis || []).map((a) => classEv(a.name))];
  const base = { cat: 'concepts', target: 'data/ui5/concepts.json', group: e.id, context: `UI5 개념 ${e.term}` };
  add({ ...base, field: `${e.id}.summary`, text: e.summary, ev });
  if (e.text) add({ ...base, field: `${e.id}.text`, text: unlink(e.text), ev });
  if (e.whenToUse) add({ ...base, field: `${e.id}.whenToUse`, text: e.whenToUse, ev });
  (e.code || []).forEach((c, i) => add({ ...base, field: `${e.id}.code[${i}]`, text: `${c.label}\n${c.text}`, ev, kind: 'code' }));
  (e.notes || []).forEach((n, i) => add({ ...base, field: `${e.id}.notes[${i}]`, text: n, ev }));
}
// 6) recipes
const rec = J('data/recipes.json');
for (const r of rec.recipes) r.answers.forEach((a, i) => {
  const [cls, mem] = a.ref.split('#');
  const ev = mem ? memberEv(cls, ...mem.split(':')) : classEv(cls);
  add({ cat: 'recipes', target: 'data/recipes.json', group: r.id, field: `${r.id}.answers[${i}].why`, text: `질문 "${r.ko[0]}" 에 대한 답 ${a.ref}: ${a.why}`, ev: [ev], context: a.ref });
});
// 7) 자동 번역 표본 1,000 (시드 고정)
const mt = new Map(readFileSync(REPO + 'data/mt/ko.jsonl', 'utf8').trim().split('\n').map((l) => { const o = JSON.parse(l); return [o.k, o.t]; }));
const units = new Map(); // key -> {en, where}
for (const [n, s] of [...sym.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1)) {
  const put = (d, where) => { const u = mtUnit(d); if (!u) return; const k = mtKey(u); if (mt.has(k) && !units.has(k)) units.set(k, { en: u, cls: n, where }); };
  put(s.description, 'class');
  const md = s['ui5-metadata'] || {};
  for (const g of ['properties', 'aggregations', 'associations', 'events']) for (const m of md[g] || []) put(m.description, g.replace(/s$/, '').replace(/ie$/, 'y') + ':' + m.name);
  for (const m of s.methods || []) put(m.description, 'method:' + m.name);
}
const keys = [...units.keys()].sort();
let seed = 20261208; const rnd = () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
for (let i = keys.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [keys[i], keys[j]] = [keys[j], keys[i]]; }
const sample = keys.slice(0, 1000);
for (const k of sample) {
  const u = units.get(k); const id = 'en:' + k;
  evidence[id] = { url: apiUrl(u.cls), source: srcUrl(u.cls), text: `English official sentence (${u.cls} ${u.where}): ${u.en}` };
  add({ cat: 'mt-sample', target: 'data/mt/ko.jsonl', group: u.cls, field: k, text: mt.get(k), ev: [id], kind: 'translation', context: `${u.cls} ${u.where}` });
}
writeFileSync(RUN + 'mt-sample-method.json', JSON.stringify({ population: keys.length, sampleSize: sample.length, seed: 20261208, prng: 'mulberry32', order: 'keys sorted ascending then Fisher-Yates shuffle, first 1000', unitRule: 'scripts/mt-unit.mjs mtUnit/mtKey over class+member descriptions of every symbol in cache 1.154 api.json, kept if key exists in data/mt/ko.jsonl' }, null, 1));

// ---------- batches ----------
for (const it of items) it.textHash = sha(it.text);
const noEv = items.filter((i) => !i.ev.length);
const work = items.filter((i) => i.ev.length);
const batches = []; let cur = null;
const MAXI = 40, MAXC = 70000;
const groupKey = (i) => i.cat + '|' + (i.cat === 'mt-sample' ? '' : i.target + '|' + i.group);
let lastG = null;
for (const it of work) {
  const g = groupKey(it);
  const newEv = it.ev.filter((e) => !cur?.ev.has(e));
  const addC = newEv.reduce((a, e) => a + evidence[e].text.length, 0) + it.text.length + 200;
  if (!cur || cur.cat !== it.cat || cur.items.length >= MAXI || cur.chars + addC > MAXC || (it.cat === 'ko' && cur.items.length >= 20 && g !== lastG)) {
    cur = { id: `${it.cat}-${String(batches.filter((b) => b.cat === it.cat).length + 1).padStart(3, '0')}`, cat: it.cat, items: [], ev: new Set(), chars: 0 }; batches.push(cur);
  }
  cur.items.push(it.id); newEv.forEach((e) => cur.ev.add(e)); cur.chars += addC; lastG = g;
}
writeFileSync(RUN + 'items.json', JSON.stringify(items));
writeFileSync(RUN + 'evidence.json', JSON.stringify(evidence));
writeFileSync(RUN + 'batches.json', JSON.stringify(batches.map((b) => ({ ...b, ev: [...b.ev] }))));
const by = {}; for (const i of items) { by[i.cat] ??= { items: 0, noEvidence: 0 }; by[i.cat].items++; if (!i.ev.length) by[i.cat].noEvidence++; }
const bb = {}; for (const b of batches) bb[b.cat] = (bb[b.cat] || 0) + 1;
console.log(JSON.stringify({ by, batches: bb, total: items.length, totalBatches: batches.length, mtPopulation: keys.length, maxChars: Math.max(...batches.map((b) => b.chars)) }, null, 1));
