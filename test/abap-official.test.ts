import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// "AI 번역(공식 원문)" 표시가 붙는 문장은 출처가 있어야 하고, 검사받은 번역문 그대로여야 한다.
// 문장을 나중에 고치면 표시가 거짓이 되므로 여기서 걸린다.
type Basis = { url: string; en: string; check: { codex: { verdict: string; checkedKo?: string } } };
const FIELDS = ['summary', 'whenToUse', 'diff', 'notes', 'does', 'rows'];

test('ABAP 공식 번역 표시: 출처 URL·원문 인용이 있고 화면 문장이 검사받은 번역과 같다', () => {
  let n = 0;
  for (const f of ['basics', 'tcodes', 'compare']) {
    const doc = JSON.parse(readFileSync(`data/abap/${f}.json`, 'utf8')) as { entries: Record<string, any>[] };
    for (const e of doc.entries) for (const name of FIELDS) {
      const o = e[`${name}Official`];
      if (!o) continue;
      const list: [string, Basis][] = o.url ? [['', o]] : Object.entries(o) as [string, Basis][];
      for (const [i, b] of list) {
        const cur = i === '' ? e[name] : e[name][Number(i)];
        const where = `${f} ${e.id}.${name}${i && `[${i}]`}`;
        assert.match(b.url, /^https:\/\/help\.sap\.com\//, where);
        assert.ok(b.en, where);
        assert.equal(b.check.codex.verdict, 'same', where);
        const ko = b.check.codex.checkedKo;
        if (ko) assert.ok(Array.isArray(cur) ? cur.join(' | ').includes(ko) || `${cur[0]}: ${cur.slice(1).join(' / ')}`.includes(ko) : cur.includes(ko), `${where} 문장이 검사받은 번역과 다름`);
        n++;
      }
    }
  }
  assert.ok(n >= 40, `표시 ${n}개`);
});
