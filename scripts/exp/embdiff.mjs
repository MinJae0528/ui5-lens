// 튜닝 풀(improve+dev)에서 임베딩 결합으로 정답 순위가 5위 밖으로 밀린 질문과 새로 앞선 후보를 본다(보류·긴 꼬리는 열지 않는다).
import { fastPipe } from './fastpipe.mjs';
import { P } from '../../src/domain/recommend.ts';
import { holdoutAll, devCodex, minor } from './pools.mjs';
const pipe = fastPipe(minor);
const tune = [...holdoutAll.filter((x) => x.side === 'improve'), ...devCodex].filter((x) => x.kind === 'control');
const rank = (c) => { const g = pipe.cls(c.q, 10).map((x) => x.c.n); return [g, g.findIndex((x) => c.exp.has(x)) + 1 || 99]; };
const w = +(process.env.EMBW ?? 1);
for (const c of tune) { P.emb = 0; const [, r0] = rank(c); P.emb = w; const [g1, r1] = rank(c); if (r0 <= 5 && r1 > 5) console.log(c.q, '|', [...c.exp][0], r0, '→', r1, '| 상위:', g1.slice(0, 3).join(', ')); }
