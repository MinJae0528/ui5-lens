// UI5 개념의 연결 계산(순수 함수). 설명 문장 속 [[id|글자]] 하나만 적으면 가는 링크, 백링크, 맥락 문장이 여기서 나온다.
import type { ConceptDoc, ConceptEntry } from '../types.ts';

export type Segment = string | { id: string; label: string };

const LINK_RE = /\[\[([a-z0-9-]+)\|([^\]|]+)\]\]/g;

export function segments(text: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(LINK_RE)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push({ id: m[1], label: m[2] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export const linkIds = (text: string): string[] => [...new Set(segments(text).flatMap((s) => (typeof s === 'string' ? [] : [s.id])))];
export const plainText = (text: string): string => segments(text).map((s) => (typeof s === 'string' ? s : s.label)).join('');

export interface Outgoing { entry: ConceptEntry; label: string }
export interface Backlink { entry: ConceptEntry; label: string; sentence: Segment[] }

const byId = (doc: ConceptDoc) => new Map(doc.entries.map((e) => [e.id, e]));

export function outgoing(doc: ConceptDoc, e: ConceptEntry): Outgoing[] {
  const m = byId(doc);
  return e.next.flatMap((n) => { const to = m.get(n.id); return to ? [{ entry: to, label: n.label }] : []; });
}

export function backlinks(doc: ConceptDoc, id: string): Backlink[] {
  return doc.entries.flatMap((e) => {
    const n = e.next.find((x) => x.id === id);
    if (!n) return [];
    const sentence = e.text.split(/(?<=\.) /).find((s) => linkIds(s).includes(id));
    return [{ entry: e, label: n.label, sentence: segments(sentence ?? e.text) }];
  });
}

export function matchConcept(e: ConceptEntry, q: string): boolean {
  const hay = [e.term, e.id, e.group, e.layer, e.summary, e.whenToUse, plainText(e.text), ...e.notes, ...e.apis.map((a) => a.name)].join(' ').toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

export interface GraphNode { id: string; side: 'in' | 'out' | 'center'; x: number; y: number; w: number; h: number }
export interface GraphEdge { from: string; to: string; d: string }

/**
 * 지금 개념과 바로 이웃만 그리는 작은 그림의 좌표. 왼쪽은 여기를 가리키는 곳, 오른쪽은 여기서 가는 곳이다.
 * 이웃 상자는 한 열에 위아래로 놓고 가운데 상자는 전체 높이를 차지하므로, 모든 선은 곧은 가로선이 되어
 * 다른 상자를 지나거나 서로 겹칠 수 없다.
 */
export function localGraph(centerId: string, incoming: string[], outgoingIds: string[], width: number): { w: number; h: number; nodes: GraphNode[]; edges: GraphEdge[]; emptyIn: GraphNode | null; emptyOut: GraphNode | null } {
  const NH = 48, STEP = 58;
  const w = Math.round(Math.max(300, Math.min(640, width)));
  const side = Math.floor(w * 0.34), gap = w < 500 ? 20 : 48, cw = w - 2 * side - 2 * gap;
  const rows = Math.max(incoming.length, outgoingIds.length, 1);
  const h = Math.max(rows * STEP - (STEP - NH), 88);
  const cx = side + gap;
  const column = (ids: string[], kind: 'in' | 'out'): GraphNode[] => {
    const top = Math.round((h - (ids.length * STEP - (STEP - NH))) / 2);
    return ids.map((id, i) => ({ id, side: kind, x: kind === 'in' ? 0 : w - side, y: top + i * STEP, w: side, h: NH }));
  };
  const inN = column(incoming, 'in'), outN = column(outgoingIds, 'out');
  const empty = (kind: 'in' | 'out'): GraphNode => ({ id: '', side: kind, x: kind === 'in' ? 0 : w - side, y: Math.round((h - NH) / 2), w: side, h: NH });
  return {
    w, h,
    nodes: [...inN, { id: centerId, side: 'center', x: cx, y: 0, w: cw, h }, ...outN],
    edges: [
      ...inN.map((n) => ({ from: n.id, to: centerId, d: `M${n.x + n.w},${n.y + NH / 2} H${cx}` })),
      ...outN.map((n) => ({ from: centerId, to: n.id, d: `M${cx + cw},${n.y + NH / 2} H${n.x}` })),
    ],
    emptyIn: inN.length ? null : empty('in'),
    emptyOut: outN.length ? null : empty('out'),
  };
}
