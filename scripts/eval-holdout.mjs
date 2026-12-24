// 개선에 쓰지 않는 평가 세트(data/external/holdout-codex.json)로 컨트롤·메서드 추천을 잰다.
//   node scripts/eval-holdout.mjs [--json 경로] [--publish]
// --publish: 화면에 보이는 수치(recommend-eval-result.json 의 fresh, members 의 fresh2)를 이 세트의 결과로 바꾼다.
//   eval-recommend·eval-member-recommend 의 --json 으로 파일을 다시 쓴 뒤에 실행한다(그 값은 fresh_old 로 남긴다).
// 질문 문장은 일부러 출력하지 않는다. 틀린 질문을 보고 규칙·사전을 고치면 이 세트는 더 이상 새 질문이 아니다.
// 작성 방법: data/external/prompt-C-holdout.md 를 개선 작업과 무관한 다른 AI 에게 빈 폴더에서 실행.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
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

const stat = { control: { n: 0, top1: 0, top3: 0, top8: 0 }, member: { n: 0, top1: 0, top3: 0, top8: 0 } };
let invalid = 0, sapOnly = 0; // sapOnly: 정답이 모두 SAPUI5 전용 클래스라 OpenUI5 자료에는 없는 질문(따로 세고 점수에서 뺌)
for (const c of questions) {
  if (c.answers.every(isSapui5Only)) { sapOnly++; continue; }
  // 1.154 공식 자료에 없는 정답은 버린다. 남는 정답이 없으면 그 질문은 세지 않는다.
  const want = c.answers.filter((a) => (c.kind === 'control' ? names.has(a) : members.has(a)));
  if (!want.length) { invalid++; continue; }
  // 멤버는 같은 이름을 한 줄로 묶어 대표 클래스를 보여 주므로, 기존 멤버 평가와 같이 클래스 끝 이름#멤버로 비교한다.
  const short = (a) => a.slice(a.lastIndexOf('.', a.indexOf('#')) + 1);
  const got = c.kind === 'control'
    ? pipe.cls(c.q, 8).map((r) => r.c.n)
    : pipe.mem(c.q, 8).map((r) => short(`${r.r.c}#${r.r.n}`));
  const exp = new Set(c.kind === 'control' ? want : want.map(short));
  const s = stat[c.kind]; s.n++;
  for (const k of [1, 3, 8]) if (got.slice(0, k).some((g) => exp.has(g))) s['top' + k]++;
}
const pct = (a, b) => `${a}/${b} (${Math.round((a / b) * 100)}%)`;
for (const [k, s] of Object.entries(stat)) console.log(`${k.padEnd(8)} 상위1 ${pct(s.top1, s.n)}  상위3 ${pct(s.top3, s.n)}  상위8 ${pct(s.top8, s.n)}`);
console.log(`정답 이름이 공식 자료에 없어 뺀 질문 ${invalid}개 · SAPUI5 전용 정답이라 뺀 질문 ${sapOnly}개`);
const jo = process.argv.indexOf('--json');
if (jo > 0) writeFileSync(process.argv[jo + 1], JSON.stringify({ minor, at: new Date().toISOString(), ...stat, invalid }, null, 1));
if (process.argv.includes('--publish')) {
  for (const [file, key, s] of [['data/recommend-eval-result.json', 'fresh', stat.control], ['data/recommend-members-eval-result.json', 'fresh2', stat.member]]) {
    const r = JSON.parse(readFileSync(file, 'utf8'));
    r[key + '_old'] ??= r[key];
    r[key] = s;
    r.published = 'data/external/holdout-codex.json';
    writeFileSync(file, JSON.stringify(r, null, 1));
  }
}
