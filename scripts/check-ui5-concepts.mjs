// data/ui5/concepts.json 점검: 모양, 개념 사이의 링크(설명 속 [[id|글자]] 와 next 가 같은지, 순환이 없는지),
// 관련 API 와 공식 문서 주제가 앱의 기준 버전 공식 자료에 실제로 있는지, 수업 서버 정보나 평가용 코드 틀의 흔적이 없는지.
// 설명 내용이 맞는지까지는 검사하지 않는다(AI가 작성했다).
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const FILE = 'data/ui5/concepts.json';
const LOCAL = 'data/abap/forbidden.local.txt';
const lines = (f) => readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean);

/** official: { names:Set, topics:Set, docBase } 를 주면 공식 자료 대조까지 한다. */
export function conceptErrors(doc, official) {
  const errs = [];
  const forbidden = [/\b\d{1,3}(?:\.\d{1,3}){3}\b/, /초기\s*비밀번호/, /password/i, /시험/, ...(existsSync(LOCAL) ? lines(LOCAL).map((l) => new RegExp(l, 'i')) : [])];
  const all = JSON.stringify(doc);
  for (const bad of forbidden) if (bad.test(all)) errs.push(`넣으면 안 되는 값 (${bad})`);
  if (doc.provenance?.review !== 'draft' && doc.provenance?.review !== 'reviewed') errs.push('provenance.review 가 없음');
  const ids = new Set();
  for (const e of doc.entries) {
    if (!/^[a-z0-9-]{1,40}$/.test(e.id)) errs.push(`${e.id}: 주소에 쓸 수 없는 id`);
    if (ids.has(e.id)) errs.push(`${e.id}: id 중복`);
    ids.add(e.id);
  }
  if (!ids.has(doc.start)) errs.push(`start: 없는 항목 ${doc.start}`);
  const linked = new Set();
  for (const e of doc.entries) {
    for (const k of ['group', 'term', 'layer', 'summary', 'text', 'whenToUse']) if (!e[k]) errs.push(`${e.id}: ${k} 없음`);
    for (const k of ['code', 'notes', 'apis']) if (!e[k]?.length) errs.push(`${e.id}: ${k} 비어 있음`);
    if (!doc.groups.includes(e.group)) errs.push(`${e.id}: groups 에 없는 묶음 ${e.group}`);
    const inText = [...new Set([...String(e.text).matchAll(/\[\[([a-z0-9-]+)\|[^\]|]+\]\]/g)].map((m) => m[1]))];
    if (/\[\[|\]\]/.test(String(e.text).replace(/\[\[[a-z0-9-]+\|[^\]|]+\]\]/g, ''))) errs.push(`${e.id}: 링크 표기가 깨짐`);
    const next = (e.next || []).map((n) => n.id);
    if (inText.slice().sort().join() !== next.slice().sort().join()) errs.push(`${e.id}: 설명의 링크(${inText.join()})와 next(${next.join()})가 다름`);
    for (const n of e.next || []) {
      if (!ids.has(n.id)) errs.push(`${e.id}: 없는 항목으로 가는 링크 ${n.id}`);
      if (n.id === e.id) errs.push(`${e.id}: 자기 자신을 가리킴`);
      if (!n.label) errs.push(`${e.id}: 관계 이름 없음 (${n.id})`);
      linked.add(e.id); linked.add(n.id);
    }
    for (const c of e.code || []) {
      if (!c.label || !c.text) errs.push(`${e.id}: 코드의 이름이나 내용이 없음`);
      if (c.text.split('\n').length > 40) errs.push(`${e.id}: 코드가 40줄을 넘음 (${c.label})`);
      for (const m of c.text.matchAll(/\bz[a-z0-9_]*(?=[./])/gi)) if (!/^zdemo/i.test(m[0])) errs.push(`${e.id}: 예제 이름은 zdemo 계열 (${m[0]})`);
    }
    if (!e.links?.length && !e.basis) errs.push(`${e.id}: 공식 링크도 근거(basis) 문구도 없음`);
    for (const l of e.links || []) if (!l.label || !/^[0-9a-f]{32}$/.test(l.topic)) errs.push(`${e.id}: 문서 주제 모양이 아님`);
    if (official) {
      for (const a of e.apis || []) if (!official.names.has(a.name)) errs.push(`${e.id}: 공식 자료에 없는 API ${a.name}`);
      for (const l of e.links || []) if (official.topics && !official.topics.has(l.topic)) errs.push(`${e.id}: 문서 목차에 없는 주제 ${l.topic}`);
    }
  }
  for (const id of ids) if (!linked.has(id)) errs.push(`${id}: 이어진 개념이 하나도 없음`);
  const state = new Map(), by = new Map(doc.entries.map((e) => [e.id, e]));
  const loop = (id) => {
    if (state.get(id) === 1) return true;
    if (state.get(id) === 2) return false;
    state.set(id, 1);
    const found = (by.get(id)?.next || []).some((n) => loop(n.id));
    state.set(id, 2);
    return found;
  };
  if ([...ids].some(loop)) errs.push('링크가 돌고 도는 순환이 있음');
  if (official && doc.docBase !== official.docBase) errs.push(`docBase 가 기준 버전의 공식 주소와 다름 (${doc.docBase})`);
  return errs;
}

export function loadOfficial(dir) {
  const gz = (f) => JSON.parse(gunzipSync(readFileSync(`${dir}/${f}`)).toString('utf8'));
  // 문서 목차 파일이 없으면(저장소에 목차를 두지 않음) 주제 링크는 대조하지 못한다(topics=null).
  let topics = null;
  if (existsSync(`${dir}/topics.json.gz`)) { topics = new Set(); const walk = (n) => { topics.add(n[0]); if (n[2]) n[2].forEach(walk); }; gz('topics.json.gz').forEach(walk); }
  return { names: new Set(gz('index.json.gz').map((e) => e.n)), topics, docBase: JSON.parse(readFileSync(`${dir}/meta.json`, 'utf8')).docBase };
}

export function runConceptCheck(dataDir = 'public/data') {
  const doc = JSON.parse(readFileSync(FILE, 'utf8'));
  const dir = `${dataDir}/v/${doc.docVersion}`;
  if (!existsSync(`${dir}/index.json.gz`)) throw new Error(`개념 점검에 필요한 UI5 ${doc.docVersion} 자료가 없습니다(${dir}).`);
  const official = loadOfficial(dir);
  const errs = conceptErrors(doc, official);
  if (errs.length) throw new Error(errs.join('\n'));
  console.log(`UI5 개념 ${doc.entries.length}개 점검 통과${official.topics ? '' : ' (문서 목차가 없어 주제 링크 대조는 확인 못 함)'}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { runConceptCheck(); } catch (e) { console.error(e.message); process.exit(1); }
}
