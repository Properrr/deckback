// Node test for config/scripts/overlay_style.js: which rules it rewrites, by shape, and which it must
// leave alone. Run: node tests/js/overlay_style.test.js   (also wired into ctest when node is present).
'use strict';
const fs = require('fs');
const path = require('path');

const body = fs.readFileSync(
  path.join(__dirname, '..', '..', 'config', 'scripts', 'overlay_style.js'), 'utf8');

let failures = 0;
function check(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); }
}

function sheet(rules) {
  return {
    cssRules: rules,
    deleteRule(i) { this.cssRules.splice(i, 1); },
  };
}

function rule(selectorText, style) {
  return { selectorText, style: Object.assign({}, style) };
}

const LAYER = {
  pointerEvents: 'none', position: 'absolute', height: '45rem', width: '80rem',
  backgroundColor: 'rgb(11, 11, 11)',
};

function load(sheets, opts) {
  opts = opts || {};
  const listeners = {};
  const observed = [];
  const replaced = [];
  const win = {
    location: Object.assign({ pathname: '/tv', search: '', hash: '#/' }, opts.location),
    history: { state: 'kept', replaceState(state, _, url) { replaced.push({ state, url }); } },
    document: {
      styleSheets: sheets,
      head: {},
      addEventListener(type, fn) { listeners[type] = fn; },
    },
    MutationObserver: function (fn) { this.observe = (node, opts) => observed.push({ node, opts, fn }); },
  };
  win.top = opts.frame ? {} : win;
  new Function('window', body)(win);
  return { fire: (type, e) => listeners[type](e || {}), observed, replaced };
}

function testAPageLoadRepairsTextBoxes() {
  const box = rule('.app-quality-root .a .b', { backgroundColor: 'rgb(0, 0, 0)', display: 'inline' });
  const block = rule('.app-quality-root .c', { backgroundColor: 'rgb(0, 0, 0)', display: 'block' });
  const p = load([sheet([box, block])]);
  p.fire('DOMContentLoaded');
  for (const r of [box, block]) {
    check(r.style.backgroundColor === 'transparent', r.selectorText + ' loses its box');
    check(r.style.textShadow, r.selectorText + ' gets a shadow to stay readable');
  }
}

function testRulesThatAreNotTextBoxesStay() {
  const notTier = rule('.page', { backgroundColor: 'rgb(0, 0, 0)', display: 'block' });
  const noDisplay = rule('.app-quality-root .x', { backgroundColor: 'rgb(0, 0, 0)' });
  const grey = rule('.app-quality-root .y', { backgroundColor: 'rgb(55, 55, 55)', display: 'inline' });
  const p = load([sheet([notTier, noDisplay, grey])]);
  p.fire('DOMContentLoaded');
  check(notTier.style.backgroundColor === 'rgb(0, 0, 0)', 'a black page outside the tier stays');
  check(noDisplay.style.backgroundColor === 'rgb(0, 0, 0)', 'a black rule that sets no display stays');
  check(grey.style.backgroundColor === 'rgb(55, 55, 55)', 'a grey badge stays');
}

function testTheDimmingLayerIsFoundByShape() {
  const base = rule('.abc123', LAYER);
  const state = rule('.st .abc123', { backgroundColor: 'rgb(15, 15, 15)' });
  const hide = rule('.app-quality-root .abc123', { display: 'none' });
  const hideState = rule('.app-quality-root .zz .abc123', { opacity: '1', display: 'none' });
  const fade = rule('.w5 .abc123', { opacity: '0' });
  const s = sheet([base, state, hide, hideState, fade]);
  load([s]).fire('DOMContentLoaded');
  check(base.style.backgroundColor === 'rgba(0, 0, 0, 0.3)', 'the layer turns translucent');
  check(/gradient/.test(state.style.background), 'its state rule gets the gradient back');
  check(s.cssRules.indexOf(hide) < 0 && s.cssRules.indexOf(hideState) < 0, 'nothing hides it any more');
  check(s.cssRules.indexOf(fade) >= 0 && fade.style.opacity === '0', 'Leanback still fades it');
}

function testALookalikeIsNotTheLayer() {
  const compound = rule('.a .b', LAYER);
  const small = rule('.c', Object.assign({}, LAYER, { height: '10rem' }));
  const clicks = rule('.d', Object.assign({}, LAYER, { pointerEvents: 'auto' }));
  load([sheet([compound, small, clicks])]).fire('DOMContentLoaded');
  for (const r of [compound, small, clicks]) {
    check(r.style.backgroundColor === 'rgb(11, 11, 11)', r.selectorText + ' is not the layer');
  }
}

