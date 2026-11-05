// Sets the flag no_trackpad.js reads, here and for documents to come. p.off: true drops trackpad
// input.
(function (p) {
  window.__dbTrackpadsOff = !!p.off;
  try { window.localStorage.setItem('__dbTrackpadsOff', p.off ? '1' : '0'); } catch (_) {}
  return true;
})
