// 실험용: rec-pipeline 과 같은 결과를 내되 레시피 prior(느린 분류기 계산)를 질문마다 한 번만 계산해 둔다.
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { recipePrior } from '../../src/domain/hybrid.ts';
import { expandMembers } from '../../src/domain/memberIndex.ts';
import { buildMemberRecIndex, classContext, recommendMembers } from '../../src/domain/memberRecommend.ts';
import { prepareModel, roundModel } from '../../src/domain/recipeModel.ts';
import { parseEmbed } from '../../src/domain/embed.ts';
import { buildIndex, recommend } from '../../src/domain/recommend.ts';
const gz = (p) => JSON.parse(gunzipSync(readFileSync(p)).toString('utf8'));
const json = (p) => JSON.parse(readFileSync(p, 'utf8'));
export function fastPipe(minor, modelPath = 'data/recipe-model.json') {
  const dir = `public/data/v/${minor}`;
  const syn = !process.env.NO_SYN ? json('public/data/rec-syn.json') : null;
  const assoc = process.env.NO_ASSOC ? undefined : json(process.env.ASSOC ?? 'public/data/assoc.json');
  const embPath = process.env.EMB ?? 'data/embed-model.bin';
  const embed = process.env.NO_EMB || !existsSync(embPath) ? undefined : (() => { const b = readFileSync(embPath); return parseEmbed(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); })();
  const clsIdx = buildIndex(gz(`${dir}/intent.json.gz`), syn?.c, undefined, assoc, embed);
  const memIdx = buildMemberRecIndex(expandMembers(gz(`${dir}/members.json.gz`), gz(`${dir}/members-ko.json.gz`)), syn?.m, undefined, assoc, embed);
  const intents = json('public/data/intents.json').intents;
  const recipes = json('public/data/recipes.json').recipes;
  const pm = prepareModel(roundModel(json(modelPath)));
  const priors = new Map();
  const prior = (q) => priors.get(q) ?? (priors.set(q, recipePrior(pm, recipes, q)), priors.get(q));
  return {
    clsIdx, memIdx, intents, prior,
    cls: (q, n) => recommend(clsIdx, q, intents, n, prior(q)).results,
    mem: (q, n) => recommendMembers(memIdx, q, intents, n, { prior: prior(q), classes: classContext(clsIdx, q, intents, prior(q)) }).results,
  };
}
