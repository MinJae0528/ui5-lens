import { test } from 'node:test';
import assert from 'node:assert/strict';
import { libraries, entriesOf } from '../src/domain/browse.ts';
import { flattenTopics, searchTopics, childrenOf, topicUrl, isTopicKey } from '../src/domain/topics.ts';
import { defineSnippet, xmlSnippet, xmlMemberSnippet, newSnippet, settingsName } from '../src/domain/snippets.ts';
import type { ApiDoc, IndexEntry, Prop, Evt, Aggr, TopicNode } from '../src/types.ts';

const e = (n: string, l: string, k = 'class', d: string | null = null, p?: 0): IndexEntry => ({ n, b: n.split('.').pop()!, l, k, s: null, d, x: null, t: '', ko: 'none', ...(p === 0 ? { p } : {}) });
const index = [e('sap.m.Table', 'sap.m'), e('sap.m.Button', 'sap.m'), e('sap.m.OldList', 'sap.m', 'class', '1.20'), e('sap.m.library', 'sap.m', 'namespace'), e('sap.m.Hidden', 'sap.m', 'class', null, 0), e('sap.vk.Viewer', 'sap.ui.vk'), e('sap.ui.core.Control', 'sap.ui.core')];

test('libraries: 기본 라이브러리가 앞, 숨김 항목은 세지 않음, deprecated 개수', () => {
  const l = libraries(index);
  assert.deepEqual(l.map((x) => x.lib), ['sap.m', 'sap.ui.core', 'sap.ui.vk']);
  assert.equal(l[0].count, 4); assert.equal(l[0].deprecated, 1); assert.equal(l[0].core, true);
  assert.equal(l[2].core, false);
});
test('entriesOf: 종류 → 이름순, 검색어 필터, 종류 제한', () => {
  assert.deepEqual(entriesOf(index, 'sap.m').map((x) => x.n), ['sap.m.Button', 'sap.m.OldList', 'sap.m.Table', 'sap.m.library']);
  assert.deepEqual(entriesOf(index, 'sap.m', 'tab').map((x) => x.n), ['sap.m.Table']);
  assert.deepEqual(entriesOf(index, 'sap.m', '', new Set(['namespace'])).map((x) => x.n), ['sap.m.library']);
});

const K = '0123456789abcdef0123456789abcdef';
const key = (n: number) => K.slice(0, 31) + n.toString(16);
const tree: TopicNode[] = [
  [key(1), 'Developing Apps', [[key(2), 'Data Binding', [[key(3), 'Binding Syntax', 0], [key(4), 'List Binding', 0]]], [key(5), 'Routing and Navigation', 0]]],
  [key(6), 'Get Started', 0],
];
test('문서 목차: 평탄화·경로·검색(제목 일치가 경로 일치보다 위)', () => {
  const flat = flattenTopics(tree);
  assert.equal(flat.length, 6);
  assert.deepEqual(flat.find((t) => t.key === key(3))!.path, ['Developing Apps', 'Data Binding']);
  assert.equal(flat.find((t) => t.key === key(2))!.hasChildren, true);
  const r = searchTopics(flat, 'binding');
  assert.equal(r[0].text.toLowerCase().includes('binding'), true);
  assert.ok(r.some((t) => t.key === key(4)));
  assert.deepEqual(searchTopics(flat, 'zzzz'), []);
  assert.deepEqual(searchTopics(flat, ''), []);
  assert.deepEqual(childrenOf(tree, key(2)).map((c) => c.text), ['Binding Syntax', 'List Binding']);
  assert.deepEqual(childrenOf(tree, key(6)), []);
});
test('문서 링크는 공식 문서 주소로만 만들고 키 형식을 검사한다', () => {
  assert.equal(topicUrl('https://ui5.sap.com/1.154.0', key(1)), `https://ui5.sap.com/1.154.0/#/topic/${key(1)}`);
  assert.equal(isTopicKey(key(1)), true);
  assert.equal(isTopicKey('../../x'), false);
  assert.equal(isTopicKey('<script>'), false);
});

