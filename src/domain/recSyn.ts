// 합성 학습 질문: 공식 클래스·멤버 설명을 보고 AI 가 "사용자가 이 기능을 이렇게 물을 법하다"고 풀어 쓴 한국어 문장.
// 추천 점수에서 질문과 가장 비슷한 문장을 가진 클래스·멤버를 올려 주는 데만 쓴다. 평가 질문은 아니다(data/synthetic/*.txt 머리말 참고).
// 순수 함수(브라우저·네트워크 비의존)라 빌드 스크립트, 앱, 평가 스크립트, 단위 테스트가 같은 코드를 쓴다.

/** 배포용 모양. c: 클래스 전체 이름 → 문장들. m: [클래스 전체 이름, 멤버 이름들(접근자 포함), 문장들]. */
export interface RecSyn { v: 1; c: Record<string, string[]>; m: [string, string[], string[]][] }

/** data/synthetic 의 텍스트 파일들을 합친다. 클래스 줄 "m.Button | 문장 ; 문장", 멤버 줄 "m.Input#liveChange,attachLiveChange | 문장". 이름 앞의 sap. 은 생략. */
export function parseSynText(files: { text: string; kind: 'class' | 'member' }[]): RecSyn {
  const out: RecSyn = { v: 1, c: {}, m: [] };
  for (const { text, kind } of files) {
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const bar = line.indexOf(' | ');
      if (bar < 0) throw new Error(`합성 질문 줄 형식 오류: ${line.slice(0, 40)}`);
      const head = line.slice(0, bar).trim(), qs = [...new Set(line.slice(bar + 3).split(' ; ').map((s) => s.trim()).filter((s) => s.length >= 4))];
      if (!qs.length) continue;
      if (kind === 'class') {
        if (head.includes('#')) throw new Error(`클래스 줄에 #: ${head}`);
        const name = 'sap.' + head;
        out.c[name] = [...new Set([...(out.c[name] ?? []), ...qs])];
      } else {
        const [cls, names] = head.split('#');
        if (!cls || !names) throw new Error(`멤버 줄 형식 오류: ${head}`);
        out.m.push(['sap.' + cls, names.split(',').map((s) => s.trim()).filter(Boolean), qs]);
      }
    }
  }
  return out;
}
