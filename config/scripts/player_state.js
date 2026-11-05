// Play-state poll as a bitmask: bit0 playing, bit1 player open (#/watch), bit2 text input focused,
// bit3 what is playing is a tile preview. Only the page types that show tiles count: a Short keeps the
// hash of Home, and an unknown page must hold the Deck awake rather than let it sleep mid-video.
// No params. Keyed on `activeElement`, which appears only here (the test double matches on it).
(function (p) {
  var v = document.querySelector('video');
  var playing = !!(v && !v.paused && !v.ended && v.readyState > 2);
  var open = !!v && location.hash.indexOf('/watch') >= 0;
  var a = document.activeElement;
  var t = !!(a && (a.isContentEditable || /^(input|textarea)$/i.test(a.tagName || '')));
  var preview = playing && !open && /WEB_PAGE_TYPE_(BROWSE|SEARCH|CHANNEL)\b/.test(document.body.className);
  return (playing ? 1 : 0) | (open ? 2 : 0) | (t ? 4 : 0) | (preview ? 8 : 0);
})
