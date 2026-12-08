// 목업용 가상 데이터. 문장은 data/ko/sap.m.Button.json 그대로, 판정은 Codex 1건 시험을 참고해 꾸민 예시(실제 결과 아님).
// v: 검토자 판정  y=맞음  q=근거 없음  w=틀림  -=아직 안 돌림
window.MOCK = {
  reviewers: ['Claude', 'Codex', 'Gemini'],
  summary: { text: '사용자가 눌러서 동작을 실행하게 하는 기본 버튼. 글자와 아이콘을 함께 둘 수 있습니다.', v: ['y', 'y', '-'], s: 'ok' },
  whenToUse: { text: '저장·삭제·열기처럼 사용자가 직접 눌러 동작을 실행하게 할 때.', v: ['q', 'q', '-'], s: 'draft' },
  members: [
    { n: 'text', k: '속성', text: '버튼에 표시할 글자.', v: ['y', 'y', '-'], s: 'ok' },
    { n: 'type', k: '속성', text: '버튼의 종류(모양). 예: Emphasized, Accept, Reject.', v: ['y', 'y', '-'], s: 'ok' },
    { n: 'icon', k: '속성', text: '버튼 안에 표시할 아이콘.', v: ['y', 'y', '-'], s: 'ok' },
    { n: 'enabled', k: '속성', text: '버튼을 쓸 수 있는지 여부(기본 true).', v: ['y', 'y', '-'], s: 'ok' },
    { n: 'width', k: '속성', text: '버튼의 너비.', v: ['y', 'q', '-'], s: 'draft' },
    { n: 'press', k: '이벤트', text: '사용자가 버튼을 클릭하거나 탭하면 발생합니다.', v: ['y', 'y', '-'], s: 'ok' },
    { n: 'tap', k: '이벤트', text: '사용자가 버튼을 탭하면 발생합니다. deprecated 이므로 press 를 쓰세요.', v: ['y', 'w', '-'], s: 'warn',
      fix: '검토자 의견이 갈림 · 제안 문장: "1.20부터 deprecated, press 이벤트로 대체됨." (사용자 승인 전, 적용 안 함)' },
  ],
};
window.STATUS = {
  ok: { cls: 'b-ok', label: '교차 검증됨', tip: 'AI 모델 2개 이상이 공식 문서 문장과 대조해 일치. 사람이 검토한 것은 아님' },
  warn: { cls: 'b-warn', label: '확인 필요', tip: 'AI 모델끼리 판단이 다르거나 틀렸다는 의견이 있음. 공식 원문을 직접 확인하세요' },
  draft: { cls: 'b-draft', label: 'AI 초안', tip: '아직 교차 검증되지 않았거나 공식 문서에 근거 문장이 없음' },
};
window.esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
