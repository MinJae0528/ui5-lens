// 긴 꼬리 정답이 전체 순위 어디쯤인지 분포만 본다(질문 문장은 출력하지 않는다).
import { fastPipe } from './fastpipe.mjs';
import { P } from '../../src/domain/recommend.ts';
import { tailAll, minor } from './pools.mjs';
const pipe = fastPipe(minor); P.exp = +(process.env.EXP ?? 0);
const rs = tailAll.filter((x) => x.kind === 'control').map((c) => { const g = pipe.cls(c.q, 2000).map((x) => x.c.n); const r = g.findIndex((x) => c.exp.has(x)); return r < 0 ? 99999 : r + 1; });
const b = [1, 3, 5, 10, 20, 50, 100, 300, 99998];
console.log('candidates absent', rs.filter((r) => r === 99999).length, '/', rs.length);
let prev = 0; for (const x of b) { console.log(`<=${x}`, rs.filter((r) => r <= x && r > prev).length); prev = x; }
