// Node test for config/scripts/no_trackpad.js: what it drops, and what it must leave alone.
// Run: node tests/js/no_trackpad.test.js   (also wired into ctest when node is present).
'use strict';
const fs = require('fs');
const path = require('path');

const scripts = path.join(__dirname, '..', '..', 'config', 'scripts');
const body = fs.readFileSync(path.join(scripts, 'no_trackpad.js'), 'utf8');
const setter = fs.readFileSync(path.join(scripts, 'trackpads.js'), 'utf8').trim();

let failures = 0;
function check(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); }
}

function memoryStorage() {
  const m = {};
  return {
    getItem(k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
    setItem(k, v) { m[k] = String(v); },
  };
}

function load(storage) {
  const handlers = {};
  const win = {
    localStorage: storage === undefined ? memoryStorage() : storage,
    addEventListener(type, fn, opts) { handlers[type] = { fn, opts }; },
  };
  new Function('window', body)(win);
  win.fire = function (type, extra) {
    const e = Object.assign({
      type, cancelable: true, stopped: false, prevented: false,
      stopImmediatePropagation() { this.stopped = true; },
      preventDefault() { this.prevented = true; },
    }, extra);
    if (handlers[type]) handlers[type].fn(e);
    return e;
  };
  win.handlers = handlers;
  return win;
}

const POINTER = ['wheel', 'mousedown', 'mouseup', 'mousemove', 'click', 'dblclick', 'auxclick',
  'contextmenu', 'pointerdown', 'pointerup', 'pointermove'];

function testDormantUntilTheFlagIsSet() {
  const w = load();
  for (const type of POINTER) {
    const e = w.fire(type);
    check(!e.stopped && !e.prevented, type + ' passes while the flag is unset');
  }
}

function testDropsTrackpadInputWhenOff() {
  const w = load();
  w.__dbTrackpadsOff = true;
  for (const type of POINTER) {
    check(w.handlers[type], type + ' has a listener');
    const e = w.fire(type);
    check(e.stopped && e.prevented, type + ' is dropped while the flag is set');
  }
}

function testWheelListenerCanCancel() {
  const w = load();
  const o = w.handlers.wheel.opts;
  check(o.capture === true && o.passive === false, 'wheel is captured and not passive');
}

function testTouchStillReachesTheGestureRouter() {
  const w = load();
  w.__dbTrackpadsOff = true;
  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel'])
    check(!w.handlers[type], type + ' has no listener');
  const e = w.fire('pointerdown', { pointerType: 'touch' });
  check(!e.stopped && !e.prevented, 'a touch pointer passes');
}

function testFlagIsReadPerEvent() {
  const w = load();
  w.__dbTrackpadsOff = true;
  check(w.fire('wheel').stopped, 'dropped while off');
  w.__dbTrackpadsOff = false;
  check(!w.fire('wheel').stopped, 'turning trackpads back on needs no reload');
}

function setFlag(win, off) {
  new Function('window', 'return (\n' + setter + '\n)')(win)({ off });
}

// A same-URL reload replaces the document with no signal to the launcher.
function testAReplacedDocumentKeepsTheSetting() {
  const storage = memoryStorage();
  const first = load(storage);
  setFlag(first, true);
  const reloaded = load(storage);
  check(reloaded.fire('wheel').stopped, 'a fresh document starts with trackpads off');
  setFlag(reloaded, false);
  check(!load(storage).fire('wheel').stopped, 'and turning them on carries over too');
}

function testBlockedStorageStaysDormantAndWorks() {
  const blocked = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  const w = load(blocked);
  check(!w.fire('wheel').stopped, 'blocked storage reads as trackpads on');
  setFlag(w, true);
  check(w.fire('wheel').stopped, 'the launcher can still set the flag');
}

testAReplacedDocumentKeepsTheSetting();
function press(w, key, code, location, timeStamp) {
  return w.fire('keydown', { key, code, location, timeStamp });
}

function testPadKeysFollowTheFlag() {
  const w = load();
  check(!press(w, 'ArrowUp', 'Numpad8', 3, 0).stopped, 'a pad key passes while trackpads are on');
  w.__dbTrackpadsOff = true;
  for (const type of ['keydown', 'keypress', 'keyup']) {
    const e = w.fire(type, { key: 'ArrowUp', code: 'Numpad8', location: 3, timeStamp: 1000 });
    check(e.stopped && e.prevented, type + ' of a pad key is dropped while off');
  }
}

function testDropsTheKeypadWithNumLockOnToo() {
  const w = load();
  w.__dbTrackpadsOff = true;
  check(press(w, '8', 'Numpad8', 3, 0).stopped, 'a keypad digit is dropped while off');
}

function testDpadArrowsAlwaysPass() {
  const w = load();
  w.__dbTrackpadsOff = true;
  const e = press(w, 'ArrowUp', 'ArrowUp', 0, 0);
  check(!e.stopped && !e.prevented, 'a plain arrow passes while off');
}

function testPadKeysAreDroppedBehindTheMenu() {
  const w = load();
  w.document = { getElementById: (id) => (id === '__deckback_osd' ? {} : null) };
  check(press(w, 'ArrowUp', 'Numpad8', 3, 0).stopped, 'a pad key is dropped with the menu open');
  check(!press(w, 'ArrowUp', 'ArrowUp', 0, 0).stopped, 'a plain arrow still drives the menu');
}

function testHeldPadKeyRepeatsAtTheDpadRate() {
  const w = load();
  const held = [0, 40, 80, 120, 160, 200, 240, 280, 320].filter(
    (t) => !press(w, 'ArrowDown', 'Numpad2', 3, t).stopped);
  check(held.join() === '0,160,320', 'a 40 ms repeat is held to at least 130 ms apart: ' + held);
  const e = w.fire('keyup', { key: 'ArrowDown', code: 'Numpad2', location: 3, timeStamp: 330 });
  check(!e.stopped, 'the release is never throttled');
}

testPadKeysFollowTheFlag();
testDropsTheKeypadWithNumLockOnToo();
testDpadArrowsAlwaysPass();
testPadKeysAreDroppedBehindTheMenu();
testHeldPadKeyRepeatsAtTheDpadRate();
testBlockedStorageStaysDormantAndWorks();
testDormantUntilTheFlagIsSet();
testDropsTrackpadInputWhenOff();
testWheelListenerCanCancel();
testTouchStillReachesTheGestureRouter();
testFlagIsReadPerEvent();

if (failures) {
  console.error(failures + ' failure(s)');
  process.exit(1);
}
console.log('no_trackpad.test.js: ok');
