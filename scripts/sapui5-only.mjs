// OpenUI5 에 없는 SAPUI5 전용 라이브러리의 이름 접두사. 평가 세트의 정답이 여기에 속하면 "SAPUI5 전용"으로 따로 표시하고 점수에서 뺀다.
// (이 앱은 OpenUI5 npm 패키지에서 만든 자료만 담는다. docs/openui5-migration-plan-2026-12-24.md 2.3 참고)
const LIBS = ['ushell', 'suite', 'fe', 'gantt', 'apf', 'ui.comp', 'collaboration', 'insights', 'sac', 'zen', 'viz', 'chart', 'ui.vk', 'ui.vbm', 'ui.vtm', 'ui.geomap', 'makit', 'me', 'ndc', 'ovp', 'rules', 'ca', 'cards', 'cux', 'esh', 'ui.export', 'ui.generic', 'ui.joule', 'ui.richtexteditor', 'uiext', 'webanalytics', 'feedback'];
const RE = new RegExp(`^(?:module:)?sap[./](?:${LIBS.map((l) => l.replace('.', '[./]')).join('|')})(?:[./#]|$)`);
/** "sap.viz.ui5.controls.VizFrame", "sap.ui.comp.smarttable.SmartTable#property:x" 같은 이름이 SAPUI5 전용 라이브러리에 속하는지 */
export const isSapui5Only = (name) => RE.test(String(name));
