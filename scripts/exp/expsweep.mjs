// 연관 사전 확장 점수 시험. 사용: ASSOC=scripts/exp/.assoc.json EXP=0.5,1 EXPMIN=0 node scripts/exp/expsweep.mjs
// 출력: 튜닝 풀(improve+dev-codex) / 보류 / 긴 꼬리 각각 t1/t3/t5. 긴 꼬리를 보고 고른 설정 수는 문서에 누적해 적는다.
import { fastPipe } from './fastpipe.mjs';
import { ranks } from './report.mjs';
import { P } from '../../src/domain/recommend.ts';
import { MP } from '../../src/domain/memberRecommend.ts';
import { tailAll, holdoutAll, devCodex, minor } from './pools.mjs';
const pipe = fastPipe(minor);
const t = (rs, k) => rs.filter((r) => r <= k).length;
const cell = (rs) => `${t(rs, 1)}/${t(rs, 3)}/${t(rs, 5)}of${rs.length}`;
const tune = [...holdoutAll.filter((x) => x.side === 'improve'), ...devCodex], hold = holdoutAll.filter((x) => x.side === 'hold');
for (const w of (process.env.EXP ?? '0').split(',').map(Number)) {
  P.exp = w; MP.exp = +(process.env.MEXP ?? w); P.expMin = +(process.env.EXPMIN ?? 0); Object.assign(P, JSON.parse(process.env.PV ?? '{}')); if (process.env.EMBW !== undefined) { P.emb = +process.env.EMBW; MP.emb = +(process.env.EMBWM ?? process.env.EMBW); }
  console.log(`exp=${w} min=${P.expMin} assoc=${process.env.ASSOC ?? '-'}`);
  for (const kind of (process.env.KINDS ?? 'control').split(',')) console.log(' ', kind.padEnd(8), 'tune', cell(ranks(pipe, tune, kind)).padEnd(14), 'hold', cell(ranks(pipe, hold, kind)).padEnd(12), 'tail', cell(ranks(pipe, tailAll, kind)));
}
