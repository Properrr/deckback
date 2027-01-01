// Keep-alive for launcher overlays, injected at document-start. Leanback swaps page content and can
// detach our nodes: __dbKeepAlive(node) re-appends one whenever that happens, until __dbDropAlive(node).
// __dbKeptAlive(node) tells whether it will come back.
(function () {
  var kept = [];
  var observer = null;
  window.__dbKeepAlive = function (node) {
    if (kept.indexOf(node) === -1) kept.push(node);
    if (observer || !window.MutationObserver || !document.documentElement) return;
    try {
      observer = new MutationObserver(function () {
        for (var i = 0; i < kept.length; i++) {
          try {
            if (!kept[i].isConnected) document.documentElement.appendChild(kept[i]);
          } catch (_) {}
        }
      });
      observer.observe(document.documentElement, { childList: true });
    } catch (_) {}
  };
  window.__dbKeptAlive = function (node) {
    return !!observer && kept.indexOf(node) !== -1;
  };
  window.__dbDropAlive = function (node) {
    var i = kept.indexOf(node);
    if (i !== -1) kept.splice(i, 1);
  };
})();
