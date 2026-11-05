// Overlay look, injected at document-start. TV identities outside Cobalt get a stylesheet built for
// weak hardware: text over video sits on a black box per line, and the dimming layer behind the
// overlay is opaque and hidden. This restores the look Cobalt gets. Leanback renames its classes
// between releases, so rules are matched by shape: a text box is a quality-tier rule painting solid
// black, and the dimming layer is the screen-sized, click-through, near-black class. Leanback renders
// that layer only under env_forceFullAnimation, which it reads from the URL: adding it here, before
// Leanback runs, covers every load of the app, however the load started.
(function () {
  var W = window;
  var FLAG = 'env_forceFullAnimation';
  var QUALITY = '.app-quality-root';
  var BLACK = 'rgb(0, 0, 0)';
  var LAYER_OPAQUE = 'rgb(11, 11, 11)';
  var LAYER_STATE_OPAQUE = 'rgb(15, 15, 15)';
  var LAYER = 'rgba(0, 0, 0, 0.3)';
  var LAYER_STATE = 'linear-gradient(transparent 45.21%, rgba(0, 0, 0, 0.44) 65.91%, rgb(0, 0, 0) 100%)';
  var TEXT_SHADOW = '0 0 .25rem rgba(0, 0, 0, .8)';
  var layer = null;

  var loc = W.location;
  if (W.top === W && loc.pathname === '/tv' && loc.search.indexOf(FLAG) < 0) {
    var query = (loc.search ? loc.search + '&' : '?') + FLAG + '=1';
    W.history.replaceState(W.history.state, '', loc.pathname + query + loc.hash);
  }

  var eachRule = function (visit) {
    var walk = function (list) {
      for (var i = list.cssRules.length - 1; i >= 0; i--) {
        var r = list.cssRules[i];
        if (r.selectorText && r.style) visit(r, list, i);
        else if (r.cssRules) walk(r);
      }
    };
    var sheets = W.document.styleSheets;
    for (var s = 0; s < sheets.length; s++) {
      try { walk(sheets[s]); } catch (_) {}
    }
  };

  var isLayer = function (r) {
    var s = r.style;
    return /^\.[\w-]+$/.test(r.selectorText) && s.pointerEvents === 'none' &&
      s.position === 'absolute' && s.height === '45rem' && s.width === '80rem' &&
      s.backgroundColor === LAYER_OPAQUE;
  };

  var onLayer = function (selector) {
    return !!layer && selector.slice(-layer.length) === layer;
  };

  // A compiled rule can group selectors, so what hides the layer is removed one selector at a time.
  var unhide = function (r, list, i) {
    var members = r.selectorText.split(',').map(function (m) { return m.trim(); });
    var kept = members.filter(function (m) { return !(onLayer(m) && m.indexOf(QUALITY) >= 0); });
    if (!kept.length) list.deleteRule(i);
    else if (kept.length < members.length) r.selectorText = kept.join(',');
  };

  var repair = function () {
    eachRule(function (r) { if (isLayer(r)) layer = r.selectorText; });
    eachRule(function (r, list, i) {
      var s = r.style, sel = r.selectorText, tier = sel.indexOf(QUALITY) >= 0;
      if (tier && s.backgroundColor === BLACK && (s.display === 'inline' || s.display === 'block')) {
        s.backgroundColor = 'transparent';
        s.textShadow = TEXT_SHADOW;
      } else if (sel === layer && s.backgroundColor === LAYER_OPAQUE) {
        s.backgroundColor = LAYER;
      } else if (onLayer(sel) && !tier && s.backgroundColor === LAYER_STATE_OPAQUE) {
        s.background = LAYER_STATE;
      } else if (tier && s.display === 'none') {
        unhide(r, list, i);
      }
    });
  };

  W.document.addEventListener('load', function (e) {
    if (e.target && e.target.tagName === 'LINK') repair();
  }, true);
  W.document.addEventListener('DOMContentLoaded', function () {
    repair();
    new W.MutationObserver(repair).observe(W.document.head, { childList: true });
  });
})();
