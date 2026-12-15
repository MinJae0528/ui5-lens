/** 생성자 탭의 정형 문장만 한국어로 바꾸는 고정 번역 템플릿. 문장 전체가 정확히 일치할 때만 번역하고, 나머지는 영어 그대로 둔다. */

const ACCEPTS = 'Accepts an object literal <code>mSettings</code> that defines initial property values, aggregated and associated objects as well as event handlers.';
const SEE = 'See <code>sap.ui.base.ManagedObject#constructor</code> for a general description of the syntax of the settings object.';
const ACCEPTS_KO = '초기 속성 값, 구성 요소·연결 객체, 이벤트 핸들러를 담은 객체 리터럴 mSettings를 받습니다.';
const SEE_KO = '설정 객체의 일반 문법은 sap.ui.base.ManagedObject#constructor를 참고하세요.';

interface Named { name: string; basename: string }

/** 클래스 이름이 들어가는 문장. 이름은 그 클래스의 이름(짧은 이름 또는 전체 이름)과 같아야 한다. */
const CLASS_TEMPLATES: [RegExp, (n: string) => string][] = [
  [/^Constructor for a new (\S+?)\.?$/, (n) => `새 ${n} 객체를 만드는 생성자입니다.`],
  [/^Constructor for a new (\S+) control\.?$/, (n) => `새 ${n} 컨트롤을 만드는 생성자입니다.`],
  [/^Constructor for a new (\S+) element\.?$/, (n) => `새 ${n} 요소를 만드는 생성자입니다.`],
  [/^Creates and initializes a new (\S+) class\.?$/, (n) => `새 ${n} 클래스를 만들고 초기화합니다.`],
];

const BASE_ONLY = /^This class does not have its own settings, but all settings applicable to the base type <code>([\w.]+)<\/code> can be used\.$/;

function classSentence(s: string, d: Named): string | null {
  for (const [re, ko] of CLASS_TEMPLATES) {
    const n = re.exec(s)?.[1]?.replace(/^<code>(.*)<\/code>$/, '$1');
    if (n && (n === d.basename || n === d.name)) return ko(n);
  }
  return null;
}

function sentence(s: string, d: Named): string | null {
  if (s === ACCEPTS) return ACCEPTS_KO;
  if (s === SEE) return SEE_KO;
  const base = BASE_ONLY.exec(s);
  if (base) return `이 클래스는 자체 설정이 없고, 기본 타입 ${base[1]}에 적용되는 모든 설정을 쓸 수 있습니다.`;
  const own = classSentence(s, d);
  if (own) return own;
  // 원문에 마침표 없이 "Constructor for a new X Accepts ..." 로 이어 붙은 경우
  if (s.endsWith(` ${ACCEPTS}`)) {
    const head = classSentence(s.slice(0, -ACCEPTS.length - 1), d);
    if (head) return `${head} ${ACCEPTS_KO}`;
  }
  return null;
}

/** ko: 번역한 문장들, rest: 번역하지 않고 영어로만 남은 문장이 있는지 */
export function ctorDescriptionKo(html: string, d: Named): { ko: string[]; rest: boolean } {
  const parts = html.split(/<\/?(?:p|ul|ol|li|pre|h3|h4|table)>|<br>|\n\s*\n/)
    .flatMap((block) => block.replace(/\s+/g, ' ').trim().split(/(?<=\.) (?=[A-Z<])/))
    .filter(Boolean);
  const ko: string[] = [];
  let rest = false;
  for (const s of parts) { const t = sentence(s, d); if (t) ko.push(t); else rest = true; }
  return { ko, rest };
}

const KIND_KO: Record<string, string> = { control: '컨트롤', element: '요소', object: '객체', controller: '컨트롤러', 'component instance': '컴포넌트 인스턴스' };
const ID_KO = (kind: string) => `새 ${KIND_KO[kind]}의 ID. ID를 주지 않으면 자동으로 만들어집니다.`;

const SID: [RegExp, (m: RegExpExecArray) => string][] = [
  [/^(?:ID|id|Id) (?:for|of) the new (control|element), (?:generated automatically|automatically generated) if no (?:ID|id) is given\.?$/, (m) => ID_KO(m[1])],
  [/^ID of the new (control)\. (?:The ID is generated automatically if it is not provided|This is generated automatically, if ID is not provided)\.$/, (m) => ID_KO(m[1])],
  [/^ID for the new (control), it is generated automatically if an ID is not provided\.$/, (m) => ID_KO(m[1])],
  [/^ID for the new (control)\. Generated automatically if no ID is given\.$/, (m) => ID_KO(m[1])],
  [/^Optional ID for the new (object|control); generated automatically if no non-empty ID is given\.?$/, (m) => `선택 항목. ${ID_KO(m[1]).replace('ID를 주지 않으면', '비어 있지 않은 ID를 주지 않으면')}`],
];

const SETTINGS: [RegExp, (m: RegExpExecArray) => string][] = [
  [/^[Ii]nitial settings (?:for|of) the new (control|element|object|controller|component instance)\.?$/, (m) => `새 ${KIND_KO[m[1]]}의 초기 설정.`],
  [/^Object with initial settings for the new (control)\.?$/, (m) => `새 ${KIND_KO[m[1]]}의 초기 설정을 담은 객체.`],
  [/^Optional object with initial settings for the new instance\.?$/, () => '선택 항목. 새 인스턴스의 초기 설정을 담은 객체.'],
  [/^Optional initial settings for the new control: a map\/JSON-object with initial property values, event listeners etc\. for the new object\.?$/, () => '선택 항목. 새 컨트롤의 초기 설정: 새 객체의 초기 속성 값, 이벤트 리스너 등을 담은 map/JSON 객체.'],
  [/^An optional map\/JSON object with initial property values, aggregated objects etc\. for the new tool instance\.$/, () => '선택 항목. 새 도구 인스턴스의 초기 속성 값, 구성 요소 객체 등을 담은 map/JSON 객체.'],
];

/** 인자 표의 sId·mSettings 정형 설명만 번역한다. 그 밖의 인자와 고유 설명은 null. */
export function ctorParamKo(name: string, html: string): string | null {
  const list = name === 'sId' ? SID : name === 'mSettings' ? SETTINGS : null;
  if (!list) return null;
  const s = html.replace(/^<p>([\s\S]*)<\/p>$/, '$1').replace(/\s+/g, ' ').trim();
  for (const [re, ko] of list) { const m = re.exec(s); if (m) return ko(m); }
  return null;
}
