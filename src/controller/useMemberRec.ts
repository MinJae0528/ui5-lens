import { useEffect, useMemo, useState } from 'react';
import { loadAssoc, loadEmbed, loadHybrid, loadIntents, loadRecIndex, loadRecSyn } from '../data';
import type { Assoc } from '../domain/koMatch';
import type { EmbedModel } from '../domain/embed';
import type { RecSyn } from '../domain/recSyn';
import { recipePrior, type HybridCtx } from '../domain/hybrid';
import type { MemberRow } from '../domain/memberIndex';
import { buildMemberRecIndex, classContext, recommendMembers, type MemberRecResult } from '../domain/memberRecommend';
import type { IntentEntry, RecIndex } from '../domain/recommend';

/** 기능 설명 → 추천 멤버(메서드·이벤트·속성). rows 는 useMemberRows 가 준 멤버 색인. 사전 로딩 실패는 결과 없음과 구분해 error 로 알린다. */
export function useMemberRec(minor: string, rows: MemberRow[] | null, q: string, enabled: boolean, retry = 0): { res: MemberRecResult | null; error: boolean } {
  const [st, setSt] = useState<{ intents: IntentEntry[] | null; error: boolean }>({ intents: null, error: false });
  const need = enabled && q.trim().length >= 2 && !!rows;
  useEffect(() => {
    if (!need || st.intents) return;
    let live = true;
    loadIntents().then((intents) => live && setSt({ intents, error: false })).catch(() => live && setSt({ intents: null, error: true }));
    return () => { live = false; };
  }, [need, st.intents, retry]);
  // 컨트롤 문맥과 작업 목록은 점수를 보태는 자료라, 못 불러와도 멤버 낱말 비교만으로 추천한다. 불러오기를 마친 뒤에 계산해 순서가 바뀌며 깜빡이지 않게 한다.
  const [extra, setExtra] = useState<{ minor: string; rec: RecIndex | null; hy: HybridCtx | null } | null>(null);
  useEffect(() => {
    if (!need) return;
    let live = true;
    Promise.all([loadRecIndex(minor).catch(() => null), loadHybrid(minor).catch(() => null)]).then(([rec, hy]) => live && setExtra({ minor, rec, hy }));
    return () => { live = false; };
  }, [need, minor, retry]);
  // 합성 질문은 점수를 보태는 자료라 못 불러와도(null) 이전처럼 추천한다. 불러오기를 마친 뒤에 색인을 만들어 순서가 바뀌며 깜빡이지 않게 한다.
  const [syn, setSyn] = useState<RecSyn | null | undefined>(undefined);
  const [assoc, setAssoc] = useState<Assoc | null | undefined>(undefined);
  const [embed, setEmbed] = useState<EmbedModel | null | undefined>(undefined);
  useEffect(() => {
    if (!need || (syn !== undefined && assoc !== undefined && embed !== undefined)) return;
    let live = true;
    loadRecSyn().then((s) => live && setSyn(s));
    loadAssoc().then((a) => live && setAssoc(a));
    loadEmbed().then((e) => live && setEmbed(e));
    return () => { live = false; };
  }, [need, syn, assoc, embed, retry]);
  const index = useMemo(() => (rows && enabled && syn !== undefined && assoc !== undefined && embed !== undefined ? buildMemberRecIndex(rows, syn?.m, undefined, assoc ?? undefined, embed ?? undefined) : null), [rows, enabled, syn, assoc, embed]);
  const res = useMemo(() => {
    if (!need || !index || !st.intents || extra?.minor !== minor) return null;
    const prior = extra.hy ? recipePrior(extra.hy.pm, extra.hy.recipes, q) : undefined;
    return recommendMembers(index, q, st.intents, 8, extra.rec ? { prior, classes: classContext(extra.rec, q, st.intents, prior) } : undefined);
  }, [need, index, st.intents, extra, minor, q]);
  return { res, error: need && st.error };
}
