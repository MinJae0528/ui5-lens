// 추천 정확도를 "개선용"과 "보류용"으로 나눠 잰다(상위 1·3·5·8).
//   node scripts/eval-split.mjs [--fails] [--json 경로]
// 평가 질문 = holdout-codex.json 전체. splitOf(질문) 이 dev 이면 개선용, test 이면 보류용(누가 열어도 같은 분할).
// 개선용 실패 사례만 --fails 로 보여 준다. 보류용 질문은 어떤 경우에도 출력하지 않는다(보고 고치면 보류가 아니다).
// 개선은 보류용 점수가 오르거나 같을 때만 인정한다. 먼저 npm run build:data.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { splitOf } from '../src/domain/evalSet.ts';
import { expandMembers } from '../src/domain/memberIndex.ts';
import { recPipeline } from './rec-pipeline.mjs';
import { isSapui5Only } from './sapui5-only.mjs';

const minor = '1.154';
const gz = (p) => JSON.parse(gunzipSync(readFileSync(p)).toString('utf8'));
const corpus = gz(`public/data/v/${minor}/intent.json.gz`);
const rows = expandMembers(gz(`public/data/v/${minor}/members.json.gz`));
const pipe = recPipeline(minor);
const names = new Set(corpus.map((c) => c.n));
const members = new Set(rows.filter((r) => r.k === 'm' || r.k === 'e').map((r) => `${r.c}#${r.n}`));
const { questions } = JSON.parse(readFileSync('data/external/holdout-codex.json', 'utf8'));
const short = (a) => a.slice(a.lastIndexOf('.', a.indexOf('#')) + 1);
const KS = [1, 3, 5, 8];
const mk = () => ({ n: 0, top1: 0, top3: 0, top5: 0, top8: 0 });
const stat = { improve: { control: mk(), member: mk() }, hold: { control: mk(), member: mk() } };
const fails = [];
let sapOnly = 0; // 정답이 모두 SAPUI5 전용 클래스라 OpenUI5 자료에는 없는 질문(점수에서 뺌)
for (const c of questions) {
  if (c.answers.every(isSapui5Only)) { sapOnly++; continue; }
  const want = c.answers.filter((a) => (c.kind === 'control' ? names.has(a) : members.has(a)));
  if (!want.length) continue;
  const side = splitOf(c.q) === 'dev' ? 'improve' : 'hold';
  const got = c.kind === 'control' ? pipe.cls(c.q, 8).map((r) => r.c.n) : pipe.mem(c.q, 8).map((r) => short(`${r.r.c}#${r.r.n}`));
  const exp = new Set(c.kind === 'control' ? want : want.map(short));
  const s = stat[side][c.kind]; s.n++;
  for (const k of KS) if (got.slice(0, k).some((g) => exp.has(g))) s['top' + k]++;
  if (side === 'improve' && !got.slice(0, 5).some((g) => exp.has(g))) fails.push({ kind: c.kind, q: c.q, want: [...exp], got: got.slice(0, 5) });
}
const pct = (a, b) => `${String(a).padStart(3)}/${b} ${String(Math.round((a / b) * 100)).padStart(3)}%`;
for (const side of ['improve', 'hold']) for (const [k, s] of Object.entries(stat[side])) console.log(`${side.padEnd(8)}${k.padEnd(8)} n=${String(s.n).padEnd(4)}` + KS.map((x) => `상위${x} ${pct(s['top' + x], s.n)}`).join('  '));
console.log(`SAPUI5 전용 정답이라 뺀 질문 ${sapOnly}개`);
if (process.argv.includes('--fails')) for (const f of fails) console.log(`[${f.kind}] ${f.q}\n   정답 ${f.want.join(', ')}\n   결과 ${f.got.join(', ')}`);
const jo = process.argv.indexOf('--json');
if (jo > 0) writeFileSync(jo + 1 && process.argv[jo + 1], JSON.stringify({ minor, at: new Date().toISOString(), ...stat, sapui5Only: sapOnly }, null, 1));
