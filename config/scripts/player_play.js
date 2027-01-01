// Resume nudge: play() a video that player_pause.js paused, so one the viewer had paused stays paused.
// Returns whether a video element was present. No params.
// Contains `play()`, which the test double keys on.
(function (p) {
  var resume = window.__dbResume;
  window.__dbResume = false;
  // Off the watch route the last video's player is still in the DOM, backgrounded; playing it would
  // play audibly out of view.
  if (location.hash.indexOf('/watch') < 0) return false;
  var v = document.querySelector('video');
  if (v && v.paused && resume) { v.play(); }
  return !!v;
})
