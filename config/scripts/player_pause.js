// Suspend checkpoint: pause and return currentTime, or -1 when there is no video. No params.
// window.__dbResume tells player_play.js that the video was playing; a retried pause keeps it, and
// playing the video again ends it.
// Contains `pause()`, which the test double keys on.
(function (p) {
  var v = document.querySelector('video');
  if (!v) return -1;
  if (!v.paused) {
    window.__dbResume = true;
    v.addEventListener('play', function () { window.__dbResume = false; }, { once: true });
  }
  v.pause();
  return v.currentTime;
})
