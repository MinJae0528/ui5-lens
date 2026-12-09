// 최신 교차 검증 결과(리뷰 파일)를 가져와 docs/cross-check/results 에 합친다. 다시 돌려도 같은 결과.
//
// 사용: node scripts/refresh-reviews.mjs --from <최신 결과 폴더>   (예: ../auk/docs/cross-check/results)
//       node scripts/refresh-reviews.mjs --from <폴더> --dry
//
// 규칙: 문장별로 가져온 쪽을 쓰되, 이 저장소에서 이미 공식 원문 번역으로 교체한 문장(status ai-translation)은
// 문장이 바뀌었으므로 지금 것을 그대로 둔다. 가져온 문장이 데이터와 다르면 건너뛰고 알린다.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';

const args = process.argv.slice(2);
const from = args[args.indexOf('--from') + 1];
const DRY = args.includes('--dry');
if (!from || from.startsWith('--')) { console.error('--from <최신 결과 폴더> 가 필요합니다'); process.exit(1); }
const SRC = from.replaceAll('\\', '/').replace(/\/?$/, '/');
const DST = 'docs/cross-check/results/';
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const indentOf = (p) => readFileSync(p, 'utf8').match(/^[{[]\r?\n( +)/)?.[1].length ?? 2;

const counts = {}; let changedFiles = 0;
for (const d of readdirSync(DST, { withFileTypes: true }).filter((x) => x.isDirectory())) {
  for (const f of readdirSync(DST + d.name).filter((x) => x.endsWith('.review.json'))) {
    const dst = DST + d.name + '/' + f; const src = SRC + d.name + '/' + f;
    if (!existsSync(src)) { console.log('가져올 파일 없음', src); continue; }
    const a = readJson(src); const o = readJson(dst);
    let changed = false;
    for (const [k, it] of Object.entries(o.items)) {
      if (it.status === 'ai-translation') { counts['유지(ai-translation)'] = (counts['유지(ai-translation)'] ?? 0) + 1; continue; }
      const n = a.items[k];
      if (!n) { counts['가져올 문장 없음'] = (counts['가져올 문장 없음'] ?? 0) + 1; continue; }
      if (n.text !== it.text) { counts['문장이 달라 건너뜀'] = (counts['문장이 달라 건너뜀'] ?? 0) + 1; console.log('건너뜀(문장 다름)', d.name, f, k); continue; }
      // 재확인 판정(codex-recheck)은 이 저장소에서 덧붙인 것이라 가져온 쪽에 없어도 지우지 않는다
      if (it.reviews?.['codex-recheck']) n.reviews = { ...n.reviews, 'codex-recheck': it.reviews['codex-recheck'] };
      if (JSON.stringify(n) !== JSON.stringify(it)) { o.items[k] = n; changed = true; }
    }
    if (a.generatedAt) o.generatedAt = o.generatedAt && o.generatedAt > a.generatedAt ? o.generatedAt : a.generatedAt;
    if (changed) { changedFiles++; if (!DRY) writeFileSync(dst, JSON.stringify(o, null, indentOf(dst)) + '\n'); }
  }
}
console.log(`리뷰 파일 ${changedFiles}개 갱신${DRY ? ' (--dry)' : ''}`, counts);
