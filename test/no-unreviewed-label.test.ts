import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// 화면에 보이는 문구와 그 원본 자료에 "사람이 검토하지 않음" 계열 문구가 없어야 한다.
const OLD = /사람이 검토하지|사람 검토 안 함|사람 검토 아님|미검토|검토하지 않은 AI|사람 검토 전/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

test('src 와 data 에 옛 “사람이 검토하지 않음” 계열 문구가 없다', () => {
  const hits = [...files('src'), ...files('data')]
    .filter((f) => /\.(tsx?|css|json|txt)$/.test(f))
    .filter((f) => OLD.test(readFileSync(f, 'utf8')));
  assert.deepEqual(hits, []);
});

test('검토 완료 표시는 그대로 있다', () => {
  assert.ok(readFileSync('src/ui.tsx', 'utf8').includes('한국어 · 사람 검토 완료'));
  assert.ok(readFileSync('src/detail/Overview.tsx', 'utf8').includes('사람 검토 완료'));
});
