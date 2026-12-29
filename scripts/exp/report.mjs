// 개선용·dev-codex·보류용 점수를 한 번에 본다(질문 문장은 출력하지 않는다). 사용: node scripts/exp/report.mjs [--only control|member]
//   합성 질문 없이 재려면 NO_SYN=1 을 앞에 붙인다. 먼저 npm run build:data 1.154.
import { fastPipe } from './fastpipe.mjs';
import { holdoutAll, devCodex, minor } from './pools.mjs';
export function ranks(pipe, qs, kind) { return qs.filter((x) => x.kind === kind).map((c) => { const g = kind === 'control' ? pipe.cls(c.q, 8).map((x) => x.c.n) : pipe.mem(c.q, 8).map((x) => `${x.r.c}#${x.r.n}`.replace(/^.*\.(?=[^.]*#)/, '')); const r = g.findIndex((x) => c.exp.has(x)); return r < 0 ? 99 : r + 1; }); }
const f = (rs) => `n=${rs.length} t1 ${rs.filter((r) => r <= 1).length} t3 ${rs.filter((r) => r <= 3).length}(${Math.round(100 * rs.filter((r) => r <= 3).length / rs.length)}%) t5 ${rs.filter((r) => r <= 5).length}(${Math.round(100 * rs.filter((r) => r <= 5).length / rs.length)}%) t8 ${rs.filter((r) => r <= 8).length}`;
if (process.argv[1].endsWith('report.mjs')) {
  const pipe = fastPipe(minor);
  for (const kind of (process.argv.includes('--only') ? [process.argv[process.argv.indexOf('--only') + 1]] : ['control', 'member'])) for (const [name, qs] of [['improve', holdoutAll.filter((x) => x.side === 'improve')], ['devCodex', devCodex], ['HOLD', holdoutAll.filter((x) => x.side === 'hold')]]) console.log(kind.padEnd(8), name.padEnd(9), f(ranks(pipe, qs, kind)));
}
