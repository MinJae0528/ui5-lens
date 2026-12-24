import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { findBlock, type LibBlock } from '../src/domain/libPack.ts';
// @ts-expect-error 빌드 스크립트(.mjs)를 시험에서 직접 쓴다
import { BLOCK_RAW, packLib, verifyPack } from '../scripts/lib-pack.mjs';

const doc = (name: string, pad = 0) => ({ name, description: 'x'.repeat(pad), methods: [] });

test('findBlock: 이름이 든 블록(첫 이름 이하 중 마지막)을 이진 탐색으로 찾는다', () => {
  const b: LibBlock[] = [['sap.a.A', 0, 10], ['sap.a.M', 10, 10], ['sap.b.Z', 20, 10]];
  assert.equal(findBlock(b, 'sap.a.A')?.[1], 0);
  assert.equal(findBlock(b, 'sap.a.B')?.[1], 0);
  assert.equal(findBlock(b, 'sap.a.M')?.[1], 10);
  assert.equal(findBlock(b, 'sap.z.Q')?.[1], 20);
  assert.equal(findBlock(b, 'aaa'), null); // 첫 블록보다 앞선 이름
  assert.equal(findBlock([], 'x'), null);
});

test('packLib: 여러 블록으로 나뉘고, 모든 클래스가 블록 범위만으로 원본과 똑같이 풀린다', () => {
  const docs = Array.from({ length: 40 }, (_, i) => doc(`sap.m.C${String(i).padStart(2, '0')}`, BLOCK_RAW / 8)).reverse(); // 일부러 거꾸로
  const { buf, blocks } = packLib(docs);
  assert.ok(blocks.length > 3);
  assert.deepEqual(blocks.map((b: LibBlock) => b[0]), [...blocks.map((b: LibBlock) => b[0])].sort());
  verifyPack(docs, buf, blocks, 'test'); // 어긋나면 throw
  const blk = findBlock(blocks, 'sap.m.C17')!;
  const got = JSON.parse(gunzipSync(buf.subarray(blk[1], blk[1] + blk[2])).toString('utf8'));
  assert.ok(got.some((d: { name: string }) => d.name === 'sap.m.C17'));
  assert.ok(blk[2] < buf.length / 2); // 한 블록은 전체의 절반보다 작다
  // 이어 붙인 전체도 올바른 gzip(여러 멤버)이다
  assert.ok(gunzipSync(buf).length > 0);
});

test('verifyPack: 블록이 원본과 다르면 빌드를 멈춘다', () => {
  const docs = [doc('sap.m.A'), doc('sap.m.B')];
  const { buf, blocks } = packLib(docs);
  assert.throws(() => verifyPack([doc('sap.m.A'), { ...doc('sap.m.B'), description: '다름' }], buf, blocks, 't'));
});
