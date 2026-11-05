// Node test for config/scripts/tile_preview.js and previews.js: the three modes, and the races between
// a slow search answer and a selection that has moved on.
// Run: node tests/js/tile_preview.test.js   (also wired into ctest when node is present).
'use strict';
const fs = require('fs');
const path = require('path');

const scripts = path.join(__dirname, '..', '..', 'config', 'scripts');
const body = fs.readFileSync(path.join(scripts, 'tile_preview.js'), 'utf8');
const setter = fs.readFileSync(path.join(scripts, 'previews.js'), 'utf8').trim();
const playerState = fs.readFileSync(path.join(scripts, 'player_state.js'), 'utf8').trim();

let failures = 0;
function check(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); }
}

const INLINE = '{"onFocusCommand":{"startInlinePlaybackCommand":{"delayMs":3000}}}';
const CLIP = 'https://i.ytimg.com/an_webp/aaaaaaaaaaa/mqdefault_6s.webp?du=3000\\u0026sqp=x\\u0026rs=y';

function memoryStorage(seed) {
  const m = Object.assign({}, seed);
  return {
    getItem(k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
    setItem(k, v) { m[k] = String(v); },
  };
}

function thumb(id) {
  const node = {
    style: { backgroundImage: 'url("https://i.ytimg.com/vi/' + id + '/hqdefault.jpg?sqp=1")' },
    children: [],
    appendChild(c) { this.children.push(c); c.parentNode = this; },
    removeChild(c) { this.children.splice(this.children.indexOf(c), 1); c.parentNode = null; },
  };
  return node;
}

function tile(t) {
  return { querySelectorAll: (s) => (s === 'ytlr-thumbnail-details' ? [t] : []) };
}

function load(opts) {
  opts = opts || {};
  const docListeners = {};
  const winListeners = {};
  const timers = [];
  const searches = [];
  function XHR(url, text) { this.responseURL = url; this.text = text; }
  Object.defineProperty(XHR.prototype, 'responseText', {
    configurable: true, get() { return this.text; } });
  Object.defineProperty(XHR.prototype, 'response', {
    configurable: true, get() { return this.text; } });
  const win = {
    XMLHttpRequest: XHR,
    AbortController,
    localStorage: opts.storage === undefined ? memoryStorage(opts.seed) : opts.storage,
    location: { hash: '#/', reloads: 0, reload() { this.reloads++; } },
    addEventListener(type, fn) { winListeners[type] = fn; },
    setTimeout(fn) { timers.push(fn); return timers.length; },
    clearTimeout(id) { if (id) timers[id - 1] = null; },
    fetch(url, init) {
      return new Promise((resolve, reject) => searches.push({ url, init, resolve, reject }));
    },
    document: {
      body: { className: (opts.page || 'WEB_PAGE_TYPE_BROWSE') + ' landscape' },
      addEventListener(type, fn) { docListeners[type] = fn; },
      createElement() {
        return {
          style: { setProperty() {} },
          listeners: {},
          addEventListener(type, fn) { this.listeners[type] = fn; },
          set src(v) { this.url = v; win.images.push(this); },
        };
      },
    },
    images: [],
  };
  new Function('window', body)(win);
  win.select = (t) => docListeners.focusin({ target: tile(t) });
  win.elapse = () => { const run = timers.splice(0).filter(Boolean); run.forEach((f) => f()); };
  win.answer = (text) => {
    const s = searches.shift();
    s.resolve({ ok: true, text: () => Promise.resolve(text) });
    return new Promise((done) => setImmediate(done));
  };
  win.refuse = () => {
    searches.shift().resolve({ ok: false, text: () => Promise.resolve('<html>too many requests') });
    return new Promise((done) => setImmediate(done));
  };
  win.selectGroup = (thumbs) => docListeners.focusin({ target: { querySelectorAll: () => thumbs } });
  win.searches = searches;
  win.leaveFor = (page) => { win.document.body.className = page + ' landscape'; };
  win.xhr = (url, text) => new XHR(url, text);
  return win;
}

function clipFor(id) {
  return '"url":"' + CLIP.replace('aaaaaaaaaaa', id) + '"';
}

function setMode(win, mode) {
  return new Function('window', 'var set = ' + setter + ';\nreturn set({"mode":"' + mode + '"});')(win);
}

async function testTheIdIsSearchedForAsAPhrase() {
  const w = load();
  w.select(thumb('-aaaaaaaaaa'));
  w.elapse();
  check(JSON.parse(w.searches[0].init.body).query === '"-aaaaaaaaaa"',
    'a leading dash must not read as excluding the id');
}

async function testARefusedSearchIsNotRememberedAsNoClip() {
  const w = load();
  w.select(thumb('aaaaaaaaaaa'));
  w.elapse();
  await w.refuse();
  w.select(thumb('aaaaaaaaaaa'));
  w.elapse();
  check(w.searches.length === 1, 'the next dwell asks again');
}

async function testAClipThatFailsToLoadIsForgotten() {
  const w = load();
  w.select(thumb('aaaaaaaaaaa'));
  w.elapse();
  await w.answer(clipFor('aaaaaaaaaaa'));
  w.images[0].listeners.error();
  w.select(thumb('aaaaaaaaaaa'));
  w.elapse();
  check(w.searches.length === 1, 'an expired URL is looked up again');
}

async function testMovingOnAbortsTheSearch() {
  const w = load();
  w.select(thumb('aaaaaaaaaaa'));
  w.elapse();
  const pending = w.searches[0];
  w.select(thumb('bbbbbbbbbbb'));
  check(pending.init.signal.aborted, 'an answer nobody will show is not downloaded');
}

function testFocusOnAGroupOfTilesShowsNothing() {
  const w = load();
  w.selectGroup([thumb('aaaaaaaaaaa'), thumb('bbbbbbbbbbb')]);
  w.elapse();
  check(w.searches.length === 0, 'a row is not a selected video');
}

async function testNeighboursSeenAgainDoNotFillTheCache() {
  const w = load();
  for (let i = 0; i < 40; i++) {
    const id = String(i).padStart(11, 'x');
    w.select(thumb(id));
    w.elapse();
    await w.answer(clipFor(id) + Array(20).fill(clipFor('nnnnnnnnnnn')).join(','));
  }
  w.select(thumb('nnnnnnnnnnn'));
  w.elapse();
  check(w.searches.length === 0, 'the neighbour is still cached');
}

function testChangingTheModeAndBackDuringAVideoReloadsNothing() {
  const w = load({ page: 'WEB_PAGE_TYPE_WATCH' });
  setMode(w, 'live');
  setMode(w, 'animated');
  w.leaveFor('WEB_PAGE_TYPE_BROWSE');
  w.select(thumb('aaaaaaaaaaa'));
  check(w.location.reloads === 0, 'the tiles already have this mode');
}

function testAPageWithoutABodyIsNotBrowsing() {
  const w = load();
  w.document.body = null;
  setMode(w, 'live');
  check(w.location.reloads === 0, 'the call survives and waits');
}

function testDefaultsToAnimated() {
  check(load().__dbPreview === 'animated', 'no stored choice means animated');
  check(load({ storage: null }).__dbPreview === 'animated', 'blocked storage means animated');
  check(load({ seed: { __dbPreview: 'off' } }).__dbPreview === 'off', 'a stored choice is honoured');
}

function testOnlyLiveKeepsTheServersPreviewCommand() {
  const api = 'https://www.youtube.com/youtubei/v1/browse';
  for (const mode of ['animated', 'off']) {
    const w = load({ seed: { __dbPreview: mode } });
    const x = w.xhr(api, INLINE);
    check(x.responseText.indexOf('startInlinePlaybackCommand') < 0, mode + ' strips it from responseText');
    check(x.response.indexOf('startInlinePlaybackCommand') < 0, mode + ' strips it from response');
    const p = w.xhr(api, '{"startPlaybackPreviewCommand":{}}');
    check(p.responseText.indexOf('startPlaybackPreviewCommand') < 0, mode + ' strips the other command');
    check(JSON.parse(x.responseText).onFocusCommand, mode + ' leaves valid JSON');
  }
  const live = load({ seed: { __dbPreview: 'live' } });
  check(live.xhr(api, INLINE).responseText === INLINE, 'live leaves it alone');
}

function testOtherResponsesPassUntouched() {
  const w = load({ seed: { __dbPreview: 'off' } });
  check(w.xhr('https://www.youtube.com/other', INLINE).responseText === INLINE, 'only the API is touched');
  const binary = {};
  const x = w.xhr('https://www.youtube.com/youtubei/v1/x', binary);
  check(x.response === binary, 'a non-text response passes through');
}

async function testAnimatedShowsTheClipAfterADwell() {
  const w = load();
  const t = thumb('aaaaaaaaaaa');
  w.select(t);
  check(w.searches.length === 0, 'a pass over a tile costs no search');
  w.elapse();
  check(w.searches.length === 1, 'a dwell does');
  const init = w.searches[0].init;
  check(init.credentials === 'omit', 'the search is signed out, so it reaches no account history');
  check(JSON.parse(init.body).query === '"aaaaaaaaaaa"', 'it asks for the tile\'s video');
  await w.answer(clipFor('aaaaaaaaaaa'));
  check(w.images.length === 1, 'the clip is requested');
  check(w.images[0].url.indexOf('\\u0026') < 0 && w.images[0].url.indexOf('&sqp=') > 0, 'the URL is decoded');
  check(t.children.length === 0, 'nothing is shown until it has loaded');
  w.images[0].listeners.load();
  check(t.children.length === 1, 'then it sits on the tile');
}

async function testALateAnswerCannotPaintAnotherTile() {
  const w = load();
  const a = thumb('aaaaaaaaaaa');
  const b = thumb('bbbbbbbbbbb');
  w.select(a);
  w.elapse();
  w.select(b);
  await w.answer(clipFor('aaaaaaaaaaa'));
  check(w.images.length === 0, 'an answer for a tile left behind shows nothing');
}

async function testALateImageCannotPaintAnotherTile() {
  const w = load();
  const a = thumb('aaaaaaaaaaa');
  w.select(a);
  w.elapse();
  await w.answer(clipFor('aaaaaaaaaaa'));
  w.select(thumb('bbbbbbbbbbb'));
  w.images[0].listeners.load();
  check(a.children.length === 0, 'an image loaded after the selection moved stays off the page');
}

async function testMovingOnRemovesTheClip() {
  const w = load();
  const a = thumb('aaaaaaaaaaa');
  w.select(a);
  w.elapse();
  await w.answer(clipFor('aaaaaaaaaaa'));
  w.images[0].listeners.load();
  w.select(thumb('bbbbbbbbbbb'));
  check(a.children.length === 0, 'the clip goes with the selection');
}

async function testAClipStopsOnATileLeftSelected() {
  const w = load();
  const a = thumb('aaaaaaaaaaa');
  w.select(a);
  w.elapse();
  await w.answer(clipFor('aaaaaaaaaaa'));
  w.images[0].listeners.load();
  w.elapse();
  check(a.children.length === 0, 'it does not loop for ever');
}

async function testOneSearchServesItsNeighbours() {
  const w = load();
  w.select(thumb('aaaaaaaaaaa'));
  w.elapse();
  await w.answer(clipFor('aaaaaaaaaaa') + clipFor('bbbbbbbbbbb'));
  w.select(thumb('bbbbbbbbbbb'));
  w.elapse();
  await new Promise((done) => setImmediate(done));
  check(w.searches.length === 0, 'a clip already seen costs no search');
  check(w.images.length === 2, 'and is shown');
}

async function testAVideoWithoutAClipIsSearchedOnce() {
  const w = load();
  const a = thumb('aaaaaaaaaaa');
  w.select(a);
  w.elapse();
  await w.answer('{"nothing":"here"}');
  check(w.images.length === 0, 'it keeps its still image');
  w.select(a);
  w.elapse();
  await new Promise((done) => setImmediate(done));
  check(w.searches.length === 0, 'the miss is remembered');
}

async function testAFailedSearchIsHarmless() {
  const w = load();
  w.select(thumb('aaaaaaaaaaa'));
  w.elapse();
  w.searches.shift().reject(new Error('offline'));
  await new Promise((done) => setImmediate(done));
  check(w.images.length === 0, 'a network failure shows nothing and throws nothing');
}

function testOnlyAnimatedSearches() {
  for (const mode of ['live', 'off']) {
    const w = load({ seed: { __dbPreview: mode } });
    w.select(thumb('aaaaaaaaaaa'));
    w.elapse();
    check(w.searches.length === 0, mode + ' makes no search');
  }
}

function testClipsOnlyWhereThereAreTiles() {
  for (const page of ['WEB_PAGE_TYPE_WATCH', 'WEB_PAGE_TYPE_SHORTS', 'WEB_PAGE_TYPE_SOMETHING_NEW']) {
    const w = load({ page });
    w.select(thumb('aaaaaaaaaaa'));
    w.elapse();
    check(w.searches.length === 0, page + ' makes no search');
  }
  for (const page of ['WEB_PAGE_TYPE_SEARCH', 'WEB_PAGE_TYPE_CHANNEL']) {
    const w = load({ page });
    w.select(thumb('aaaaaaaaaaa'));
    w.elapse();
    check(w.searches.length === 1, page + ' previews its tiles');
  }
}

function testATileWithoutAVideoIsIgnored() {
  const w = load();
  const channel = thumb('x');
  channel.style.backgroundImage = 'url("https://yt3.ggpht.com/abc=s176")';
  w.select(channel);
  w.elapse();
  check(w.searches.length === 0, 'a channel tile has no clip to find');
}

function testAChangeReloadsTheTiles() {
  const w = load();
  setMode(w, 'off');
  check(w.__dbPreview === 'off', 'the mode is set');
  check(w.localStorage.getItem('__dbPreview') === 'off', 'and stored');
  check(w.location.reloads === 1, 'and the tiles on the page reload');
  setMode(w, 'off');
  check(w.location.reloads === 1, 'sending the same mode again reloads nothing');
}

function testAChangeWaitsForAVideoToEnd() {
  for (const page of ['WEB_PAGE_TYPE_WATCH', 'WEB_PAGE_TYPE_SHORTS']) {
    const w = load({ page });
    setMode(w, 'off');
    check(w.location.reloads === 0, page + ' is not interrupted');
    w.select(thumb('aaaaaaaaaaa'));
    check(w.location.reloads === 0, 'nor by focus moving inside the player');
    w.leaveFor('WEB_PAGE_TYPE_BROWSE');
    w.select(thumb('aaaaaaaaaaa'));
    check(w.location.reloads === 1, 'leaving it applies the change');
    w.select(thumb('bbbbbbbbbbb'));
    check(w.location.reloads === 1, 'once');
  }
}

function bits(page, opts) {
  const video = Object.assign({ paused: false, ended: false, readyState: 4 }, opts);
  const document = {
    querySelector: () => video,
    activeElement: { tagName: 'DIV' },
    body: { className: page + ' landscape' },
  };
  return new Function('document', 'location', 'var f = ' + playerState + ';\nreturn f({});')(
    document, { hash: video.hash || '#/' });
}

function testOnlyATilePreviewLetsTheDeckSleep() {
  check(bits('WEB_PAGE_TYPE_BROWSE') & 8, 'a video playing on Home is a preview');
  check(bits('WEB_PAGE_TYPE_SEARCH') & 8, 'and in search results');
  check(!(bits('WEB_PAGE_TYPE_SHORTS') & 8), 'a Short is not, though it has the hash of Home');
  check(!(bits('WEB_PAGE_TYPE_WATCH') & 8), 'a video in the player is not');
  check(!(bits('WEB_PAGE_TYPE_SOMETHING_NEW') & 8), 'an unknown page keeps the Deck awake');
  check(!(bits('WEB_PAGE_TYPE_BROWSE', { paused: true }) & 8), 'nothing playing is no preview');
  check(!(bits('WEB_PAGE_TYPE_BROWSE', { hash: '#/watch?v=x' }) & 8),
    'a video at a watch route stays a video while the page class lags');
}

function testBlockedStorageCannotLoop() {
  const w = load({ storage: { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } } });
  setMode(w, 'off');
  check(w.__dbPreview === 'off', 'the mode still applies to this document');
  check(w.location.reloads === 0, 'but a reload would forget it and come straight back');
}

