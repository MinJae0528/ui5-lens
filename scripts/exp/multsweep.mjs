// 인기·핵심 라이브러리 가중(sapm, nonCore, dep)을 바꿔 본다. 사용: ASSOC=... EXP=1 node scripts/exp/multsweep.mjs
import { fastPipe } from './fastpipe.mjs';
import { ranks } from './report.mjs';
import { P } from '../../src/domain/recommend.ts';
import { tailAll, holdoutAll, devCodex, minor } from './pools.mjs';
const pipe = fastPipe(minor);
const t = (rs, k) => rs.filter((r) => r <= k).length;
const cell = (rs) => `${t(rs, 1)}/${t(rs, 3)}/${t(rs, 5)}of${rs.length}`;
const tune = [...holdoutAll.filter((x) => x.side === 'improve'), ...devCodex], hold = holdoutAll.filter((x) => x.side === 'hold');
P.exp = +(process.env.EXP ?? 0);
const base = { sapm: P.sapm, nonCore: P.nonCore, dep: P.dep };
for (const v of JSON.parse(process.env.VARS ?? '[{}]')) {
  Object.assign(P, base, v);
  console.log(JSON.stringify(v), 'tune', cell(ranks(pipe, tune, 'control')), 'hold', cell(ranks(pipe, hold, 'control')), 'tail', cell(ranks(pipe, tailAll, 'control')));
}
