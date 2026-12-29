// 긴 꼬리 평가 세트 검증·고정: 정답이 1.154 공식 API 에 실제로 있는지 자동 확인하고 data/external/tail-codex.json 으로 저장한다.
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expandMembers } from '../../src/domain/memberIndex.ts';
const gz = (p) => JSON.parse(gunzipSync(readFileSync(p)).toString('utf8'));
const names = new Set(gz('public/data/v/1.154/intent.json.gz').map((c) => c.n));
const mem = new Set(expandMembers(gz('public/data/v/1.154/members.json.gz')).filter((r) => r.k === 'm' || r.k === 'e').map((r) => `${r.c}#${r.n}`));
const out = JSON.parse(readFileSync('data/external/tail-work/output.json', 'utf8')).questions;
const input = JSON.parse(readFileSync('data/external/tail-work/input.json', 'utf8'));
const given = new Set([...input.cls.map((x) => x.n), ...input.mem.map((x) => x.n)]);
const kept = []; let dropQ = 0, dropA = 0;
for (const x of out) {
  const ok = x.answers.filter((a) => (x.kind === 'control' ? names.has(a) : mem.has(a)));
  dropA += x.answers.length - ok.length;
  if (!ok.length || !ok.some((a) => given.has(a))) { dropQ++; continue; }
  kept.push({ q: x.q, answers: ok, kind: x.kind });
}
const n = (k) => kept.filter((x) => x.kind === k).length;
console.log('출제', out.length, '유지', kept.length, 'control', n('control'), 'member', n('member'), '제거 질문', dropQ, '제거 정답', dropA);
writeFileSync('data/external/tail-codex.json', JSON.stringify({
  note: '긴 꼬리 평가 전용(학습·튜닝 금지). 합성 질문이 달리지 않았고 기존 평가·학습 정답에도 없는 클래스·멤버만 대상으로, 공식 JSDoc 설명(영어)만 보고 Codex(gpt-6.3-astra, effort high, Orca 작업자)가 한국어 질문을 썼다. 질문 내용은 튜닝에 쓰지 않았다. 정답 존재는 scripts/exp/tailverify.mjs 가 1.154 공식 데이터로 자동 검증했다. 입력 표본은 scripts/exp/tailpool.mjs(이름 해시 순 결정적 표본).',
  questions: kept,
}, null, 1));
