import { useEffect, useState } from 'react';
import { loadAbap, loadCompare, loadTcodes } from '../data';
import type { AbapDoc, AbapEntry, CompareDoc, TcodeDoc } from '../types';

// 화면 컴포넌트(Abap.tsx)와 분리한 자료 불러오기·계산. 첫 화면 번들에 들어가고, 화면 컴포넌트는 ABAP 을 열 때 따로 내려받는다.
/** ABAP 기본 문법 자료를 불러온다. 실패와 "없음"을 구분한다. */
export function useAbap(on: boolean): { doc: AbapDoc | null; loading: boolean; error: boolean } {
  const [st, setSt] = useState<{ doc: AbapDoc | null; error: boolean; done: boolean }>({ doc: null, error: false, done: false });
  useEffect(() => {
    if (!on || st.done) return;
    let live = true;
    loadAbap().then((doc) => live && setSt({ doc, error: false, done: true })).catch(() => live && setSt({ doc: null, error: true, done: true }));
    return () => { live = false; };
  }, [on, st.done]);
  return { doc: st.doc, loading: on && !st.done, error: st.error };
}

/** ABAP tcode 사전 자료를 불러온다. 실패와 "없음"을 구분한다. */
export function useTcodes(on: boolean): { doc: TcodeDoc | null; loading: boolean; error: boolean } {
  const [st, setSt] = useState<{ doc: TcodeDoc | null; error: boolean; done: boolean }>({ doc: null, error: false, done: false });
  useEffect(() => {
    if (!on || st.done) return;
    let live = true;
    loadTcodes().then((doc) => live && setSt({ doc, error: false, done: true })).catch(() => live && setSt({ doc: null, error: true, done: true }));
    return () => { live = false; };
  }, [on, st.done]);
  return { doc: st.doc, loading: on && !st.done, error: st.error };
}

/** 헷갈리는 짝 자료를 불러온다. 실패와 "없음"을 구분한다. */
export function useCompare(on: boolean): { doc: CompareDoc | null; loading: boolean; error: boolean } {
  const [st, setSt] = useState<{ doc: CompareDoc | null; error: boolean; done: boolean }>({ doc: null, error: false, done: false });
  useEffect(() => {
    if (!on || st.done) return;
    let live = true;
    loadCompare().then((doc) => live && setSt({ doc, error: false, done: true })).catch(() => live && setSt({ doc: null, error: true, done: true }));
    return () => { live = false; };
  }, [on, st.done]);
  return { doc: st.doc, loading: on && !st.done, error: st.error };
}

/** 이름 검색에서 ABAP 항목을 함께 알려 줄 때: 항목 이름(토큰)이 검색어로 시작하는 것만 고른다(설명 속 단어로는 맞추지 않아 잡음을 줄인다). */
export function abapNameHits(entries: AbapEntry[], q: string, limit = 4): AbapEntry[] {
  const t = q.trim().toLowerCase();
  if (t.length < 2) return [];
  const hit = (e: AbapEntry) => [e.id, ...e.term.toLowerCase().split(/[s·/()]+/)].some((w) => w && (t.length >= 3 ? w.startsWith(t) : w === t));
  return entries.filter(hit).slice(0, limit);
}

/** 문법 그룹별 항목 수. 맥락 바의 그룹 칩과 목록 필터가 같은 값을 쓴다. */
export function abapGroupCounts(entries: AbapEntry[]): [string, number][] {
  const m = new Map<string, number>();
  for (const e of entries) m.set(e.group, (m.get(e.group) ?? 0) + 1);
  return [...m];
}

/** tcode 사전의 그룹별 항목 수(자료에 적힌 그룹 순서). */
export function tcodeGroupCounts(doc: TcodeDoc | null): [string, number][] {
  if (!doc) return [];
  return doc.groups.map((g): [string, number] => [g, doc.entries.filter((e) => e.group === g).length]);
}
