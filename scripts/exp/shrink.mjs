// 추천 모델 파일(recipe-model.v2.json)을 줄이는 방법 시험: 가중치 자릿수 줄이기·아주 작은 가중치 버리기. 크기(브로틀리)와 점수를 같이 본다.
import { readFileSync, writeFileSync } from 'node:fs';
import { brotliCompressSync } from 'node:zlib';
import { packModel } from '../../src/domain/recipeModel.ts';
import { fastPipe } from './fastpipe.mjs';
import { holdoutAll, devCodex, minor } from './pools.mjs';
import { ranks } from './report.mjs';
const base = JSON.parse(readFileSync('data/recipe-model.json', 'utf8'));
const variant = (dec, minW) => {
  const q = (x) => +x.toFixed(dec);
  const vec = (v) => v.filter(([, w]) => w >= minW).map(([i, w]) => [i, q(w)]).filter(([, w]) => w > 0);
  return { ...base, idf: base.idf.map(q), classes: base.classes.map((c) => ({ id: c.id, centroid: vec(c.centroid), samples: c.samples.map(vec).filter((s) => s.length) })) };
};
const size = (m) => brotliCompressSync(Buffer.from(JSON.stringify(packModel(m)))).length;
const tune = [...holdoutAll.filter((x) => x.side === 'improve'), ...devCodex], hold = holdoutAll.filter((x) => x.side === 'hold');
const sc = (rs) => `t3 ${rs.filter((r) => r <= 3).length}/${rs.length} t5 ${rs.filter((r) => r <= 5).length}`;
console.log('현재', size(base));
for (const [dec, minW] of [[3, 0], [2, 0], [2, 0.03], [2, 0.05], [2, 0.08], [1, 0.1]]) {
  const m = variant(dec, minW); writeFileSync('scripts/exp/.model-var.json', JSON.stringify(m));
  const pipe = fastPipe(minor, 'scripts/exp/.model-var.json');
  console.log(`소수 ${dec}자리, ${minW} 미만 버림 | 브로틀리 ${size(m)}`, '| 튜닝 control', sc(ranks(pipe, tune, 'control')), 'member', sc(ranks(pipe, tune, 'member')), '| 보류 control', sc(ranks(pipe, hold, 'control')), 'member', sc(ranks(pipe, hold, 'member')));
}
