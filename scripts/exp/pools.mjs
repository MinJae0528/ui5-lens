// 실험용: 평가·튜닝 질문 묶음을 한곳에서 읽는다. 보류용(hold)은 점수 보고에만 쓰고 튜닝 코드에서는 import 하지 않는다.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { splitOf } from '../../src/domain/evalSet.ts';
import { expandMembers } from '../../src/domain/memberIndex.ts';
import { isSapui5Only } from '../sapui5-only.mjs';
const minor = '1.154';
const gz = (p) => JSON.parse(gunzipSync(readFileSync(p)).toString('utf8'));
const corpus = gz(`public/data/v/${minor}/intent.json.gz`);
const rows = expandMembers(gz(`public/data/v/${minor}/members.json.gz`));
const names = new Set(corpus.map((c) => c.n));
const members = new Set(rows.filter((r) => r.k === 'm' || r.k === 'e').map((r) => `${r.c}#${r.n}`));
export const short = (a) => a.slice(a.lastIndexOf('.', a.indexOf('#')) + 1);
function norm(list, pick) {
  const out = [];
  for (const c of list) {
    const kind = c.kind;
    if (kind !== 'control' && kind !== 'member') continue;
    if (c.answers.every(isSapui5Only)) continue;
    const want = c.answers.filter((a) => (kind === 'control' ? names.has(a) : members.has(a)));
    if (!want.length) continue;
    out.push({ q: c.q, kind, exp: new Set(kind === 'control' ? want : want.map(short)), side: pick(c.q) });
  }
  return out;
}
const hc = JSON.parse(readFileSync('data/external/holdout-codex.json', 'utf8')).questions;
const dc = JSON.parse(readFileSync('data/external/dev-codex.json', 'utf8')).questions;
export const holdoutAll = norm(hc, (q) => (splitOf(q) === 'dev' ? 'improve' : 'hold'));
export const devCodex = norm(dc, () => 'devcodex');
export { minor };
// 긴 꼬리 평가 전용 세트(학습·튜닝 금지). 점수 보고에만 쓴다.
export const tailAll = norm(JSON.parse(readFileSync('data/external/tail-codex.json', 'utf8')).questions, () => 'tail');
