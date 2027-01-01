# Support

Deckback is an **unofficial** client for YouTube's TV interface, built on the open-source Cobalt
engine. It is not affiliated with, endorsed by, or supported by Google or YouTube.

## Controls

Deckback is controller-first (a 10-foot / "Leanback" TV layout). The default mapping:

| Control | Action |
|---|---|
| D-pad / left stick | Move focus |
| **Right stick** | Fast scroll — the harder you push, the faster the focus travels |
| **A** | Select / OK |
| **B** | Back |
| **X** | Play / pause |
| **L1 / R1** | Scrub back / forward in the player (see note) |
| **L2 / R2** | Previous / next chapter (a fixed 10 s jump on videos without chapters) |
| **View (⧉)** | Toggle captions |
| **Menu (☰)** | Open the **Settings** menu (see below) |
| **Y** (or the **R4** grip) | Turn [touch gestures](#touch-gestures-opt-in) on / off, when enabled |

The first time Deckback starts, it shows this controls table on screen as a one-time card. Press any
button to dismiss it. The card is generated from your `app.json`, so if you rebind a control it will
say what the control actually does — and it leaves out anything that does nothing. (Set
`first_run_overlay: false` to skip it, or delete `~/.local/state/deckback/first_run_v1` to see it
again on the next launch.) After that, the same list lives in the **Settings** menu's **Keys** tab.

## Settings menu

A small **Settings** button sits in the top-right corner (except while a video is playing). Press
**Menu (☰)** to open the on-screen menu, during playback too. It has these tabs:

- **Settings ▸ Keys** — the controller hot-keys currently in use, read live from your `app.json` (so
  it always matches your real mapping).
- **Settings ▸ Captions** — your preferred caption languages in order, whether to prefer authored
  or automatic captions, and whether to remember the last choice. Changes apply immediately and
  persist across launches.
- **Updates** — the configured update policy and its current status. In notify mode, a new release
  shows what's new and the actions to take; the screen does not claim your version is current before
  the portal has reported an update state.
- **About** — what Deckback is, its features, the version you're running, and links to the project
  and this support page.

Navigate with the **D-pad** (the **right stick** scrolls a long list), **A** to select, **B** to go
back or close, and **L1 / R1** to switch tabs. When an update is available a small amber dot appears
on the Settings button; on the **Updates** tab, **A** on *Update now* installs it (it applies the
next time you open Deckback, so *Close now* appears once it is installed) and **Y** ignores that
version. Nothing installs on its own in the
default `notify` mode — see [Updates](#updates). To quit Deckback, **hold Y** for 0.6 s anywhere in the
menu (a tap still means *ignore*); it returns you to the Steam library.

> **Note on seeking.** L1/R1 send the player's arrow keys, which *scrub* the progress bar — the same
> model the console YouTube apps use. They are **not** a fixed ±10 second jump. YouTube's TV
> interface publishes no keyboard shortcut for a fixed-interval seek, and Deckback will not guess at
> one. For a fixed jump, use **L2 / R2** on a video without chapters.

**Voice search is not available.** The TV interface reaches it through a platform service this
engine build does not have, so no button maps to it.

The mapping lives in `app.json` (`keymap`) and is hot-swappable — a server-side Leanback change can
be worked around by editing config, without reinstalling. Each button maps to a semantic action or a
DOM key dispatched verbatim; an unmapped entry is logged at startup rather than silently doing
nothing.

## Updates

By default (`self_update_mode: "notify"` in `app.json`) Deckback **tells you** when a new version is
out but never installs it behind your back. A new release shows up as an amber dot on the Settings
button and, on the **Updates** tab, the changelog with **Update now** / **Ignore this version**.
Deckback looks for a new release each time it starts, and the Flatpak portal also checks about every
half hour. **Check for updates** asks the repo right away; it only tells you what it found and never
installs anything by itself. If the repo cannot be reached, it falls back to asking the portal, which
checks by installing — the same as *Update now*.

Choosing *Update now* downloads only Deckback, from its own repo — no root, no password — and shows
its progress. The new version applies the next time you open the app: choose **Close now**, then start
Deckback again from your Library. Keeping the runtime and your other Flatpaks current is always a
separate `flatpak update --user` in Desktop Mode.

If the Updates tab says a version **needs new system permissions**, Deckback cannot install it by
itself (Flatpak forbids that for a self-update). In Desktop Mode, run the install one-liner again —
`curl -fsSL https://properrr.github.io/deckback/install.sh | bash` — it updates in place and keeps
your sign-in.

## Audio

Deckback sends Chromium audio through PipeWire's PulseAudio compatibility socket. SteamOS
denies mute changes from inside the sandbox (`Access denied`), so the app cannot unmute itself. The host-side user service installed by
`scripts/install-audio-repair.sh` watches only Deckback's sink input and clears stale mute state.
It was verified on the OLED Deck by muting the live stream and observing `Mute: no` after recovery.
Like the idle-nudge helper, it self-removes when you uninstall Deckback (or use `just uninstall`).

If video is playing but silent, use the Deck's hardware volume controls and confirm the output is
set to **Speaker**, not headphones or HDMI. From Desktop Mode, inspect the route with:

```sh
wpctl status
XDG_RUNTIME_DIR=/run/user/1000 pactl list short sink-inputs
XDG_RUNTIME_DIR=/run/user/1000 pactl list sink-inputs
```

The Deckback Chromium sink input should show `Corked: no`, `Mute: no`, and a route to the Speaker
sink. A short hardware-path check is:

```sh
runuser -u deck -- env XDG_RUNTIME_DIR=/run/user/1000 \
  timeout 5 speaker-test -D pulse -c 2 -t sine -f 440
```

If the tone is audible but YouTube is silent, collect the Deckback log. If the tone is also silent,
troubleshoot SteamOS audio output or the hardware before debugging Deckback.

## Appearance

If the overlay text on the player or Nerd Stats shows up on opaque black rectangles, the app is
likely running with a desktop/SteamDeck UA override instead of the shipped TV-client UA. Restore the
bundled `config/app.json` value and relaunch.

### Applying the controller layout

The one-line installer sets the **Deckback** layout for you. It maps the rear grips (L4/L5/R4/R5) and
the trackpads, and passes the standard controls through to Deckback's input layer. If you already
chose a different layout for Deckback in Steam, the installer leaves your choice alone.

If you installed another way, close Steam and run the one-line installer, or import
`config/steam_input.vdf` from the Deckback shortcut → the controller (gamepad) icon → layout settings.

### Video previews

When a video stays selected for a moment, its tile can preview it. Choose how in **Settings ▸ Browsing
▸ Video previews**:

- **Animated** (default): a short silent clip, where YouTube has one. Search results keep their still
  picture.
- **Live**: the video itself starts playing in the tile, with sound. This uses the most battery.
- **Off**: no preview.

The change applies when you close the menu; if a video is playing, it applies when you leave it.

### Touchscreen

By default the touchscreen is made **inert** (`disable_touch: true` in `app.json`), because under
Game Mode a stray finger or palm arrives as a mouse click that can navigate YouTube by accident.
Two mechanisms enforce this, and the cursor is hidden while Deckback is focused:

- The page ignores every pointer/mouse/touch event (an injected script, `no_pointer.js`).
- The compositor is held in *hover* mode for Deckback's window, so a tap moves the cursor but never
  clicks (Steam's own overlay touch is unaffected).

Verified on an OLED Deck (2026-07-10): a tap produced cursor movement and **no** click, and did not
navigate. The **controller is never affected**.

### Trackpads

The trackpads are **off by default**, because they move the selection at the lightest touch. The
touchscreen and touch gestures are not affected. To turn them back on, open **Settings ▸ Controls**
and set **Trackpads** to **On**: each edge of either trackpad then moves the selection like the
D-pad. It takes effect immediately and is remembered.

This needs the Deckback controller layout. If a trackpad still moves the selection while off, close
Steam and run the one-line installer again. If you chose your own layout in Steam, the installer
keeps it, so set that trackpad to **None** in Deckback's **Controller Settings** instead.

### Touch gestures (opt-in)

If you would rather use the panel than switch it off, Deckback has a phone-style gesture layer. Set
**`"disable_touch": false`** and **`"touch_gestures": true`** and relaunch — they are opposites, so
if you leave both on the lock wins and Deckback says so in its log.

| Gesture | What it does |
|---|---|
| Swipe | Moves the selection one step, however far you swipe |
| Tap | Selects — activates the highlighted video, or plays/pauses |
| Double-tap the left / right third | Seeks back / forward 10 s. Keep double-tapping the same side and it grows: 20 s, 30 s, 40 s |
| Hold the left third | Slow motion (0.5×) until you let go |
| Hold the right third | Fast (2×) until you let go |
| Swipe in from the left edge | Back |
| **Y**, or the **R4** grip | Turns gestures on and off, with a toast and a rumble |

Every seek and hold shows an indicator on the side you touched (`+30 s`, `0.5x`), because touch has
no button to feel and no key to look at. Letting go of a hold returns to the speed you were watching
at, not to 1× — so your own speed setting survives.

Tunable in `app.json` if the feel is not right for you: `touch_step_px` (how far a drag travels
before it moves), `touch_max_steps` (moves per swipe; raise it above 1 for proportional scrolling),
`touch_hold_rate` / `touch_hold_slow_rate` (the two hold speeds — the player offers 0.25× to 2×),
`touch_long_press_ms`, and `touch_double_tap_ms`.

**Known limits.** Gestures ship **off** because touch delivery has only been confirmed on one OLED
Deck — `navigator.maxTouchPoints` reports 0 even where touch demonstrably works, so Deckback cannot
detect support and simply do the right thing. Turning it on where touch is not delivered is harmless:
no events arrive and the panel stays inert. Multi-finger gestures (pinch) are not implemented — any
touch with a second finger is ignored on purpose.

Old `touch_lock_*` settings in an `app.json` are ignored; `disable_touch` and `touch_gestures` are
the only touch settings.

## When it can't connect

If Deckback can't reach YouTube, it shows its own screen with a **Try again** button, already
focused — press **A** (or Enter) to retry. It also retries on its own every few seconds, backing off
to about every 30 seconds while the network stays down, and recovers by itself the moment it comes
back. The small grey line at the bottom is the underlying network error; include it if you file a
bug.

**B / Escape does nothing on that screen, on purpose.** The only thing it could do is quit the app,
and losing your place because the Wi-Fi blinked would be worse than waiting.

You can turn this off (`error_page: false` in `app.json`) to get Chromium's built-in error page back,
but be aware that page has no button a controller can reach.

## DRM / Widevine (optional)

DRM'd content (rentals, some originals) needs a Widevine CDM. **Deckback does not bundle or download
Google's CDM for you** — free YouTube works without it. To enable DRM yourself:

1. Obtain a Linux x64 `libwidevinecdm.so` you trust and note its SHA-256
   (`sha256sum libwidevinecdm.so`).
2. In `app.json`, set:
   ```json
   "cdm_url": "https://<a host you trust>/libwidevinecdm.so",
   "cdm_sha256": "<the 64-char hex digest>"
   ```
3. On next launch Deckback downloads it, **verifies the hash**, and installs it into the profile. A
   hash mismatch is refused. Without `cdm_url` the launcher only detects an already-installed CDM.

DRM'd streams are resolution-capped by design (L3 software CDM). See `docs/legal.md`.

## Typing (search and sign-in)

Deckback is controller-first. Move focus with the D-pad and press **A** — YouTube's TV interface
draws its own on-screen keyboard, so search and sign-in work with the controller alone.

If you want a keyboard, read this first:

> **⚠ Open the on-screen keyboard from the Quick Access Menu (the "…" button), not `STEAM + X`.**
> On non-Steam applications like Deckback, `STEAM + X` can summon the *desktop* on-screen keyboard
> over Game Mode, which can leave the session unresponsive.

Two further limitations, neither of which Deckback can fix:

- **The keyboard never appears by itself** when you focus a text field. Deckback runs as an X11
  client under gamescope, and the automatic pop-up requires a Wayland facility we do not have.
  Summon the keyboard manually.
- **A USB or Bluetooth keyboard works**, but Game Mode interprets it as **QWERTY** regardless of the
  layout you configured in SteamOS.

Voice search is not available — see the note under [Controls](#controls).

## Sign-in

Sign-in persists across launches, reboots, and updates: the profile lives in the Flatpak's durable
data dir (`~/.var/app/io.github.properrr.deckback/data/deckback/profile`). Deleting that directory
resets the app to a fresh, signed-out state.

### Profile migration during upgrades

New versions migrate a legacy profile on first launch when the durable profile is absent or empty.
The migration checks these legacy locations, in order:

1. `$XDG_RUNTIME_DIR/deckback-profile`
2. `$XDG_CONFIG_HOME/content_shell`
3. `$HOME/.config/content_shell`

The source is copied into a temporary durable directory and promoted only after the copy completes.
An existing durable profile is never overwritten. Invalid symlinks and failed copies are rejected and
reported in the Deckback log without exposing account data.

This can recover a profile during an in-place upgrade while the old runtime directory still exists.
It cannot recover a runtime profile after reboot or logout, because `$XDG_RUNTIME_DIR` is temporary;
in that case, sign in again once and future launches use the durable profile.

## Remote Game Mode launch

With the Deck configured in `.steamdeck_auth`, launch the installed Flatpak on the active Game Mode
display without navigating Steam manually:

```sh
just remote-run
```

This resolves the current non-Steam shortcut ID and sends Steam the full `steam://rungameid/`
URI. It launches through Steam's Game Mode surface, leaves Steam running, and preserves the Flatpak
profile and sign-in.

## Collecting logs for a bug report

```sh
# On the Deck, in Desktop Mode konsole:
flatpak run io.github.properrr.deckback --collect-logs > ~/deckback-logs.txt
# → the version, your settings overlay (user.json) and the recent app log; nothing leaves the device
```

Attach that file to a GitHub issue along with:

- Deck model (LCD / OLED) and SteamOS version (`Settings → System`).
- Whether you were in Game Mode or Desktop Mode.
- What you did and what happened.

## Sleep & battery

**SteamOS 3.9 and later** keeps the screen on by itself while a video plays, so you need nothing extra.
The rest of this section is for older versions (`Settings → System` shows yours).

Before 3.9, SteamOS Game Mode dims the screen and auto-suspends after a few minutes with no **controller** input,
and it does **not** count video playback as activity — so by default it will black out the screen
(audio keeps playing) and eventually suspend in the middle of a video. Deckback can't stop this from
*inside* the Flatpak sandbox: SteamOS exposes no screensaver-inhibit service there, and gamescope
ignores sandbox-emulated input for its idle timer (only a real input device counts).

**The fix before 3.9 — the idle-nudge helper.** A small host-side service that keeps the screen on
and prevents auto-suspend by gently nudging a real input device every ~25 s **while a video is
playing** (SteamOS ignores anything the sandbox can do, so it has to run on the host — same as the
audio helper). It only nudges during playback, so the Deck still sleeps normally in menus, and the
power button works normally. Install it once, in **Desktop Mode**:

    just idle-nudge      # or: ./scripts/install-idle-nudge.sh

If the helper is **not** installed, Deckback tells you: the first time a video plays it shows a
one-time toast that the screen may dim and sleep. It can only report this, never fix it — a sandboxed
Flatpak cannot install a host service. Set `power.keep_awake_warn: false` in `app.json` to silence the
toast if you deliberately run without the helper; Deckback also stays silent when it isn't permitted
to check.

It self-uninstalls if you later remove Deckback (Flatpak can't run host commands on uninstall, so the
helper watches for that and cleans itself up). Uninstall manually with:

    systemctl --user disable --now deckback-idle-nudge.service
    rm ~/.local/bin/deckback-idle-nudge ~/.config/systemd/user/deckback-idle-nudge.service

Without the helper, the Deck simply auto-suspends during long idle playback and **resumes where you
left off** on wake — normal Deck behavior, just not TV-like.

**If the screen still dims and sleeps during playback** — for example after a SteamOS update changed
something — the helper is installed but no longer holding the timer off. Diagnose it on the Deck (in
Desktop Mode, or over SSH) while a video is playing:

    journalctl --user -u deckback-idle-nudge -f     # should print "playback active — nudging"
    deckback-idle-nudge --check                     # is the playback inhibitor detected right now?
    deckback-idle-nudge --force 120                 # nudge for 120 s with detection bypassed

If `--check` says playback is **not** detected while a video is clearly playing, the helper can't see
Deckback's playback signal — reinstall it (`just idle-nudge`) and, if it persists, file an issue. If
`--check` detects playback but the screen still dims, run `--force 120` during playback: if the screen
stays lit, the service just needs a restart (`systemctl --user restart deckback-idle-nudge`); if it
dims even under `--force`, a newer gamescope has stopped honoring the synthetic nudge and the helper
needs an update — please file an issue with your SteamOS version.

## Uninstalling Deckback

Flatpak has no uninstall hook, so removing the app through Discover or `flatpak uninstall` leaves the
two host helpers (idle-nudge, audio-repair) enabled and the Steam library shortcut behind. To remove
**everything** in one step, run this on the Deck in **Desktop Mode**:

    just uninstall            # remove app + both helpers + Steam shortcut; KEEP your YouTube sign-in
    just uninstall --purge    # also delete app data (sign-in, cache) — a full wipe
    just uninstall --yes      # skip the confirmation prompt

By default your **sign-in is kept** (`~/.var/app/io.github.properrr.deckback`), so a later reinstall
resumes where you left off; `--purge` deletes that too. Close Steam first if you want the library
shortcut and its artwork removed (Steam rewrites its shortcut file on exit, so an edit while it is
running would be lost). If you only ever `flatpak uninstall` the app instead, the helpers **self-clean
anyway** — each watches for the app to disappear and removes its own service + binary within ~30 s
(and survives an app *update*, which is not an uninstall).

## Known limitations

- DRM'd content (rentals, some originals) is resolution-capped by design (L3 software CDM). Free
  YouTube content is unaffected.
- **Video is hardware-decoded (VA-API, VP9)**, verified clean on the Steam Deck OLED. Not yet
  verified on the LCD — see the OLED-only note below.
- AV1 is steered off in favour of VP9/H.264: hardware AV1 decode on the Deck is unproven.
- The app depends on Google continuing to serve the TV interface to this client; server-side
  changes can break it until a config hotfix ships.
- **The on-screen keyboard does not open automatically** when a text field is focused, and Deckback
  cannot make it. See [Typing](#typing-search-and-sign-in).
- **On-screen button prompts may not match your controller.** YouTube's TV interface draws its own
  remote-style glyphs from the server; Deckback cannot replace them with Steam Deck glyphs.
- L1/R1 scrub the progress bar rather than seeking a fixed number of seconds. YouTube's TV interface
  publishes no fixed-interval seek key, and Deckback does not guess at one.
- **Steam Deck LCD is untested.** Deckback is developed and verified on a Steam Deck **OLED**. The
  LCD model uses the same code path and should work, but nobody on the project owns one, so apart
  from one self-update check it has never been run there. Battery figures, refresh-rate advice, and resume timing in this document were
  measured on the OLED and do **not** carry over. If you run Deckback on an LCD, please open an issue
  with your results — that is currently the only way this gap gets closed.
