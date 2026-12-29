// 점수 계수 튜닝(좌표 상승) + 교차 검증. 튜닝 질문 = 개선용 절반 + dev-codex. 보류용은 마지막에 한 번 점수만 잰다(출력에 질문 문장 없음).
//   node scripts/exp/tune.mjs control|member [--folds 5] [--rounds 3]
import { fastPipe } from './fastpipe.mjs';
import { P } from '../../src/domain/recommend.ts';
import { MP } from '../../src/domain/memberRecommend.ts';
import { holdoutAll, devCodex, minor } from './pools.mjs';
const kind = process.argv[2] ?? 'control';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
const FOLDS = arg('--folds', 5), ROUNDS = arg('--rounds', 3);
const pipe = fastPipe(minor);
const tune = [...holdoutAll.filter((x) => x.side === 'improve'), ...devCodex].filter((x) => x.kind === kind);
const hold = holdoutAll.filter((x) => x.side === 'hold' && x.kind === kind);
const OBJ = kind === 'control' ? P : MP;
const base = { ...OBJ };
const rank = (c) => {
  const got = kind === 'control' ? pipe.cls(c.q, 8).map((x) => x.c.n) : pipe.mem(c.q, 8).map((x) => `${x.r.c}#${x.r.n}`.replace(/^.*\.(?=[^.]*#)/, ''));
  const r = got.findIndex((g) => c.exp.has(g)); return r < 0 ? 99 : r + 1;
};
const reward = (r) => (r <= 1 ? 1 : 0) * 0.5 + (r <= 3 ? 1 : 0) * 2 + (r <= 5 ? 1 : 0) * 1 + (r <= 8 ? 1 : 0) * 0.25;
const J = (qs) => qs.reduce((a, c) => a + reward(rank(c)), 0) / qs.length;
const stats = (qs) => { const rs = qs.map(rank); return { n: qs.length, t1: rs.filter((r) => r <= 1).length, t3: rs.filter((r) => r <= 3).length, t5: rs.filter((r) => r <= 5).length, t8: rs.filter((r) => r <= 8).length }; };
const fmt = (s) => `t1 ${s.t1}/${s.n}(${Math.round(100 * s.t1 / s.n)}%) t3 ${s.t3}(${Math.round(100 * s.t3 / s.n)}%) t5 ${s.t5}(${Math.round(100 * s.t5 / s.n)}%) t8 ${s.t8}(${Math.round(100 * s.t8 / s.n)}%)`;
const keys = Object.keys(base).filter((k) => !['syn', 'synAdd', 'gate'].includes(k));
const MULS = [0.5, 0.7, 0.85, 1.2, 1.5, 2];
function fit(qs) {
  Object.assign(OBJ, base);
  let best = J(qs);
  for (let round = 0; round < ROUNDS; round++) {
    let improved = false;
    for (const k of keys) {
      const cur = OBJ[k]; let bv = cur;
      for (const m of MULS) {
        OBJ[k] = cur * m; const j = J(qs);
        if (j > best + 1e-9) { best = j; bv = OBJ[k]; improved = true; }
      }
      OBJ[k] = bv;
    }
    if (!improved) break;
  }
  return { ...OBJ };
}
// 교차 검증: 튜닝 질문을 FOLDS 묶음으로 나눠, 남긴 묶음의 점수를 모은다.
const idx = tune.map((_, i) => i).sort((a, b) => (tune[a].q < tune[b].q ? -1 : 1));
const cvRanks = { base: [], tuned: [] };
for (let f = 0; f < FOLDS; f++) {
  const test = idx.filter((_, i) => i % FOLDS === f).map((i) => tune[i]);
  const trn = idx.filter((_, i) => i % FOLDS !== f).map((i) => tune[i]);
  const p = fit(trn);
  Object.assign(OBJ, p); cvRanks.tuned.push(...test.map(rank));
  Object.assign(OBJ, base); cvRanks.base.push(...test.map(rank));
}
const sum = (rs) => ({ n: rs.length, t1: rs.filter((r) => r <= 1).length, t3: rs.filter((r) => r <= 3).length, t5: rs.filter((r) => r <= 5).length, t8: rs.filter((r) => r <= 8).length });
console.log(`[${kind}] 교차검증 기준 ${fmt(sum(cvRanks.base))}`);
console.log(`[${kind}] 교차검증 튜닝 ${fmt(sum(cvRanks.tuned))}`);
const final = fit(tune);
Object.assign(OBJ, base); console.log(`[${kind}] 튜닝전체 기준 ${fmt(stats(tune))}   보류 ${fmt(stats(hold))}`);
Object.assign(OBJ, final); console.log(`[${kind}] 튜닝전체 튜닝 ${fmt(stats(tune))}   보류 ${fmt(stats(hold))}`);
console.log(JSON.stringify(Object.fromEntries(Object.entries(final).filter(([k, v]) => v !== base[k]).map(([k, v]) => [k, +v.toFixed(3)]))));
