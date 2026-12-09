// 재확인 대상 문장 목록(targets.json)을 만든다. 사용: node docs/cross-check/recheck/targets.mjs
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RUN, RUN1, readJson, loadReviews, isNoEvidence } from './common.mjs';
const items1 = new Map(readJson(join(RUN1, 'items.json')).map((i) => [i.id, i]));
const targets = []; const count = {};
for (const { cat, rf } of loadReviews()) {
  for (const [field, it] of Object.entries(rf.items)) {
    if (!isNoEvidence(it)) continue;
    const id = `${cat}|${rf.target}|${field}`;
    const o = items1.get(id);
    if (!o) { console.error('items.json 에 없음', id); continue; }
    if (o.text !== it.text) { console.error('문장이 달라 건너뜀', id); continue; }
    targets.push({ id, cat, target: rf.target, field, text: it.text, group: o.group, context: o.context ?? null, kind: o.kind ?? null, oldEv: o.ev, noLink: !it.evidenceCandidates?.length });
    count[cat] = (count[cat] ?? 0) + 1;
  }
}
writeFileSync(join(RUN, 'targets.json'), JSON.stringify(targets));
console.log(targets.length, count);
