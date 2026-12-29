// 임베딩 비용 측정(Node): 문서 임베딩 생성(클래스·멤버 행), 질문 1건 임베딩+결합 시간.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { parseEmbed } from '../../src/domain/embed.ts';
import { expandMembers } from '../../src/domain/memberIndex.ts';
import { buildMemberRecIndex, recommendMembers } from '../../src/domain/memberRecommend.ts';
import { buildIndex, recommend } from '../../src/domain/recommend.ts';
const gz = (p) => JSON.parse(gunzipSync(readFileSync(p)).toString('utf8'));
const b = readFileSync('data/embed-model.bin'), m = parseEmbed(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
const corpus = gz('public/data/v/1.154/intent.json.gz'), rows = expandMembers(gz('public/data/v/1.154/members.json.gz'), gz('public/data/v/1.154/members-ko.json.gz'));
const intents = JSON.parse(readFileSync('public/data/intents.json', 'utf8')).intents;
let t = performance.now(); const c0 = buildIndex(corpus); const tc0 = performance.now() - t;
t = performance.now(); const c1 = buildIndex(corpus, undefined, undefined, undefined, m); const tc1 = performance.now() - t;
t = performance.now(); const m0 = buildMemberRecIndex(rows); const tm0 = performance.now() - t;
t = performance.now(); const m1 = buildMemberRecIndex(rows, undefined, undefined, undefined, m); const tm1 = performance.now() - t;
console.log(`클래스 색인 ${tc0.toFixed(0)}ms → 임베딩 포함 ${tc1.toFixed(0)}ms (+${(tc1 - tc0).toFixed(0)}ms, ${corpus.length}개)`);
console.log(`멤버 색인 ${tm0.toFixed(0)}ms → 임베딩 포함 ${tm1.toFixed(0)}ms (+${(tm1 - tm0).toFixed(0)}ms, ${rows.length}행)`);
const qs = ['날짜를 고르는 달력을 보여주고 싶어요', '표에서 행을 여러 개 선택했을 때 알림을 받고 싶어', '대화상자를 닫을 때 확인 메시지를 띄우려면'];
for (const [name, ci, mi] of [['임베딩 없음', c0, m0], ['임베딩 있음', c1, m1]]) {
  t = performance.now(); for (let i = 0; i < 20; i++) for (const q of qs) recommend(ci, q, intents, 8); const a = (performance.now() - t) / 60;
  t = performance.now(); for (let i = 0; i < 20; i++) for (const q of qs) recommendMembers(mi, q, intents, 8); const bm = (performance.now() - t) / 60;
  console.log(`${name}: 컨트롤 추천 ${a.toFixed(2)}ms/질문, 메서드 추천 ${bm.toFixed(2)}ms/질문`);
}
