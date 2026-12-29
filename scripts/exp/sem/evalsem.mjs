// 의미 검색 연구(평가 전용): 미리 계산한 질문·문서 임베딩으로 (1) 코사인 단독 순위, (2) 현재 점수와 RRF 결합,
// (3) 현재 점수 + λ·코사인 선형 결합(λ 는 튜닝 풀 improve+dev 에서만 고른다)의 정답 순위를 낸다.
// 보류(hold)와 긴 꼬리(tail)는 보고에만 쓰고 어떤 값도 거기서 고르지 않는다.
// 사용: SEMDIR=<임베딩 폴더> node scripts/exp/sem/evalsem.mjs <모델> <문서 변형 en|ko> [--static]
import { readFileSync, existsSync } from 'node:fs';
import { fastPipe } from '../fastpipe.mjs';
import { minor } from '../pools.mjs';
const dir = process.env.SEMDIR, [model, variant] = process.argv.slice(2);
const docs = JSON.parse(readFileSync(`${dir}/texts/docs.json`, 'utf8')), queries = JSON.parse(readFileSync(`${dir}/texts/queries.json`, 'utf8'));
const load = (tag) => { const b = readFileSync(`${dir}/emb/${model}.${tag}.f32`); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
const Q = load('q'), C = load(`cls-${variant}`), M = existsSync(`${dir}/emb/${model}.mem-${variant}.f32`) ? load(`mem-${variant}`) : null;
const dim = Q.length / queries.length;
const pipe = fastPipe(minor);
const cos = (A, i, B, j) => { let s = 0; for (let d = 0; d < dim; d++) s += A[i * dim + d] * B[j * dim + d]; return s; };
// 질문마다: 문서 점수 배열(코사인), 현재 점수 맵
const cache = new Map();
function perQuery(qi) {
  if (cache.has(qi)) return cache.get(qi);
  const x = queries[qi], isC = x.kind === 'control', D = isC ? docs.cls : docs.mem, E = isC ? C : M;
  if (!E) return null;
  const cs = new Float32Array(D.length); for (let j = 0; j < D.length; j++) cs[j] = cos(Q, qi, E, j);
  const cur = new Map();
  if (isC) for (const r of pipe.cls(x.q, 3000)) cur.set(r.c.n, r.score);
  else for (const r of pipe.mem(x.q, 5000)) cur.set(`${r.r.c}#${r.r.n}`, r.score);
  const o = { cs, cur, D, isC }; cache.set(qi, o); return o;
}
const idOf = (o, j) => o.D[j].id, goldOf = (x, o, j) => (o.isC ? x.exp.includes(o.D[j].id) : x.exp.includes(o.D[j].short));
function rankBy(x, o, score) { // 점수 배열 → 정답 순위(동점은 앞 번호 우선), 없으면 99999
  const n = o.D.length; let best = 99999;
  for (let j = 0; j < n; j++) if (goldOf(x, o, j)) { let r = 1; const s = score[j]; for (let k = 0; k < n; k++) if (score[k] > s) r++; if (r < best) best = r; }
  return best;
}
function scoresFor(o, mode, lam) {
  const n = o.D.length, out = new Float32Array(n);
  if (mode === 'cos') { out.set(o.cs); return out; }
  const curArr = new Float32Array(n); let top = 0;
  for (let j = 0; j < n; j++) { const v = o.cur.get(idOf(o, j)) ?? 0; curArr[j] = v; if (v > top) top = v; }
  if (mode === 'lin') { for (let j = 0; j < n; j++) out[j] = (top ? curArr[j] / top : 0) + lam * o.cs[j]; return out; }
  // rrf: 순위 기반(현재 점수가 0 인 문서는 순위 없음 취급)
  const byCur = [...Array(n).keys()].filter((j) => curArr[j] > 0).sort((a, b) => curArr[b] - curArr[a]);
  const byCos = [...Array(n).keys()].sort((a, b) => o.cs[b] - o.cs[a]);
  byCur.forEach((j, r) => { out[j] += 1 / (60 + r + 1); }); byCos.forEach((j, r) => { out[j] += 1 / (60 + r + 1); });
  return out;
}
const sets = { tune: ['improve', 'dev'], hold: ['hold'], tail: ['tail'] };
const t = (rs, k) => rs.filter((r) => r <= k).length;
const cell = (rs) => `${t(rs, 1)}/${t(rs, 3)}/${t(rs, 5)}of${rs.length}`;
function evalMode(kind, mode, lam, which) {
  const rs = [];
  queries.forEach((x, qi) => { if (x.kind !== kind || !sets[which].includes(x.set)) return; const o = perQuery(qi); if (!o) return; rs.push(rankBy(x, o, scoresFor(o, mode, lam))); });
  return rs;
}
for (const kind of ['control', 'member']) {
  if (kind === 'member' && !M) continue;
  const rows = [['현재', null], ['cos', 'cos'], ['rrf', 'rrf']];
  // λ 는 튜닝 풀 top-3 가 최대인 값(동률이면 작은 값)
  let bestL = 0.5, bestV = -1;
  for (const lam of [0.25, 0.5, 1, 2, 4]) { const v = t(evalMode(kind, 'lin', lam, 'tune'), 3); if (v > bestV) { bestV = v; bestL = lam; } }
  rows.push([`lin(λ=${bestL})`, 'lin']);
  for (const [name, mode] of rows) {
    const cells = ['tune', 'hold', 'tail'].map((w) => {
      let rs;
      if (!mode) { rs = []; queries.forEach((x, qi) => { if (x.kind !== kind || !sets[w].includes(x.set)) return; const o = perQuery(qi); if (!o) return; const cur = [...o.cur.entries()].sort((a, b) => b[1] - a[1]); let r = 99999; cur.forEach(([id], i) => { if (r === 99999 && (o.isC ? x.exp.includes(id) : x.exp.includes(id.replace(/^.*\.(?=[^.]*#)/, '')))) r = i + 1; }); rs.push(r); }); }
      else rs = evalMode(kind, mode, bestL, w);
      return `${w} ${cell(rs)}`;
    });
    console.log(`${model}/${variant} ${kind.padEnd(7)} ${name.padEnd(11)} ${cells.join('  ')}`);
  }
}
