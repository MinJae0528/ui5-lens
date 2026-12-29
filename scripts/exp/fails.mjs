import { recPipeline } from '../rec-pipeline.mjs';
import { holdoutAll, devCodex, minor } from './pools.mjs';
const kind = process.argv[2] ?? 'control', K = +(process.argv[3] ?? 3);
const pipe = recPipeline(minor);
const tune = [...holdoutAll.filter((x) => x.side === 'improve'), ...devCodex].filter((x) => x.kind === kind);
for (const c of tune) {
  const got = kind === 'control' ? pipe.cls(c.q, 8).map((x) => x.c.n.replace(/^sap\./, '')) : pipe.mem(c.q, 8).map((x) => `${x.r.c}#${x.r.n}`.replace(/^.*\.(?=[^.]*#)/, ''));
  const rank = got.findIndex((g) => c.exp.has(kind === 'control' ? 'sap.' + g : g));
  if (rank < 0 || rank >= K) console.log(`${rank < 0 ? 'X' : rank + 1} | ${c.q} | want ${[...c.exp].join(',')} | got ${got.slice(0, 4).join(' ; ')}`);
}
