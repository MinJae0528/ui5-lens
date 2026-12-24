import { lazy, Suspense, type ComponentType } from 'react';

// 처음 화면에 필요 없는 큰 화면(상세, ABAP, 개념, 문서 가이드)은 쓸 때 따로 내려받는다.
// 내려받는 동안은 아무것도 그리지 않는다(자리표시 문구를 새로 만들지 않음). 이미 보이는 다른 화면은 그대로다.
// 자료 불러오기·계산은 abapData.ts, conceptsData.ts 처럼 분리된 파일에 있어 첫 번들에 남는다.
function split<P extends object>(load: () => Promise<ComponentType<P>>): ComponentType<P> {
  const L = lazy(async () => ({ default: await load() }));
  return function Split(props: P) {
    return <Suspense fallback={null}><L {...props} /></Suspense>;
  };
}

export const Detail = split(() => import('../detail/Detail').then((m) => m.Detail));
export const Guide = split(() => import('./Guide').then((m) => m.Guide));
export const GuidePage = split(() => import('./Guide').then((m) => m.GuidePage));
export const ConceptList = split(() => import('./Concepts').then((m) => m.ConceptList));
export const ConceptDetail = split(() => import('./Concepts').then((m) => m.ConceptDetail));
export const AbapZones = split(() => import('./Abap').then((m) => m.AbapZones));
export const AbapGroups = split(() => import('./Abap').then((m) => m.AbapGroups));
export const AbapList = split(() => import('./Abap').then((m) => m.AbapList));
export const AbapDetail = split(() => import('./Abap').then((m) => m.AbapDetail));
export const TcodeList = split(() => import('./Abap').then((m) => m.TcodeList));
export const TcodeDetail = split(() => import('./Abap').then((m) => m.TcodeDetail));
export const CompareList = split(() => import('./Abap').then((m) => m.CompareList));
export const CompareDetail = split(() => import('./Abap').then((m) => m.CompareDetail));
