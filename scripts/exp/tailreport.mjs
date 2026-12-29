// 긴 꼬리 평가 세트 점수. 사용: node scripts/exp/tailreport.mjs (NO_SYN=1 이면 합성 질문 없이)
import { fastPipe } from './fastpipe.mjs';
import { ranks } from './report.mjs';
import { tailAll, holdoutAll, minor } from './pools.mjs';
const pipe = fastPipe(minor);
const f = (rs) => `n=${rs.length} t1 ${rs.filter((r) => r <= 1).length}(${Math.round(100 * rs.filter((r) => r <= 1).length / rs.length)}%) t3 ${rs.filter((r) => r <= 3).length}(${Math.round(100 * rs.filter((r) => r <= 3).length / rs.length)}%) t5 ${rs.filter((r) => r <= 5).length}(${Math.round(100 * rs.filter((r) => r <= 5).length / rs.length)}%) t8 ${rs.filter((r) => r <= 8).length}(${Math.round(100 * rs.filter((r) => r <= 8).length / rs.length)}%)`;
for (const kind of ['control', 'member']) {
  console.log(kind.padEnd(8), 'TAIL'.padEnd(5), f(ranks(pipe, tailAll, kind)));
  console.log(kind.padEnd(8), 'HOLD'.padEnd(5), f(ranks(pipe, holdoutAll.filter((x) => x.side === 'hold'), kind)));
}
