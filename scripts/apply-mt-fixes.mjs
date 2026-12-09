// 자동 번역 표본(data/mt/ko.jsonl)에서 두 모델이 모두 "틀림"으로 판정하고, 두 모델의 고친 문장이 같으며,
// 인용이 공식 영어 원문에 있는 줄만 그 고친 문장으로 바꾼다. 다시 돌려도 같은 결과(이미 바꾼 줄은 건너뜀).
// 사용: node scripts/apply-mt-fixes.mjs [--dry]
// 기록: docs/cross-check/results/mt-fixes.json (바꾸기 전 줄 포함, 복구 가능)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
const DRY = process.argv.includes('--dry');
const REVIEW = 'docs/cross-check/results/mt-sample/ko.review.json';
const LEDGER = 'docs/cross-check/results/mt-fixes.json';
const FILE = 'data/mt/ko.jsonl';
const OFFICIAL = /^https:\/\/(ui5\.sap\.com|sapui5\.hana\.ondemand\.com|help\.sap\.com)\//;
const norm = (s) => String(s ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();
const rf = JSON.parse(readFileSync(REVIEW, 'utf8'));
const ledger = existsSync(LEDGER) ? JSON.parse(readFileSync(LEDGER, 'utf8')) : { rule: '', fixes: [] };
const done = new Map(ledger.fixes.map((f) => [f.key, f]));
const lines = readFileSync(FILE, 'utf8').split('\n');
let applied = 0; const skipped = [];
for (const [k, it] of Object.entries(rf.items)) {
  if (it.status !== 'needs-check') continue;
  const wrong = Object.entries(it.reviews).filter(([, r]) => r.verdict === 'wrong');
  if (wrong.length < 2) continue;
  const fixes = new Set(wrong.map(([, r]) => norm(r.fix).replace(/\s+(?=[을를은는이가와과의])/g, '')));
  const okQuote = wrong.every(([, r]) => r.evidenceFound && OFFICIAL.test(r.url ?? ''));
  if (!okQuote) { skipped.push([k, '인용 확인 안 됨']); continue; }
  // 두 모델의 고친 문장이 띄어쓰기 차이만 있을 때 같은 것으로 본다. 다르면 Codex 문장을 쓰지 않고 건너뜀
  if (fixes.size !== 1) { skipped.push([k, '두 모델의 고친 문장이 다름']); continue; }
  const idx = lines.findIndex((l) => l.startsWith(`{"k":"${k}"`));
  if (idx < 0) { skipped.push([k, '줄을 못 찾음']); continue; }
  const row = JSON.parse(lines[idx]);
  if (row.t !== it.text) { skipped.push([k, '이미 바뀌었거나 리뷰한 문장과 다름']); continue; }
  const after = wrong.find(([m]) => m === 'codex')?.[1].fix ?? wrong[0][1].fix;
  lines[idx] = JSON.stringify({ ...row, t: after });
  const english = it.english;
  done.set(k, { key: k, before: row.t, after, en: english, url: wrong[0][1].url, wrongBy: wrong.map(([m]) => m), appliedOn: new Date().toLocaleDateString('sv-SE') });
  const { text, textHash, status, statusReason, reviews, ...rest } = it;
  rf.items[k] = { text: after, textHash: createHash('sha1').update(after).digest('hex').slice(0, 12), ...rest, reviews: {}, status: 'ai-translation', statusReason: '두 모델이 틀림으로 판정해 고친 문장으로 교체함. 새 문장은 아직 교차 검증 전', replacedFrom: { text, textHash, status, statusReason, reviews } };
  applied++;
}
if (!DRY) {
  writeFileSync(FILE, lines.join('\n'));
  writeFileSync(LEDGER, JSON.stringify({ rule: '두 모델 모두 틀림 + 두 모델의 고친 문장이 같음 + 인용이 공식 영어 원문에 있음 → 그 문장으로 교체. scripts/apply-mt-fixes.mjs', fixes: [...done.values()] }, null, 1) + '\n');
}
console.log(`이번에 교체 ${applied}건 (누적 ${done.size}건)`, skipped, DRY ? '(--dry)' : '');
