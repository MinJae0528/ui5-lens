// 두 모델이 모두 "틀림"으로 판정했지만 apply-official-fixes.mjs 가 문장 하나로 못 바꾸는 칸(표의 행, 코드 예시)을
// 공식 원문 인용에 맞춰 손으로 고친 것을 적용한다. 다시 돌려도 같은 결과(이미 바꿨으면 건너뜀). 사용: node scripts/apply-structured-fixes.mjs [--dry]
// 고친 내용·근거 인용·바꾸기 전 값은 docs/cross-check/results/structured-fixes.json 에 남는다(복구 가능).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
const DRY = process.argv.includes('--dry');
const LEDGER = 'docs/cross-check/results/structured-fixes.json';
const sha = (s) => createHash('sha1').update(s).digest('hex').slice(0, 12);
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const indentOf = (p) => readFileSync(p, 'utf8').match(/^[{[]\r?\n( +)/)?.[1].length ?? 2;
const save = (p, o) => writeFileSync(p, JSON.stringify(o, null, indentOf(p)) + '\n');

const FIXES = [
  { cat: 'abap-compare', target: 'data/abap/compare.json', reviewFile: 'docs/cross-check/results/abap-compare/compare.review.json', id: 'domain-vs-data-element', row: 1, field: 'domain-vs-data-element.rows[1]',
    after: ['관계', '하나의 Domain 을 여러 Data Element 가 쓸 수 있음', 'Data Element 는 Domain 을 꼭 쓰지 않아도 됨'],
    en: 'A domain can be used by any number of data elements. A data element does not need to use a domain.', url: 'https://help.sap.com/docs/abap-cloud/abap-keyword/ddic-data-types' },
  { cat: 'abap-compare', target: 'data/abap/compare.json', reviewFile: 'docs/cross-check/results/abap-compare/compare.review.json', id: 'domain-vs-data-element', row: 3, field: 'domain-vs-data-element.rows[3]',
    after: ['프로그램에서', 'TYPE 으로 직접 쓰지 않음', 'TYPE 으로 쓰되, 그렇게 선언한 ABAP 데이터 객체는 Data Element 의 의미 속성을 무시함'],
    en: 'ABAP data objects declared with reference to a data element ignore the semantic properties of the data element.', url: 'https://help.sap.com/docs/abap-cloud/abap-keyword/ddic-semantic-properties-of-data-elements' },
  { cat: 'concepts', target: 'data/ui5/concepts.json', reviewFile: 'docs/cross-check/results/concepts/concepts.review.json', id: 'filter', code: 1, field: 'filter.code[1]',
    replace: [['// Filter, FilterOperator, Sorter 는', '// Filter, FilterOperator, FilterType, Sorter 는'], ['.filter(aFilters);', '.filter(aFilters, FilterType.Application);']],
    en: 'When calling filter(), make sure to always pass the filter type explicitly: FilterType.Application - for regular application filters (static filter values)', url: 'https://ui5.sap.com/1.154.0/docs/topics/ec79a5d5918f4f7f9cbc2150e66778cc.html' },
];
const ledger = existsSync(LEDGER) ? readJson(LEDGER) : { rule: '', fixes: [] };
const byKey = new Map(ledger.fixes.map((f) => [f.field, f]));
const cache = new Map(); const load = (p) => cache.get(p) ?? cache.set(p, readJson(p)).get(p);
let applied = 0; const notes = [];
for (const f of FIXES) {
  const data = load(f.target); const e = data.entries.find((x) => x.id === f.id);
  const rf = load(f.reviewFile); const it = rf.items[f.field];
  let before, after, newText;
  if (f.row !== undefined) {
    const heads = e.heads ?? ['A', 'B']; const fmt = (r) => `${r[0]}: ${heads[0]} = ${r[1]} / ${heads[1]} = ${r[2]}`;
    before = e.rows[f.row]; after = f.after;
    if (JSON.stringify(before) === JSON.stringify(after)) { notes.push(`${f.field}: 이미 적용됨`); continue; }
    if (!it || it.text !== fmt(before)) { notes.push(`${f.field}: 데이터가 리뷰한 문장과 다름 → 건너뜀`); continue; }
    e.rows[f.row] = after; newText = fmt(after);
  } else {
    const c = e.code[f.code]; before = c.text; after = before;
    for (const [a, b] of f.replace) after = after.replace(a, b);
    if (after === before) { notes.push(`${f.field}: 이미 적용됨 또는 바꿀 곳을 못 찾음`); continue; }
    if (!it || it.text !== `${c.label}\n${before}`) { notes.push(`${f.field}: 데이터가 리뷰한 문장과 다름 → 건너뜀`); continue; }
    c.text = after; newText = `${c.label}\n${after}`;
  }
  const { text, textHash, status, statusReason, reviews, ...rest } = it;
  rf.items[f.field] = { text: newText, textHash: sha(newText), ...rest, reviews: {}, status: 'ai-translation', statusReason: '두 모델이 틀림으로 판정(인용이 공식 원문에 있음)해 공식 원문에 맞춰 고침. 새 문장은 아직 교차 검증 전', officialFix: { en: f.en, url: f.url }, replacedFrom: { text, textHash, status, statusReason, reviews } };
  byKey.set(f.field, { cat: f.cat, target: f.target, field: f.field, before, after, en: f.en, url: f.url, appliedOn: new Date().toLocaleDateString('sv-SE') });
  applied++;
}
if (!DRY) {
  for (const f of FIXES) { save(f.target, load(f.target)); save(f.reviewFile, load(f.reviewFile)); }
  writeFileSync(LEDGER, JSON.stringify({ rule: '틀림 2개 모델 + 인용이 공식 원문에 있음 + 칸이 표의 행·코드라 apply-official-fixes.mjs 로 못 바꾸는 것을 공식 원문에 맞춰 고침. scripts/apply-structured-fixes.mjs', fixes: [...byKey.values()] }, null, 1) + '\n');
}
console.log(`이번에 ${applied}건 고침`, notes, DRY ? '(--dry)' : '');
