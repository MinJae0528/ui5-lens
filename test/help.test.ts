import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, serialize } from '../src/controller/routeState.ts';
import { HELP_LINKS, escClosesHelp, helpHref } from '../src/domain/help.ts';

test('설명서 바로가기: 모두 앱이 아는 주소이고 왕복해도 그대로다', () => {
  for (const hash of Object.values(HELP_LINKS)) assert.equal(serialize(parse(hash)), hash);
  assert.equal(parse(HELP_LINKS.versions).tab, 'versions');
  assert.equal(parse(HELP_LINKS.examples).api, 'sap.m.Table');
  assert.equal(parse(HELP_LINKS.tcode).az, 'tcode');
  assert.equal(parse(HELP_LINKS.compare).az, 'compare');
  assert.equal(parse(HELP_LINKS.concept).m, 'concept');
});

test('바로가기는 주소에 고른 UI5 버전이 있으면 유지한다', () => {
  assert.equal(helpHref(HELP_LINKS.search, ''), '#?q=Table');
  assert.equal(helpHref(HELP_LINKS.search, '1.120'), '#?v=1.120&q=Table');
  assert.equal(parse(helpHref(HELP_LINKS.tcode, '1.120')).v, '1.120');
});

test('Esc: 글자가 있는 입력칸에서는 그 칸이 쓰고, 그 밖에서는 설명서를 닫는다', () => {
  assert.equal(escClosesHelp('Escape', { tagName: 'INPUT', value: 'Table' }), false);
  assert.equal(escClosesHelp('Escape', { tagName: 'INPUT', value: '' }), true);
  assert.equal(escClosesHelp('Escape', { tagName: 'BUTTON', value: '' }), true);
  assert.equal(escClosesHelp('Escape', { tagName: 'SELECT', value: '1.154' }), false);
  assert.equal(escClosesHelp('Escape', null), true);
  assert.equal(escClosesHelp('Enter', null), false);
});