const doc = (over: Partial<ApiDoc>): ApiDoc => ({
  name: 'sap.m.Button', basename: 'Button', library: 'sap.m', kind: 'class', visibility: 'public', since: null, deprecated: null, extends: null, implements: [], stereotype: 'control', module: 'sap/m/Button',
  description: '', sourceUrl: '', properties: [], aggregations: [], associations: [], events: [], methods: [], enumValues: [], typedefProperties: [],
  constructorParams: [{ name: 'sId', optional: true }, { name: 'mSettings', optional: true }], officialHash: 'x', ctor: { description: '', references: [], examples: [], allowedFor: [] }, ...over,
});
const base = { since: null, deprecated: null, visibility: 'public', description: '' };

test('sap.ui.define / new 사용 형태', () => {
  assert.match(defineSnippet(doc({}))!, /sap\.ui\.define\(\[\s+"sap\/m\/Button"\s+\], function \(Button\)/);
  assert.match(defineSnippet(doc({}))!, /new Button\(/);
  assert.equal(defineSnippet(doc({ module: null })), null);
  assert.equal(defineSnippet(doc({ module: 'sap/m/<script>' })), null); // 이상한 모듈 경로는 만들지 않는다
  assert.match(defineSnippet(doc({ kind: 'namespace', stereotype: null, basename: 'MessageBox', module: 'sap/m/MessageBox' }))!, /싱글톤/);
  assert.equal(newSnippet(doc({})), 'var oButton = new sap.m.Button("myId", { /* mSettings */ });');
  assert.equal(newSnippet(doc({ ctor: undefined })), null);
});
test('생성자에 설정 객체가 없는 클래스는 mSettings 를 말하지 않는다', () => {
  const model = doc({ name: 'sap.ui.model.json.JSONModel', basename: 'JSONModel', module: 'sap/ui/model/json/JSONModel', stereotype: null, constructorParams: [{ name: 'oData', optional: true }, { name: 'bObserve', optional: true }] });
  assert.equal(settingsName(model), null);
  assert.equal(newSnippet(model), 'var oJSONModel = new sap.ui.model.json.JSONModel();');
  assert.match(defineSnippet(model)!, /var oJSONModel = new JSONModel\(\);/);
  assert.doesNotMatch(defineSnippet(model)!, /mSettings/);
});
test('설정 객체 인자 이름 변형: settings(sap.cux.home), 식별자 sID·id', () => {
  const cux = doc({ constructorParams: [{ name: 'id', optional: false }, { name: 'settings', optional: false }] });
  assert.equal(settingsName(cux), 'settings');
  assert.equal(newSnippet(cux), 'var oButton = new sap.m.Button("myId", { /* settings */ });');
  assert.match(defineSnippet(cux)!, /\/\* settings: /);
  assert.equal(newSnippet(doc({ constructorParams: [{ name: 'sID', optional: true }, { name: 'mSettings', optional: true }] })), 'var oButton = new sap.m.Button("myId", { /* mSettings */ });');
});
test('XML 뷰 사용 형태: sap.m 은 기본 네임스페이스, 다른 라이브러리는 접두사', () => {
  assert.match(xmlSnippet(doc({}))!, /<mvc:View xmlns:mvc="sap\.ui\.core\.mvc" xmlns="sap\.m">\s+<Button \/>/);
  const t = xmlSnippet(doc({ name: 'sap.ui.table.Table', basename: 'Table', library: 'sap.ui.table' }))!;
  assert.match(t, /xmlns:table="sap\.ui\.table"/); assert.match(t, /<table:Table \/>/);
  assert.equal(xmlSnippet(doc({ stereotype: null })), null);
  assert.equal(xmlSnippet(doc({ stereotype: 'control', name: 'Button', basename: 'Button' })), null); // 네임스페이스가 없으면 만들지 않음
});
test('XML 멤버 사용 형태: 속성·이벤트·참조·구성 요소, 메서드는 없음', () => {
  const d = doc({});
  const prop = { ...base, name: 'enabled', type: 'boolean', defaultValue: true, group: null, methods: [] } as Prop;
  assert.equal(xmlMemberSnippet('property', d, prop), '<Button enabled="true" />');
  const ev = { ...base, name: 'press', allowPreventDefault: false, parameters: [] } as Evt;
  assert.match(xmlMemberSnippet('event', d, ev)!, /<Button press="\.onPress" \/>/);
  const ag = { ...base, name: 'items', type: 'sap.m.Item', cardinality: '0..n', singularName: 'item', isDefault: false, methods: [] } as Aggr;
  assert.match(xmlMemberSnippet('aggregation', d, ag)!, /<items>/);
  assert.match(xmlMemberSnippet('aggregation', d, { ...ag, isDefault: true })!, /기본 구성 요소/);
  assert.equal(xmlMemberSnippet('method', d, ev), null);
});

test('필수 인자는 생성자 호출 형태에 자리표시로 보인다 (이름·자료형만, 값은 지어내지 않음)', () => {
  const lb = (ps: Array<{ name: string; type?: string; optional?: boolean }>, over = {}) => doc({ name: 'sap.ui.model.ListBinding', basename: 'ListBinding', module: 'sap/ui/model/ListBinding', stereotype: null, constructorParams: ps, ...over });
  // 필수 인자 하나
  assert.equal(newSnippet(lb([{ name: 'oOptions', type: 'object' }])), 'var oListBinding = new sap.ui.model.ListBinding(/* oOptions: object */);');
  // 필수 여러 개 + 뒤쪽 선택 인자는 생략
  assert.equal(
    newSnippet(lb([{ name: 'oModel', type: 'sap.ui.model.Model' }, { name: 'sPath', type: 'string' }, { name: 'oContext', type: 'sap.ui.model.Context', optional: true }])),
    'var oListBinding = new sap.ui.model.ListBinding(/* oModel: sap.ui.model.Model */, /* sPath: string */);',
  );
  // 필수 뒤에 선택이 아니라, 필수 앞의 선택 인자는 자리를 맞추려고 ? 를 붙여 보인다
  assert.equal(
    newSnippet(lb([{ name: 'oFormatOptions', type: 'object', optional: true }, { name: 'oConstraints', type: 'object' }])),
    'var oListBinding = new sap.ui.model.ListBinding(/* oFormatOptions?: object */, /* oConstraints: object */);',
  );
  // 자료형이 없으면 이름만
  assert.equal(newSnippet(lb([{ name: 'vArg' }])), 'var oListBinding = new sap.ui.model.ListBinding(/* vArg */);');
  // 주석을 닫는 글자가 자료형에 있어도 주석이 깨지지 않음
  assert.equal(newSnippet(lb([{ name: 'x', type: 'a*/b' }])), 'var oListBinding = new sap.ui.model.ListBinding(/* x: a* /b */);');
  // 식별자가 필수이고 설정 객체가 없으면(이벤트 ID 등) "myId" 를 지어내지 않는다
  assert.equal(
    newSnippet(lb([{ name: 'sId', type: 'string' }, { name: 'oSource', type: 'object' }])),
    'var oListBinding = new sap.ui.model.ListBinding(/* sId: string */, /* oSource: object */);',
  );
  // 선택 인자만 있으면 예전처럼 비어 있음
  assert.equal(newSnippet(lb([{ name: 'oData', type: 'object', optional: true }])), 'var oListBinding = new sap.ui.model.ListBinding();');
  // 식별자 필수 + 설정 객체 필수는 그대로
  assert.equal(newSnippet(lb([{ name: 'sId', type: 'string' }, { name: 'mSettings', type: 'object' }])), 'var oListBinding = new sap.ui.model.ListBinding("myId", { /* mSettings */ });');
});
test('sap.ui.define 사용 형태에도 필수 인자가 보인다', () => {
  const t = doc({ name: 'sap.m.routing.Targets', basename: 'Targets', module: 'sap/m/routing/Targets', stereotype: null, constructorParams: [{ name: 'oOptions', type: 'object' }] });
  assert.match(defineSnippet(t)!, /var oTargets = new Targets\(\/\* oOptions: object \*\/\);/);
  // 필수 식별자 + 설정 객체: 식별자를 빼지 않는다. 선택 식별자는 예전처럼 생략
  assert.match(defineSnippet(doc({ constructorParams: [{ name: 'sId', type: 'string' }, { name: 'mSettings', type: 'object' }] }))!, /new Button\("myId", \/\* mSettings: /);
  assert.match(defineSnippet(doc({}))!, /new Button\(\/\* mSettings: [^"]*\*\/\);/);
  // 필수 인자 + 설정 객체
  assert.match(defineSnippet(doc({ constructorParams: [{ name: 'oModel', type: 'sap.ui.model.Model' }, { name: 'mSettings', optional: true }] }))!, /new Button\(\/\* oModel: sap\.ui\.model\.Model \*\/, \/\* mSettings: /);
});