(async () => {
  testDefaultsToAnimated();
  testOnlyLiveKeepsTheServersPreviewCommand();
  testOtherResponsesPassUntouched();
  await testAnimatedShowsTheClipAfterADwell();
  await testALateAnswerCannotPaintAnotherTile();
  await testALateImageCannotPaintAnotherTile();
  await testMovingOnRemovesTheClip();
  await testAClipStopsOnATileLeftSelected();
  await testOneSearchServesItsNeighbours();
  await testAVideoWithoutAClipIsSearchedOnce();
  await testAFailedSearchIsHarmless();
  testOnlyAnimatedSearches();
  testClipsOnlyWhereThereAreTiles();
  testATileWithoutAVideoIsIgnored();
  testAChangeReloadsTheTiles();
  testAChangeWaitsForAVideoToEnd();
  testOnlyATilePreviewLetsTheDeckSleep();
  testBlockedStorageCannotLoop();
  await testTheIdIsSearchedForAsAPhrase();
  await testARefusedSearchIsNotRememberedAsNoClip();
  await testAClipThatFailsToLoadIsForgotten();
  await testMovingOnAbortsTheSearch();
  testFocusOnAGroupOfTilesShowsNothing();
  await testNeighboursSeenAgainDoNotFillTheCache();
  testChangingTheModeAndBackDuringAVideoReloadsNothing();
  testAPageWithoutABodyIsNotBrowsing();
  if (failures) {
    console.error(failures + ' failure(s)');
    process.exit(1);
  }
  console.log('tile_preview.test.js: ok');
})();