function testOtherIdentitiesAreUntouched() {
  const fade = rule('.app-quality-root .q', { transition: 'opacity 0.2s' });
  const translucent = rule('.layer', Object.assign({}, LAYER, { backgroundColor: 'rgba(0, 0, 0, 0.3)' }));
  const s = sheet([fade, translucent]);
  load([s]).fire('DOMContentLoaded');
  check(s.cssRules.length === 2 && !fade.style.textShadow, 'a full-tier stylesheet needs no repair');
}

function testSheetsThatArriveLaterAreRepaired() {
  const first = sheet([rule('.abc', LAYER)]);
  const sheets = [first];
  const p = load(sheets);
  p.fire('DOMContentLoaded');
  check(p.observed.length === 1 && p.observed[0].opts.childList, 'it watches the head for new sheets');
  const hide = rule('.app-quality-root .abc', { display: 'none' });
  const box = rule('.app-quality-root .t', { backgroundColor: 'rgb(0, 0, 0)', display: 'inline' });
  const late = sheet([hide, box]);
  sheets.push(late);
  p.observed[0].fn();
  check(late.cssRules.indexOf(hide) < 0, 'a later sheet cannot hide the layer found earlier');
  check(box.style.backgroundColor === 'transparent', 'a later sheet loses its boxes');
}

function testALinkSheetIsRepairedWhenItLoads() {
  const box = rule('.app-quality-root .t', { backgroundColor: 'rgb(0, 0, 0)', display: 'inline' });
  const p = load([sheet([box])]);
  p.fire('load', { target: { tagName: 'IMG' } });
  check(box.style.backgroundColor === 'rgb(0, 0, 0)', 'an image load costs no scan');
  p.fire('load', { target: { tagName: 'LINK' } });
  check(box.style.backgroundColor === 'transparent', 'a stylesheet load does');
}

function testAnUnreadableSheetDoesNotStopTheRest() {
  const blocked = { get cssRules() { throw new Error('SecurityError'); } };
  const box = rule('.app-quality-root .t', { backgroundColor: 'rgb(0, 0, 0)', display: 'inline' });
  load([blocked, sheet([box])]).fire('DOMContentLoaded');
  check(box.style.backgroundColor === 'transparent', 'a cross-origin sheet is skipped');
}

function testRulesInsideMediaBlocksAreRepaired() {
  const box = rule('.app-quality-root .t', { backgroundColor: 'rgb(0, 0, 0)', display: 'inline' });
  load([sheet([{ cssRules: [box], deleteRule() {} }])]).fire('DOMContentLoaded');
  check(box.style.backgroundColor === 'transparent', 'a nested rule is reached');
}

function testEveryLoadOfTheAppAsksForFullAnimation() {
  const plain = load([], { location: { hash: '#/watch?v=x' } }).replaced;
  check(plain.length === 1 && plain[0].url === '/tv?env_forceFullAnimation=1#/watch?v=x',
    'a load of bare /tv gets the flag and keeps its hash');
  check(plain[0].state === 'kept', 'the history state survives');
  const query = load([], { location: { search: '?a=1' } }).replaced;
  check(query[0].url === '/tv?a=1&env_forceFullAnimation=1#/', 'an existing query stays');
  check(!load([], { location: { search: '?env_forceFullAnimation=1' } }).replaced.length, 'set once');
  check(!load([], { location: { pathname: '/other' } }).replaced.length, 'only the app');
  check(!load([], { frame: true }).replaced.length, 'only the top document');
}

function testAGroupLosesOnlyItsLayerMember() {
  for (const members of [
    ['.app-quality-root .menu', '.app-quality-root .L'],
    ['.app-quality-root .L', '.app-quality-root .menu'],
  ]) {
    const group = rule(members.join(','), { display: 'none' });
    const list = sheet([rule('.L', LAYER), group]);
    load([list]).fire('DOMContentLoaded');
    check(list.cssRules.indexOf(group) >= 0, 'the rule stays for its other member');
    check(group.selectorText === '.app-quality-root .menu', 'the layer is no longer hidden by it');
  }
}

testEveryLoadOfTheAppAsksForFullAnimation();
testAGroupLosesOnlyItsLayerMember();
testAPageLoadRepairsTextBoxes();
testRulesThatAreNotTextBoxesStay();
testTheDimmingLayerIsFoundByShape();
testALookalikeIsNotTheLayer();
testOtherIdentitiesAreUntouched();
testSheetsThatArriveLaterAreRepaired();
testALinkSheetIsRepairedWhenItLoads();
testAnUnreadableSheetDoesNotStopTheRest();
testRulesInsideMediaBlocksAreRepaired();

if (failures) {
  console.error(failures + ' failure(s)');
  process.exit(1);
}
console.log('overlay_style.test.js: ok');
