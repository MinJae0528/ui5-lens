// (e) 기계 대조: 한국어 문장 안의 영어 이름·기본값·deprecated 표시를 공식 근거 텍스트와 문자열로 대조한다. 모델을 쓰지 않는다.
import { readFileSync, writeFileSync } from 'node:fs';
const RUN = process.env.LOCALAPPDATA.split(String.fromCharCode(92)).join('/') + '/ui5-lens-cache/cross-check-run2/';
const items = JSON.parse(readFileSync(RUN + 'items.json', 'utf8')); const evidence = JSON.parse(readFileSync(RUN + 'evidence.json', 'utf8'));
const SKIP = new Set(['true', 'false', 'null', 'undefined', 'ui5', 'abap', 'sap', 'api', 'html', 'css', 'json', 'url', 'xml', 'dom', 'id', 'rtl', 'ltr', 'sql', 'gui', 'bapi', 'cds', 'odata', 'mvc', 'tcode', 'se80', 'se38', 'se11', 'se16']);
const flags = []; let checked = 0;
for (const it of items) {
  if (!['ko', 'recipes', 'concepts'].includes(it.cat) || it.kind === 'code') continue;
  const evText = it.ev.map((e) => evidence[e]?.text ?? '').join(' \n ').toLowerCase();
  if (!evText) continue; checked++;
  const missing = [...new Set((it.text.match(/[A-Za-z][A-Za-z0-9_]{2,}(?:\.[A-Za-z][A-Za-z0-9_]*)*/g) ?? []))].filter((t) => !SKIP.has(t.toLowerCase()) && !evText.includes(t.toLowerCase()));
  const problems = [];
  if (missing.length) problems.push({ type: 'name-not-in-official', tokens: missing });
  const dm = /기본(?:값)?(?:은|는|:)?\s*[`'"]?([A-Za-z0-9_.-]+)[`'"]?/.exec(it.text);
  if (dm) { const own = it.ev.map((e) => /Default value: ("?[^."]*"?)\./.exec(evidence[e]?.text ?? '')?.[1]).find(Boolean); const v = dm[1].toLowerCase();
    if (own !== undefined && own.replace(/"/g, '').toLowerCase() !== v && !/기본(?:값)?\s*[은는]?\s*(?:빈|없|비어)/.test(it.text)) problems.push({ type: 'default-differs', korean: dm[1], official: own }); }
  if (/deprecated|더 이상 쓰지|사용하지 않/i.test(it.text) && !/deprecated/i.test(evText)) problems.push({ type: 'says-deprecated-official-not' });
  if (problems.length) flags.push({ id: it.id, cat: it.cat, status1: it.status1, text: it.text, problems });
}
writeFileSync(new URL('./results/machine-check.json', import.meta.url), JSON.stringify({ checkedSentences: checked, flagged: flags.length, byType: flags.flatMap((f) => f.problems).reduce((a, p) => (a[p.type] = (a[p.type] || 0) + 1, a), {}), flags }, null, 1));
console.log(checked, 'checked,', flags.length, 'flagged', flags.flatMap((f) => f.problems).reduce((a, p) => (a[p.type] = (a[p.type] || 0) + 1, a), {}));
console.log(flags.slice(0, 6).map((f) => f.text + ' => ' + JSON.stringify(f.problems)).join('\n'));
