"""Tile previews and the player overlay's look, against real Leanback.

The mode is changed through the real Settings menu: the launcher re-sends its own value after every
load, so a mode set from here would not survive the reload it causes.
"""

from __future__ import annotations

import time

import pytest

from lib import probes
from lib import uinput as u

SETTLE_S = 0.25
DWELL_S = 6.0  # past Leanback's 3 s preview delay and our lookup
LIVE_DELAY_S = 3.5  # past Leanback's 3 s preview delay

PLAYING = "(function(){var v=document.querySelector('video');return !!v&&!v.paused&&v.readyState>2;})()"
CLIP_SHOWN = "!!document.querySelector('ytlr-thumbnail-details img[src*=\"an_webp\"]')"
OSD_PRESENT = "!!document.getElementById('__deckback_osd')"
ON_WATCH_PAGE = "/WEB_PAGE_TYPE_WATCH\\b/.test(document.body.className)"
DIM_LAYERS = (
    "[].filter.call(document.querySelectorAll('*'),function(e){var s=getComputedStyle(e);"
    "return s.backgroundColor==='rgba(0, 0, 0, 0.3)'&&s.pointerEvents==='none'&&e.offsetWidth>1000;})"
    ".length"
)
NO_AD = "!document.querySelector('.html5-video-player.ad-showing')"
BOXED_TEXT = (
    "(function(){var seen=0,boxed=0;[].forEach.call(document.querySelectorAll('yt-formatted-string,"
    "ytlr-progress-bar span'),function(e){if(!(e.textContent||'').trim()||!e.getClientRects().length)"
    "return;seen++;"
    "if(getComputedStyle(e).backgroundColor==='rgb(0, 0, 0)')boxed++});return [seen,boxed];})()"
)


def _press(pad, code):
    pad.send(u.press(code))
    time.sleep(SETTLE_S)


def _dpad(pad, dx, dy):
    pad.send(u.dpad(dx, dy))
    time.sleep(SETTLE_S)


def _pick(leanback, pad, mode):
    """Walk the menu to Settings > Browsing and step the row to `mode`."""
    if leanback.evaluate("window.__dbPreview") == mode:
        return
    _press(pad, u.BTN_START)
    assert leanback.wait_for(OSD_PRESENT, timeout=5), "Menu did not open the OSD"
    for _ in range(3):  # Keys -> Captions -> Controls -> Browsing
        _dpad(pad, 1, 0)
    _dpad(pad, 0, 1)
    for _ in range(3):
        if leanback.evaluate(
            "(document.querySelector('#__deckback_osd .cnote')||{}).textContent||''"
        ) and _shown(leanback) == mode:
            break
        _dpad(pad, 1, 0)
    assert _shown(leanback) == mode, f"the menu row never reached {mode}"
    leanback.evaluate("window.__dbBeforeReload=true")
    _press(pad, u.BTN_EAST)
    assert leanback.wait_for(f"window.__dbPreview === {mode!r}", timeout=15), "the mode did not apply"
    assert leanback.wait_for(f"!window.__dbBeforeReload && {probes.TILE_FOCUSED_EXPR}", timeout=25), (
        "Home did not come back after the reload"
    )


def _shown(leanback):
    label = leanback.evaluate(
        "(function(){var r=document.querySelector('#__deckback_osd .crow .cval');"
        "return r?r.textContent:'';})()"
    ) or ""
    return next((m for m in ("animated", "live", "off") if m in label.lower()), "")


def _select_a_new_tile(leanback):
    leanback.dispatch_key("ArrowRight")


@pytest.fixture()
def home(leanback, pad):
    """Home with tiles, and the user's mode put back afterwards."""
    if leanback.evaluate(probes.ACCOUNT_PICKER_EXPR):
        pytest.skip("Leanback is on the account picker (environment): pick a profile on the Deck first")
    if not probes.leave_player(leanback):
        pytest.skip("no tiles here (environment): a signed-out session has no feed")
    was = leanback.evaluate("window.__dbPreview")
    yield leanback
    _pick(leanback, pad, was)


@pytest.mark.gate
@pytest.mark.uinput
def test_animated_shows_a_clip_and_no_video(home, pad):
    _pick(home, pad, "animated")
    _select_a_new_tile(home)
    assert home.wait_for(CLIP_SHOWN, timeout=DWELL_S), "no moving thumbnail appeared on the selected tile"
    time.sleep(LIVE_DELAY_S)
    assert not home.evaluate(PLAYING), "a live preview started in animated mode"


@pytest.mark.gate
@pytest.mark.uinput
def test_off_shows_neither(home, pad):
    _pick(home, pad, "off")
    _select_a_new_tile(home)
    time.sleep(DWELL_S)
    assert not home.evaluate(CLIP_SHOWN), "a clip appeared with previews off"
    assert not home.evaluate(PLAYING), "a live preview started with previews off"


@pytest.mark.gate
@pytest.mark.uinput
def test_live_plays_the_video_on_the_tile(home, pad):
    _pick(home, pad, "live")
    _select_a_new_tile(home)
    assert home.wait_for(PLAYING, timeout=DWELL_S + LIVE_DELAY_S), "no live preview started in live mode"
    assert not home.evaluate(CLIP_SHOWN), "a clip appeared in live mode"


@pytest.mark.gate
def test_no_black_boxes_behind_text_over_video(leanback):
    """Every element with text over the player must be free of the low-tier text box."""
    if leanback.evaluate(probes.ACCOUNT_PICKER_EXPR):
        pytest.skip("Leanback is on the account picker (environment): pick a profile on the Deck first")
    leanback.evaluate("location.hash='#/watch?v=X5xlTpuiRCE'")
    assert leanback.wait_for(PLAYING, timeout=25), "the video did not start"
    assert leanback.wait_for(NO_AD, timeout=75), "the ad never ended"
    assert leanback.wait_for(PLAYING, timeout=25), "the video did not resume after the ad"
    leanback.evaluate("document.querySelector('video').pause();true")
    leanback.dispatch_key("ArrowUp")
    time.sleep(2.5)
    assert leanback.evaluate(ON_WATCH_PAGE), "the pause screen is not up"
    seen, boxed = leanback.evaluate(BOXED_TEXT)
    assert seen > 0, "no text over the player: the pause screen never opened"
    assert boxed == 0, f"{boxed} of {seen} text elements still sit on a black box"
    assert leanback.evaluate(DIM_LAYERS) > 0, "the video is not dimmed behind the pause screen"
    probes.leave_player(leanback)


@pytest.mark.gate
def test_a_bare_load_of_the_app_keeps_the_full_ui(leanback):
    """Leanback can start a load of /tv itself, and the look must not depend on the configured URL."""
    if leanback.evaluate(probes.ACCOUNT_PICKER_EXPR):
        pytest.skip("Leanback is on the account picker (environment): pick a profile on the Deck first")
    leanback.evaluate("window.__dbBeforeReload=true;location.href='https://www.youtube.com/tv'")
    assert leanback.wait_for("!window.__dbBeforeReload && !!document.body", timeout=25), "the app did not load"
    assert leanback.evaluate("location.search.indexOf('env_forceFullAnimation=1')>=0"), (
        "a load of bare /tv lost full animation"
    )
    assert leanback.wait_for(probes.TILE_FOCUSED_EXPR, timeout=25), "Home did not come back"
