import { useId, useState, type ReactNode } from 'react';
import { CHECK_LABEL, CHECK_ORDER, checkOf, checkSummary, MODEL_NAME, officialUrl, pendingOf, reasonOf, tally, urlLabel, VERDICT_LABEL } from '../domain/check';
import type { CheckItem, KoDoc } from '../types';

const VCLASS = { correct: 'v-correct', wrong: 'v-wrong', no_evidence: 'v-none' } as const;
const name = (m: string) => MODEL_NAME[m] ?? m;

function Row({ k, children }: { k: string; children: ReactNode }) {
  return <div className="ev-row"><span className="ev-k">{k}</span><div className="ev-v">{children}</div></div>;
}

function Pending({ done }: { done: string[] }) {
  return <>{pendingOf(done).map((m) => <li key={m}><b>{name(m)}</b> <span className="v-wait">대기 · 아직 판정 안 함</span></li>)}</>;
}

function OfficialLink({ u }: { u?: string }) {
  const safe = officialUrl(u);
  if (!safe) return <span className="muted">공식 문서 주소 없음</span>;
  return <a href={safe} target="_blank" rel="noreferrer noopener">{urlLabel(safe)}<span className="sr-only"> (새 탭에서 열림)</span></a>;
}

/** 배지를 눌렀을 때 펼치는 근거: 판정 모델 수·판정, 공식 원문 인용, 공식 문서 링크 */
export function Evidence({ c }: { c: CheckItem }) {
  if (c.s === 'tr' && c.tr) {
    const t = c.tr;
    return <>
      <Row k="상태">공식 영어 원문을 AI 가 번역한 문장. 교체된 뒤 <b>아직 교차 검증 전</b></Row>
      <Row k="공식 원문"><blockquote>{t.en}</blockquote></Row>
      <Row k="공식 문서"><OfficialLink u={c.u} /></Row>
      <Row k="번역">{name(t.by === 'unknown' ? 'AI' : t.by)}{t.at ? ` · ${t.at}` : ''}</Row>
      <Row k="뜻 대조"><ul className="mv">
        {t.chk.map((x) => <li key={x.m}><b>{name(x.m)}</b> {x.v === 'same' ? <span className="v-correct">원문과 뜻이 같음</span> : <span className="v-wrong">원문과 뜻이 다름</span>}</li>)}
        <Pending done={[...t.chk.map((x) => x.m), t.by]} />
      </ul></Row>
      {t.old && <Row k="교체 전">“{t.old}”{t.oldR && t.oldR.length > 0 ? ` · ${tally(t.oldR)}` : ''}</Row>}
    </>;
  }
  const r = c.r ?? [];
  const why = reasonOf(c);
  const quotes = [...new Set(r.map((x) => x.q).filter((q): q is string => !!q))];
  return <>
    {c.s === 'draft' && <Row k="상태">AI 가 쓴 초안. 교차 검증 판정이 없음</Row>}
    <Row k="판정">{r.length > 0 && <div>{tally(r)}</div>}
      <ul className="mv">
        {r.map((x) => <li key={x.m}><b>{name(x.m)}</b> <span className={VCLASS[x.v]}>{VERDICT_LABEL[x.v]}</span></li>)}
        <Pending done={r.map((x) => x.m)} />
      </ul></Row>
    {why && <Row k="왜">{why}</Row>}
    {c.s !== 'draft' && <Row k="공식 원문">{quotes.length
      ? <>{quotes.map((q) => <blockquote key={q}>{q}</blockquote>)}<span className="ev-note">인용 문장이 공식 원문에 있는지 프로그램으로 확인함</span></>
      : <span className="muted">인용 없음 · 공식 문서에서 이 말을 찾지 못함</span>}</Row>}
    {c.u && <Row k="공식 문서"><OfficialLink u={c.u} /></Row>}
  </>;
}

/** 문장 + 상태 배지(버튼). 누르면 문장 아래에 근거가 펼쳐진다. as: 문장을 감쌀 태그 */
export function Sentence({ ko, id, text, as: Tag = 'span', className }: { ko: KoDoc | null; id: string; text: string; as?: 'p' | 'span'; className?: string }) {
  const c = checkOf(ko, id);
  const [open, setOpen] = useState(false);
  const pid = useId();
  return <>
    <Tag className={className}>{text}<button type="button" className={`cb s-${c.s}`} aria-expanded={open} aria-controls={pid} title="눌러서 근거 보기" onClick={() => setOpen(!open)}>{CHECK_LABEL[c.s]}<span className="car" aria-hidden="true">▾</span></button></Tag>
    <div className="ev" id={pid} hidden={!open}>{open && <Evidence c={c} />}</div>
  </>;
}

/** 목록 줄(이미 버튼인 곳)에 붙이는 누를 수 없는 상태 표시 */
export function CheckTag({ ko, id }: { ko: KoDoc | null; id: string }) {
  const c = checkOf(ko, id);
  return <span className={`badge s-${c.s}`}>{CHECK_LABEL[c.s]}</span>;
}

/** 상세 머리의 한국어 문장 검증 요약(0개인 상태는 생략) */
export function CheckSummaryBar({ ko }: { ko: KoDoc }) {
  const s = checkSummary(ko);
  if (!s.total) return null;
  return (
    <div className="chk-sum" role="group" aria-label="이 API 한국어 문장 검증 요약">
      <span>한국어 문장 <b>{s.total}</b>개</span>
      {CHECK_ORDER.filter((k) => s.counts[k] > 0).map((k) => <span key={k} className={`badge s-${k}`}>{CHECK_LABEL[k]}<b className="n">{s.counts[k]}</b></span>)}
      <span className="who">AI끼리 공식 문서와 대조 · {s.judged.length ? `판정 모델 ${s.judged.map(name).join('·')} ${s.judged.length}개` : '아직 판정한 모델 없음'}{s.pending.length ? ` · ${s.pending.map(name).join('·')} 대기` : ''}{ko.provenance.review === 'reviewed' ? '' : ' · 사람 검토 아님'} · 배지를 누르면 근거</span>
    </div>
  );
}
