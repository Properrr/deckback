// Trackpad suppression, injected at document-start. Deckback's Steam layout has the trackpads send
// keypad arrows, which no other control sends. Capture-phase listeners drop those keys while
// window.__dbTrackpadsOff is set or the Settings menu is open, and otherwise hold a held edge to the
// D-pad's repeat rate. Pointer, click and wheel events are dropped with the flag too, for a layout
// that binds a trackpad to the mouse. Touch events and touch pointers pass, so the gesture router is
// unaffected. The flag starts from localStorage, so a document replaced without notice keeps the
// setting.
(function () {
  var W = window;
  try { W.__dbTrackpadsOff = W.localStorage.getItem('__dbTrackpadsOff') === '1'; } catch (_) {}
  var KILL = [
    'wheel', 'mousedown', 'mouseup', 'mousemove', 'click', 'dblclick', 'auxclick', 'contextmenu',
    'pointerdown', 'pointerup', 'pointermove'
  ];
  var drop = function (e) {
    if (!W.__dbTrackpadsOff || e.pointerType === 'touch') return;
    try { e.stopImmediatePropagation(); } catch (_) {}
    try { if (e.cancelable) e.preventDefault(); } catch (_) {}
  };
  for (var i = 0; i < KILL.length; i++) {
    try { W.addEventListener(KILL[i], drop, { capture: true, passive: false }); } catch (_) {}
  }

  var NUMPAD = 3;  // KeyboardEvent.DOM_KEY_LOCATION_NUMPAD
  var REPEAT_MS = 130;  // kRepeatMs in input.cpp; the OS repeats a held key every 40 ms
  var lastPress = -Infinity;
  var dropPadKey = function (e) {
    if (e.location !== NUMPAD) return;
    var menu = W.document && W.document.getElementById('__deckback_osd');
    var press = e.type === 'keydown';
    if (W.__dbTrackpadsOff || menu || (press && e.timeStamp - lastPress < REPEAT_MS)) {
      try { e.stopImmediatePropagation(); } catch (_) {}
      try { if (e.cancelable) e.preventDefault(); } catch (_) {}
    } else if (press) {
      lastPress = e.timeStamp;
    }
  };
  var KEYS = ['keydown', 'keypress', 'keyup'];
  for (var k = 0; k < KEYS.length; k++) {
    try { W.addEventListener(KEYS[k], dropPadKey, { capture: true, passive: false }); } catch (_) {}
  }
})();
