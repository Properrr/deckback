"""Trackpads: Deckback's Steam layout turns each trackpad edge into a keypad arrow.

Real keys, through a real input device, because real keys are what failed: they reach the page only
while its view has focus, and CDP-dispatched keys and wheel events do not need that. A uinput
keyboard stands in for Steam, which cannot be driven without a finger on the pad.
"""

from __future__ import annotations

import time

import pytest

from lib import probes
from lib import uinput as u

SET_OFF = "window.__dbTrackpadsOff = %s; true"
SETTLE_S = 0.4

# Counts the keypad keys that get past the guard: a direct measure of what it promises, where comparing
# the selection only infers it. A window capture listener added after the guard's, because
# stopImmediatePropagation hides from it exactly the keys the guard drops, and Leanback stops a key it
# handles before it could bubble anywhere else.
COUNT_PAD_KEYS = (
    "(function(){window.__padKeys=0;if(!window.__padKeyCounter){window.__padKeyCounter=true;"
    "window.addEventListener('keydown',function(e){if(e.location===3)window.__padKeys++;},true);}"
    "return true;})()"
)


def _selection(leanback):
    return leanback.evaluate(probes.ACTIVE_ELEMENT_EXPR)


def _pad_key(keypad, leanback, code):
    """Press one keypad key and return the selection after it."""
    keypad.send(u.press(code))
    time.sleep(SETTLE_S)
    return _selection(leanback)


@pytest.mark.gate
def test_page_has_keyboard_focus(leanback):
    """Without focus every real key is dropped before the page: Steam's bindings and the OSK."""
    assert leanback.evaluate("document.hasFocus()"), (
        "the page has no keyboard focus: the launcher's navigator should have given it focus"
    )


@pytest.mark.gate
@pytest.mark.uinput
def test_pad_keys_reach_the_page_only_while_trackpads_are_on(keypad, leanback):
    """Control first: a key that cannot move the selection here would make the second half vacuous."""
    if leanback.evaluate(probes.ACCOUNT_PICKER_EXPR):
        pytest.skip("Leanback is on the account picker (environment): pick a profile on the Deck first")
    was_off = bool(leanback.evaluate("!!window.__dbTrackpadsOff"))
    try:
        leanback.evaluate(SET_OFF % "false")
        leanback.evaluate(COUNT_PAD_KEYS)
        start = _selection(leanback)
        moved = _pad_key(keypad, leanback, u.KEY_KP2)
        if moved == start:
            moved = _pad_key(keypad, leanback, u.KEY_KP8)
        assert moved != start, "a keypad arrow did not move the selection while trackpads were on"
        assert leanback.evaluate("window.__padKeys") > 0, "no keypad arrow reached the page while on"

        leanback.evaluate(SET_OFF % "true")
        leanback.evaluate(COUNT_PAD_KEYS)
        _pad_key(keypad, leanback, u.KEY_KP8)
        _pad_key(keypad, leanback, u.KEY_KP2)
        assert leanback.evaluate("window.__padKeys") == 0, "a keypad arrow got past the guard while off"
    finally:
        leanback.evaluate(SET_OFF % ("true" if was_off else "false"))


@pytest.mark.gate
def test_dpad_keeps_working_while_trackpads_are_off(leanback):
    """Off must silence the pads only: the real D-pad reaches the page as a plain arrow."""
    if leanback.evaluate(probes.ACCOUNT_PICKER_EXPR):
        pytest.skip("Leanback is on the account picker (environment): pick a profile on the Deck first")
    was_off = bool(leanback.evaluate("!!window.__dbTrackpadsOff"))
    try:
        leanback.evaluate(SET_OFF % "true")
        start = _selection(leanback)
        leanback.dispatch_key("ArrowDown")
        time.sleep(SETTLE_S)
        if _selection(leanback) == start:
            leanback.dispatch_key("ArrowUp")
            time.sleep(SETTLE_S)
        assert _selection(leanback) != start, "a D-pad arrow did not move the selection while off"
    finally:
        leanback.evaluate(SET_OFF % ("true" if was_off else "false"))
