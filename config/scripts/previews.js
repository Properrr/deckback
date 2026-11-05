// Sets the mode tile_preview.js reads, here and for documents to come. p.mode: live, animated or off.
// Nothing reloads unless the mode was stored: a reload would forget it, and the launcher would send
// it again, forever.
(function (p) {
  var changed = window.__dbPreview !== p.mode;
  var stored = false;
  window.__dbPreview = p.mode;
  try { window.localStorage.setItem('__dbPreview', p.mode); stored = true; } catch (_) {}
  if (changed && stored && window.__dbPreviewReload) window.__dbPreviewReload();
  return true;
})
