// 보류용 정답이 개선용·dev 정답과 겹치는지(내가 노출된 항목인지), 합성 질문 대상인지만 센다. 질문 문장은 출력하지 않는다.
import { fastPipe } from './fastpipe.mjs';
import { holdoutAll, devCodex, minor } from './pools.mjs';
import { ranks } from './report.mjs';
process.env.NO_SYN = '1'; const before = fastPipe(minor); delete process.env.NO_SYN; const after = fastPipe(minor);
const seen = { control: new Set(), member: new Set() };
for (const q of [...holdoutAll.filter((x) => x.side === 'improve'), ...devCodex]) for (const a of q.exp) seen[q.kind].add(a);
const covC = new Set(after.clsIdx.synOf.map((i) => after.clsIdx.docs[i].c.n));
const covM = new Set(after.memIdx.synOf.map((i) => { const r = after.memIdx.docs[i].r; return `${r.c}#${r.n}`.replace(/^.*\.(?=[^.]*#)/, ''); }));
const sc = (p, s, kind) => { const rs = ranks(p, s, kind); return `n=${rs.length} t1 ${rs.filter((r) => r <= 1).length} t3 ${rs.filter((r) => r <= 3).length} t5 ${rs.filter((r) => r <= 5).length}`; };
for (const kind of ['control', 'member']) {
  const hold = holdoutAll.filter((x) => x.side === 'hold' && x.kind === kind), cov = kind === 'control' ? covC : covM;
  const groups = [['보류 정답 중 개선용·dev 에도 나온 것', hold.filter((x) => [...x.exp].some((a) => seen[kind].has(a)))], ['보류 정답이 처음 보는 것', hold.filter((x) => ![...x.exp].some((a) => seen[kind].has(a)))], ['합성 질문 대상', hold.filter((x) => [...x.exp].some((a) => cov.has(a)))], ['합성 질문 대상 아님', hold.filter((x) => ![...x.exp].some((a) => cov.has(a)))]];
  for (const [name, s] of groups) console.log(kind.padEnd(8), name.padEnd(28), '전', sc(before, s, kind), '| 후', sc(after, s, kind));
}
