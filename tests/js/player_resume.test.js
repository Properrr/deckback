// Node test for the suspend/resume pair, config/scripts/player_pause.js and player_play.js: a wake
// resumes only a video the suspend itself paused.
// Run: node tests/js/player_resume.test.js   (also wired into ctest when node is present).
'use strict';
const fs = require('fs');
const path = require('path');

const load = (n) =>
  fs.readFileSync(path.join(__dirname, '..', '..', 'config', 'scripts', n + '.js'), 'utf8').trim();
const PAUSE = load('player_pause');
const PLAY = load('player_play');

let failures = 0;
function check(cond, msg) {
  if (!cond) {
    failures++;
    console.error('FAIL: ' + msg);
  }
}

function page(paused, hash) {
  const video = {
    paused, currentTime: 12, plays: 0,
    onPlay: null,
    addEventListener(type, fn) { this.onPlay = fn; },
    pause() { this.paused = true; },
    play() { this.paused = false; this.plays++; if (this.onPlay) this.onPlay(); },
  };
  global.window = {};
  global.location = { hash: hash || '#/watch?v=x' };
  global.document = { querySelector: () => video };
  return video;
}
const suspend = () => eval(PAUSE)({});
const resume = () => eval(PLAY)({});

{
  const v = page(false);
  check(suspend() === 12 && v.paused, 'suspend pauses and reports the position');
  suspend();  // the launcher retries a pause whose answer was lost
  check(resume() === true && !v.paused, 'a playing video resumes, even after a retried pause');
  v.pause();
  resume();
  check(v.paused, 'one suspend earns one resume');
}
{
  const v = page(true);
  suspend();
  check(resume() === true && v.plays === 0, 'a video the viewer had paused stays paused');
}
{
  const v = page(false);
  suspend();
  global.location.hash = '#/';
  check(resume() === false && v.plays === 0, 'nothing plays off the watch route');
}

{
  const v = page(false);
  suspend();
  v.play();  // the viewer resumes before our nudge arrives, or the nudge was lost
  v.pause();
  suspend();
  check(resume() === true && v.paused, 'a video the viewer played and paused since stays paused');
}

if (failures) {
  console.error(failures + ' failure(s)');
  process.exit(1);
}
console.log('player_resume: ok');
