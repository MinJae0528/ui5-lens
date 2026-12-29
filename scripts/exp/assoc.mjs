// 연관 사전 학습 시험용(변형 옵션). 배포용은 build-data.mjs 가 src/domain/assoc.ts 로 만든다.
// 사용: node scripts/exp/assoc.mjs [--min 3] [--top 4] [--minp 0.2] [--out scripts/exp/.assoc.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { assocPairs, learnAssoc } from '../../src/domain/assoc.ts';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const gz = (p) => JSON.parse(gunzipSync(readFileSync(p)).toString('utf8'));
const dir = 'public/data/v/1.154', out = arg('--out', 'scripts/exp/.assoc.json');
const pairs = assocPairs(gz(`${dir}/intent.json.gz`), gz(`${dir}/members.json.gz`), gz(`${dir}/members-ko.json.gz`));
const dict = learnAssoc(pairs, { min: +arg('--min', 3), top: +arg('--top', 4), minP: +arg('--minp', 0.2) });
writeFileSync(out, JSON.stringify(dict));
console.log('pairs', pairs.length, 'dict grams', Object.keys(dict).length, 'bytes', readFileSync(out).length);
