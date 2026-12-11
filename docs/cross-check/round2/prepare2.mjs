// 2차 검증 준비: 지금 화면에 남은 문장(리뷰 파일 기준)과 공식 근거를 모아 새 묶음을 만든다.
// 1차와 다른 점: 묶음 구성·문장 순서를 시드로 섞고, 1차 판정은 모델 입력에 넣지 않는다(블라인드).
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
const LA = process.env.LOCALAPPDATA.split(String.fromCharCode(92)).join('/') + '/ui5-lens-cache/';
export const RUN2 = LA + 'cross-check-run2/';
mkdirSync(RUN2, { recursive: true });
const R1 = LA + 'cross-check-run/', RR = LA + 'recheck-run/';
const J = (p) => JSON.parse(readFileSync(p, 'utf8'));
const items1 = new Map(J(R1 + 'items.json').map((i) => [i.id, i]));
const ev = { ...J(R1 + 'evidence.json'), ...J(RR + 'evidence.json') };
const rItems = new Map(J(RR + 'items.json').map((i) => [i.id, i]));
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rnd = mulberry(20261210);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const RES = '../results/';
const cats = ['ko', 'abap-basics', 'abap-tcodes', 'abap-compare', 'concepts', 'recipes', 'mt-sample'];
const items = [];
for (const cat of cats) {
  const dir = new URL(RES + cat + '/', import.meta.url);
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.review.json'))) {
    const j = J(new URL(f, dir));
    const ents = Array.isArray(j.items) ? j.items : Object.entries(j.items);
    for (const [field, v] of ents) {
      const id = `${cat}|${j.target}|${field}`;
      const base = items1.get(id), rc = rItems.get(id);
      const evIds = [...new Set([...(rc?.ev ?? []), ...(base?.ev ?? [])])].filter((e) => ev[e]);
      items.push({ id, cat, target: j.target, field, text: v.text, status1: v.status, textHash: v.textHash, group: base?.group ?? rc?.group ?? j.target, context: base?.context ?? rc?.context, kind: base?.kind ?? rc?.kind ?? null, ev: evIds, rev1: v.reviews ?? {}, officialFix: v.officialFix ?? null });
    }
  }
}
writeFileSync(RUN2 + 'items.json', JSON.stringify(items));
const noEv = items.filter((i) => !i.ev.length);
console.log('items', items.length, 'noEvidence', noEv.length, noEv.reduce((a, i) => (a[i.cat] = (a[i.cat] || 0) + 1, a), {}));
const used = {}; for (const i of items) for (const e of i.ev) used[e] = ev[e];
writeFileSync(RUN2 + 'evidence.json', JSON.stringify(used));

// 묶음: 같은 group 끼리 모으되 최대 12문장·근거 합 70000자. 문장·묶음 순서 섞기. mt-sample 은 300개 표본.
const MAXI = 15, MAXC = 60000;
let pool = items.filter((i) => i.ev.length);
const mt = shuffle(pool.filter((i) => i.cat === 'mt-sample')).slice(0, 300);
pool = pool.filter((i) => i.cat !== 'mt-sample').concat(mt);
const batches = []; let n = 0;
for (const cat of cats) {
  const gm = new Map(); for (const i of pool.filter((x) => x.cat === cat)) (gm.get(i.group) ?? gm.set(i.group, []).get(i.group)).push(i);
  const arr = shuffle([...gm.values()]).flatMap((g) => shuffle(g));
  let cur = [], curEv = new Set(), chars = 0;
  const flush = () => { if (cur.length) { batches.push({ id: 'r2-' + String(++n).padStart(3, '0'), cat, items: cur.map((i) => i.id), ev: [...curEv] }); cur = []; curEv = new Set(); chars = 0; } };
  for (const it of arr) {
    const add = it.ev.filter((e) => !curEv.has(e)).reduce((s, e) => s + used[e].text.length, 0);
    if (cur.length && (cur.length >= MAXI || chars + add > MAXC)) flush();
    cur.push(it); it.ev.forEach((e) => curEv.add(e)); chars += add;
  }
  flush();
}
shuffle(batches);
writeFileSync(RUN2 + 'batches.json', JSON.stringify(batches));
console.log('batches', batches.length, 'items in batches', batches.reduce((s, b) => s + b.items.length, 0));
