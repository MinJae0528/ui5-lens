import type { KoDoc } from '../types';
import { Origin } from '../ui';
import { Sentence } from './Check';

export function Usage({ ko }: { ko: KoDoc | null }) {
  if (!ko) return <div className="notice">이 API는 쓰기 전에 확인할 내용이 아직 정리되지 않았습니다. 모든 API에 고정된 선행 체인이 있다고 가정하지 않으며, 공식 설명의 Note/must 문장은 “개요” 탭의 영어 원문에서 확인하세요.</div>;
  const u = ko.usage;
  return (
    <div className="stack">
      <div className="notice">세 가지를 구분해서 보여 줍니다: <b>먼저 갖춰야 할 것</b>(공식 문서 명시) · <b>대표 예제의 순서</b>(ERP Lens가 씀, 하나의 예) · <b>이렇게 쓰기를 권합니다</b>. 항목마다 공식 명시 / ERP Lens가 쓴 것인지를 표시합니다.</div>
      <section><h3>① 먼저 갖춰야 할 것</h3>
        {u.prerequisites.length ? <ul className="tagged">{u.prerequisites.map((x, i) => <li key={i}><Origin kind={x.kind} /> <Sentence ko={ko} id={`usage.prerequisites[${i}].text`} text={x.text} />{x.basis && <div className="muted small">근거: {x.basis}</div>}</li>)}</ul> : <p className="muted">공식 자료로 확인된 필수 조건이 없습니다.</p>}
      </section>
      <section><h3>② 대표 예제의 순서 <small className="muted">(꼭 이 순서일 필요는 없습니다)</small></h3>
        <ol className="flow">{u.exampleFlow.map((x, i) => <li key={x.step}><Origin kind={x.kind} /> <Sentence ko={ko} id={`usage.exampleFlow[${i}].text`} text={x.text} /></li>)}</ol>
      </section>
      <section><h3>③ 이렇게 쓰기를 권합니다</h3>
        <ul className="tagged">{u.recommended.map((x, i) => <li key={i}><Origin kind={x.kind} /> <Sentence ko={ko} id={`usage.recommended[${i}].text`} text={x.text} />{x.basis && <div className="muted small">근거: {x.basis}</div>}</li>)}</ul>
      </section>
    </div>
  );
}
