// Tile previews, injected at document-start. window.__dbPreview says what a selected tile does:
//   live      Leanback's own inline playback, with sound
//   animated  the video's moving thumbnail, over the tile's image
//   off       nothing
// The server asks for live preview in each tile's data, so every mode but live renames those commands
// in the API responses, which Leanback then ignores. The TV client is never sent a moving thumbnail:
// animated mode finds it with a signed-out web search for the video id, so no search reaches the
// account's history, and a video without one keeps its still image. The mode starts from localStorage.
(function () {
  var W = window;
  var KEY = '__dbPreview';
  var DWELL_MS = 800;     // a pause on a tile, not a pass over it
  var SHOW_MS = 15000;    // the clip loops: stop it for a tile left selected
  var MAX_URLS = 500;
  var WEB_CLIENT = { clientName: 'WEB', clientVersion: '2.20261101.00.00', hl: 'en', gl: 'US' };
  var COMMANDS = /"start(InlinePlayback|PlaybackPreview)Command"/g;
  var CLIP = /https:\/\/i\.ytimg\.com\/an_webp\/([\w-]{11})\/[^"]+/g;
  var VIDEO_ID = /\/vi(?:_webp)?\/([\w-]{11})\//;

  W.__dbPreview = 'animated';
  try { W.__dbPreview = W.localStorage.getItem(KEY) || 'animated'; } catch (_) {}

  var strip = function (xhr, body) {
    if (W.__dbPreview === 'live' || typeof body !== 'string') return body;
    if ((xhr.responseURL || '').indexOf('/youtubei/v1/') < 0) return body;
    return body.replace(COMMANDS, '"db$1Off"');
  };
  ['responseText', 'response'].forEach(function (name) {
    var proto = W.XMLHttpRequest.prototype;
    var real = Object.getOwnPropertyDescriptor(proto, name);
    Object.defineProperty(proto, name, {
      configurable: true,
      get: function () { return strip(this, real.get.call(this)); }
    });
  });

  var clips = {};
  var clipCount = 0;
  var remember = function (id, url) {
    if (!(id in clips)) clipCount++;
    clips[id] = url;
  };
  var search = null;
  // The id is a phrase because a leading '-' would otherwise exclude it. A refused search says nothing
  // about the video, so only a real answer is remembered.
  var lookup = function (id) {
    if (id in clips) return Promise.resolve(clips[id]);
    search = new W.AbortController();
    return W.fetch('/youtubei/v1/search?prettyPrint=false', {
      method: 'POST',
      credentials: 'omit',
      signal: search.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context: { client: WEB_CLIENT }, query: '"' + id + '"' })
    }).then(function (r) {
      if (!r.ok) return '';
      return r.text().then(function (text) {
        if (clipCount > MAX_URLS) { clips = {}; clipCount = 0; }
        var m;
        CLIP.lastIndex = 0;
        while ((m = CLIP.exec(text))) remember(m[1], m[0].replace(/\\u0026/g, '&'));
        if (!(id in clips)) remember(id, '');
        return clips[id];
      });
    }).catch(function () { return ''; });
  };

  var browsing = function () {
    var body = W.document.body;
    return !!body && /WEB_PAGE_TYPE_(BROWSE|SEARCH|CHANNEL)\b/.test(body.className);
  };
  var turn = 0;
  var dwell = 0;
  var expiry = 0;
  var shown = null;

  var hide = function () {
    turn++;
    if (search) search.abort();
    search = null;
    W.clearTimeout(dwell);
    W.clearTimeout(expiry);
    if (shown && shown.parentNode) shown.parentNode.removeChild(shown);
    shown = null;
  };

  var show = function (thumb, id, mine) {
    var img = W.document.createElement('img');
    var css = {
      position: 'absolute', top: '0', left: '0', width: '100%', height: '100%',
      'object-fit': 'cover', 'border-radius': 'inherit', 'pointer-events': 'none'
    };
    for (var k in css) img.style.setProperty(k, css[k]);
    img.addEventListener('load', function () {
      if (mine !== turn) return;
      thumb.appendChild(img);
      shown = img;
      expiry = W.setTimeout(hide, SHOW_MS);
    });
    img.addEventListener('error', function () { delete clips[id]; });
    img.src = clips[id];
  };

  // Tiles already on the page keep the mode they loaded under, so a change reloads them. A video
  // playing is left alone until the viewer leaves it, which focus shows: a Short keeps Home's hash.
  var loaded = W.__dbPreview;
  var stale = false;
  W.__dbPreviewReload = function () {
    stale = W.__dbPreview !== loaded;
    if (stale && browsing()) W.location.reload();
  };

  W.document.addEventListener('focusin', function (e) {
    hide();
    if (stale && browsing()) {
      stale = false;
      W.location.reload();
      return;
    }
    if (W.__dbPreview !== 'animated' || !browsing() || !e.target || !e.target.querySelectorAll) return;
    var thumbs = e.target.querySelectorAll('ytlr-thumbnail-details');
    if (thumbs.length !== 1) return;
    var thumb = thumbs[0];
    var id = VIDEO_ID.exec(thumb.style.backgroundImage || '');
    if (!id) return;
    var mine = turn;
    dwell = W.setTimeout(function () {
      lookup(id[1]).then(function (url) {
        if (url && mine === turn) show(thumb, id[1], mine);
      });
    }, DWELL_MS);
  }, true);
})();
