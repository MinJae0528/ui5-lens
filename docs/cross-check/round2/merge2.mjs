// 2차 결과 합치기: 모델 인용을 근거 원문에서 문자열로 찾아 기계 검증하고, 문장별 판정과 1차 판정을 나란히 놓는다.
import { readFileSync, readdirSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
const RUN = process.env.LOCALAPPDATA.split(String.fromCharCode(92)).join('/') + '/ui5-lens-cache/cross-check-run2/';
const J = (p) => JSON.parse(readFileSync(p, 'utf8'));
const items = new Map(J(RUN + 'items.json').map((i) => [i.id, i])); const evidence = J(RUN + 'evidence.json');
const norm = (s) => String(s ?? '').toLowerCase().replace(/[\u2018\u2019\u201c\u201d]/g, "'").replace(/[\u2010-\u2015]/g, '-').replace(/\s+/g, ' ').trim();
const evN = {}; const getN = (k) => (evN[k] ??= norm(evidence[k]?.text));
const MODELS = ['claude', 'codex'];
const per = new Map(); // itemId -> {claude, codex}
const claimStats = { total: 0, quoteOk: 0, quoteBad: 0, tooLong: 0 };
for (const m of MODELS) {
  const dir = RUN + 'out/' + m + '/'; if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir)) {
    const j = J(dir + f);
    for (const r of j.results) {
      if (!r.itemId) continue;
      const claims = (r.claims ?? []).map((c) => {
        let qv = null; // 인용 검증: true=원문에서 찾음, false=못 찾음/길이 위반, null=인용 없음
        if (c.quote) { const q = norm(c.quote); const okLen = q.length >= 8 && q.length <= 260; const found = c.evidenceKey ? getN(c.evidenceKey).includes(q) : false; qv = okLen && found;
          claimStats.total++; if (!okLen) claimStats.tooLong++; if (qv) claimStats.quoteOk++; else claimStats.quoteBad++; }
        const label = c.label === 'supported' ? 'supported' : c.label === 'contradicted' ? 'contradicted' : 'not_stated';
        return { claim: c.claim, label, quote: c.quote, quoteVerified: qv, evidenceKey: c.evidenceKey };
      });
      let verdict;
      if (!claims.length) verdict = 'unverifiable';
      else if (claims.some((c) => c.label === 'contradicted' && c.quoteVerified)) verdict = 'error';
      else if (claims.every((c) => c.label === 'supported' && c.quoteVerified)) verdict = 'ok';
      else if (claims.some((c) => c.label === 'contradicted')) verdict = 'error-unverified-quote';
      else if (claims.some((c) => c.label === 'supported' && !c.quoteVerified)) verdict = 'ok-unverified-quote';
      else verdict = 'unverifiable';
      (per.get(r.itemId) ?? per.set(r.itemId, {}).get(r.itemId))[m] = { verdict, modelOverall: r.overall, claims, note: r.note };
    }
  }
}
const rows = [...per.entries()].map(([id, v]) => { const it = items.get(id); return { id, cat: it.cat, target: it.target, field: it.field, text: it.text, status1: it.status1, verdict1: Object.fromEntries(Object.entries(it.rev1).map(([k, x]) => [k, x.verdict])), claude2: v.claude ?? null, codex2: v.codex ?? null }; });
const key = (r) => `${r.claude2?.verdict ?? '-'}|${r.codex2?.verdict ?? '-'}`;
const matrix = {}; for (const r of rows) matrix[key(r)] = (matrix[key(r)] || 0) + 1;
const byCat = {}; for (const r of rows) { const c = (byCat[r.cat] ??= { judged: 0, bothModels: 0, errorAny: 0, errorBoth: 0, okBoth: 0, status1: {} }); c.judged++; if (r.claude2 && r.codex2) c.bothModels++;
  const e = [r.claude2, r.codex2].filter((x) => x?.verdict === 'error').length; if (e) c.errorAny++; if (e === 2) c.errorBoth++; if (r.claude2?.verdict === 'ok' && r.codex2?.verdict === 'ok') c.okBoth++; c.status1[r.status1] = (c.status1[r.status1] || 0) + 1; }
const errors = rows.filter((r) => [r.claude2, r.codex2].some((x) => x?.verdict === 'error'));
mkdirSync(new URL('./results/', import.meta.url), { recursive: true });
writeFileSync(new URL('./results/summary.json', import.meta.url), JSON.stringify({ generatedAt: new Date().toISOString(), judgedItems: rows.length, claimStats, matrix, byCat }, null, 1));
writeFileSync(new URL('./results/new-errors.json', import.meta.url), JSON.stringify(errors, null, 1));
writeFileSync(RUN + 'rows.json', JSON.stringify(rows));
console.log(JSON.stringify({ judged: rows.length, claimStats, matrix, byCat }, null, 1));
