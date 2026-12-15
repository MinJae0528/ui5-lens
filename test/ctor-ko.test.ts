import test from 'node:test';
import assert from 'node:assert/strict';
import { ctorDescriptionKo, ctorParamKo } from '../src/domain/ctorKo.ts';

const button = { name: 'sap.m.Button', basename: 'Button' };
const accepts = 'Accepts an object literal <code>mSettings</code> that defines initial property values, aggregated and associated objects as well as event handlers.';
const see = 'See <code>sap.ui.base.ManagedObject#constructor</code> for a general description of the syntax of the settings object.';

test('정형 문장만 있으면 전부 번역', () => {
  const r = ctorDescriptionKo(`Constructor for a new <code>Button</code>.\n\n${accepts} ${see}`, button);
  assert.equal(r.ko.length, 3);
  assert.equal(r.ko[0], '새 Button 객체를 만드는 생성자입니다.');
  assert.equal(r.rest, false);
});

test('마침표 없이 이어 붙은 원문', () => {
  const r = ctorDescriptionKo(`Constructor for a new sap.m.Button ${accepts}`, button);
  assert.equal(r.ko.length, 1);
  assert.equal(r.rest, false);
});

test('고유 문장·부분 일치·다른 이름은 번역하지 않음', () => {
  for (const s of ['Constructor for a new Link.', 'Constructor for a new Button with an icon.', 'Accepts an object literal <code>mSettings</code>.']) {
    assert.deepEqual(ctorDescriptionKo(s, button), { ko: [], rest: true }, s);
  }
  const mixed = ctorDescriptionKo('Constructor for a new Button.\n\nSomething unique.', button);
  assert.equal(mixed.ko.length, 1);
  assert.equal(mixed.rest, true);
});

test('인자 설명: sId·mSettings 정형만', () => {
  assert.ok(ctorParamKo('sId', 'ID for the new control, generated automatically if no ID is given'));
  assert.ok(ctorParamKo('mSettings', 'initial settings for the new control'));
  assert.equal(ctorParamKo('mSettings', 'Initial settings for the new control; see below'), null);
  assert.equal(ctorParamKo('oData', 'Initial settings for the new control'), null);
});
