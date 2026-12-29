// 시험: 멤버 합성 문장도 그 멤버를 선언한 클래스의 합성 질문으로 보탠다(컨트롤 추천용).
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { recipePrior } from '../../src/domain/hybrid.ts';
import { buildIndex, recommend } from '../../src/domain/recommend.ts';
import { prepareModel, roundModel } from '../../src/domain/recipeModel.ts';
import { holdoutAll, devCodex, minor } from './pools.mjs';
const gz = (p) => JSON.parse(gunzipSync(readFileSync(p)).toString('utf8')), json = (p) => JSON.parse(readFileSync(p, 'utf8'));
const corpus = gz(`public/data/v/${minor}/intent.json.gz`), intents = json('public/data/intents.json').intents, recipes = json('public/data/recipes.json').recipes, syn = json('public/data/rec-syn.json');
const pm = prepareModel(roundModel(json('data/recipe-model.json')));
const priors = new Map(); const prior = (q) => priors.get(q) ?? (priors.set(q, recipePrior(pm, recipes, q)), priors.get(q));
const tune = [...holdoutAll.filter((x) => x.side === 'improve'), ...devCodex].filter((x) => x.kind === 'control'), hold = holdoutAll.filter((x) => x.side === 'hold' && x.kind === 'control');
const ranks = (idx, qs) => qs.map((c) => { const g = recommend(idx, c.q, intents, 8, prior(c.q)).results.map((x) => x.c.n); const r = g.findIndex((x) => c.exp.has(x)); return r < 0 ? 99 : r + 1; });
const t = (rs, k) => rs.filter((r) => r <= k).length;
for (const mode of ['기본', '멤버 문장도 클래스에']) {
  const c = Object.fromEntries(Object.entries(syn.c));
  if (mode !== '기본') for (const [cls, , qs] of syn.m) c[cls] = [...(c[cls] ?? []), ...qs];
  const idx = buildIndex(corpus, c); const a = ranks(idx, tune), h = ranks(idx, hold);
  console.log(mode, '| 튜닝 t1', t(a, 1), 't3', t(a, 3), 't5', t(a, 5), '/', a.length, '| 보류 t1', t(h, 1), 't3', t(h, 3), 't5', t(h, 5), '/', h.length);
}
