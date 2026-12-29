// 자동 파생(공식 한국어 설명 → 합성 문장) 가중치 시험. 사용: AUTO=2 AUTOW=0.6,0.8 node scripts/exp/autosweep.mjs
// 한 번에 점수표(튜닝 풀=improve+dev-codex, 보류, 긴 꼬리) 한 줄씩 낸다.
import { fastPipe } from './fastpipe.mjs';
import { ranks } from './report.mjs';
import { P } from '../../src/domain/recommend.ts';
import { MP } from '../../src/domain/memberRecommend.ts';
import { tailAll, holdoutAll, devCodex, minor } from './pools.mjs';
const pipe = fastPipe(minor);
const t = (rs, k) => rs.filter((r) => r <= k).length;
const cell = (rs) => `${t(rs, 1)}/${t(rs, 3)}/${t(rs, 5)}of${rs.length}`;
const tune = [...holdoutAll.filter((x) => x.side === 'improve'), ...devCodex], hold = holdoutAll.filter((x) => x.side === 'hold');
for (const w of (process.env.AUTOW ?? '1').split(',').map(Number)) {
  P.autoW = w; P.autoTau = +(process.env.TAU ?? 0.25); MP.autoW = w; MP.autoTau = +(process.env.TAUM ?? 0.25);
  console.log(`AUTO=${process.env.AUTO ?? 0} autoW=${w} tau=${P.autoTau}`);
  for (const kind of ['control', 'member']) console.log(' ', kind.padEnd(8), 'tune', cell(ranks(pipe, tune, kind)).padEnd(14), 'hold', cell(ranks(pipe, hold, kind)).padEnd(12), 'tail', cell(ranks(pipe, tailAll, kind)));
}
