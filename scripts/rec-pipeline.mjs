// 평가 스크립트용: 화면(useRec·useMemberRec)과 같은 순서로 컨트롤·멤버 추천을 계산한다. 먼저 npm run build:data.
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { recipePrior } from '../src/domain/hybrid.ts';
import { expandMembers } from '../src/domain/memberIndex.ts';
import { buildMemberRecIndex, classContext, recommendMembers } from '../src/domain/memberRecommend.ts';
import { prepareModel, roundModel } from '../src/domain/recipeModel.ts';
import { parseEmbed } from '../src/domain/embed.ts';
import { buildIndex, recommend } from '../src/domain/recommend.ts';

const gz = (p) => JSON.parse(gunzipSync(readFileSync(p)).toString('utf8'));
const json = (p) => JSON.parse(readFileSync(p, 'utf8'));

export function recPipeline(minor) {
  const dir = `public/data/v/${minor}`;
  const syn = existsSync('public/data/rec-syn.json') && !process.env.NO_SYN ? json('public/data/rec-syn.json') : null;
  const assoc = existsSync('public/data/assoc.json') && !process.env.NO_ASSOC ? json('public/data/assoc.json') : undefined;
  const embed = existsSync('data/embed-model.bin') && !process.env.NO_EMB ? (() => { const b = readFileSync('data/embed-model.bin'); return parseEmbed(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); })() : undefined;
  const clsIdx = buildIndex(gz(`${dir}/intent.json.gz`), syn?.c, undefined, assoc, embed);
  const memIdx = buildMemberRecIndex(expandMembers(gz(`${dir}/members.json.gz`), gz(`${dir}/members-ko.json.gz`)), syn?.m, undefined, assoc, embed);
  const intents = json('public/data/intents.json').intents;
  const recipes = json('public/data/recipes.json').recipes;
  const pm = prepareModel(roundModel(json('data/recipe-model.json')));
  return {
    cls: (q, n) => recommend(clsIdx, q, intents, n, recipePrior(pm, recipes, q)).results,
    mem: (q, n) => {
      const prior = recipePrior(pm, recipes, q);
      return recommendMembers(memIdx, q, intents, n, { prior, classes: classContext(clsIdx, q, intents, prior) }).results;
    },
  };
}
