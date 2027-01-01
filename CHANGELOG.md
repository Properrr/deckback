# Changelog

All notable changes to Deckback are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
aims to follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html). While the app is pre-1.0,
minor versions may include breaking changes.

## [Unreleased]

## [0.0.14] - 2026-12-31

### Fixed
- The button guide shown the first time Deckback starts is readable again. It appeared as plain text mixed
  into the page.

## [0.0.13] - 2026-12-31

### Changed
- **New look:** a new logo, app icon and Steam library artwork. If you already have Deckback in Steam, run
  the one-line installer again to get the new artwork there.
- **Newer browser engine** (Cobalt 27.lts.30), with five months of security and stability fixes.
- **Less background work.** The audio helper now waits for sound changes instead of checking every two
  seconds, and Deckback no longer runs its own copy. If you installed the helper, install it again to
  get this.
- Deckback no longer asks for microphone access, which nothing used.

### Fixed
- A video you paused before sleep stays paused when the Deck wakes.
- Turning on Remember for captions keeps them as they are now. They used to go back to an older state
  at the next launch.
- With captions set to prefer the author's track, an automatic track already showing in the same
  language is now replaced by the author's.
- Settings ▸ Updates shows and clears its dot, and shows release notes, while it is open. Long release
  notes can no longer stop Settings from opening.
- Closing Deckback no longer hangs if the player stops responding.
- **On SteamOS 3.9 and later the keep-awake helper is no longer needed:** SteamOS keeps the screen on
  while a video plays, and Deckback no longer warns that the helper is missing.
- **The one-line installer now adds the library tile, artwork and icon while Steam is open.** It asks to
  close Steam and reopens it when done; before, it gave up after two minutes. If your Deckback has no
  icon in Steam, run the installer again.
- The installer adds Deckback to the library of every Steam account on the Deck. It used to pick one,
  sometimes the wrong one. A damaged library file of one account no longer stops the others.
- The audio helper now works when the Deck's language is not English.
- The support report finds the log when it is kept in a custom folder, and the log now includes
  problems found in the settings files at startup.

## [0.0.12] - 2026-11-04

### Added
- **Trackpads are off by default,** so a light touch no longer moves the selection. Turn them back on
  in Settings ▸ Controls ▸ Trackpads, and each edge of either trackpad moves the selection like the
  D-pad. This uses Deckback's controller layout, which the one-line installer now sets up, along with
  the rear grips (L4 = X, R4 = Y, L5 = A, R5 = B). If you already installed Deckback, close Steam and
  run the installer again to get it.
- **Video previews:** a selected video now previews itself after a moment. Choose Animated (the
  default), Live or Off in Settings ▸ Browsing ▸ Video previews. Live plays the video with sound and
  uses the most battery.

### Fixed
- The player no longer puts black boxes behind text over a video. The video dims behind the overlay
  instead, on the pause screen and under related videos.
- Real keyboard input now reaches Deckback. Keys from Steam's controller bindings and from a connected
  keyboard used to be ignored.
- Videos now play without signing in. Almost all of them used to stop with "This video format is not
  supported".
- The one-line installer now sets Deckback's icon in your Steam library. If you already installed
  Deckback, close Steam and run the installer again to get it.

## [0.0.11] - 2026-10-21

### Changed
- **Faster start.** The TV interface starts loading sooner after launch, and the first-run card and
  Settings button appear over a second earlier.
- **Less CPU use.** Deckback's own background work now takes less than half the processor time it
  did, especially with touch gestures on; gestures still respond instantly.

### Fixed
- The video now pauses before the Deck goes to sleep; it used to keep playing into the sleep.
- Unplugging one controller no longer interrupts the others.
- `--collect-logs` now prints a support report (version, your settings and the recent log) to attach
  to a bug report; it was documented but did nothing.

## [0.0.10] - 2026-10-21

### Changed
- **Check for updates only checks.** It tells you whether a new version is out; nothing installs
  until you choose *Update now*. Deckback also checks each time it starts, so a new version shows
  up right away.

### Added
- **Update progress.** *Updating…* now shows how far along it is, e.g. "step 2 of 3 (45%)".
- **Close now** appears once an update is installed. The new version starts the next time you open
  Deckback from your Library.

### Fixed
- "Updating…" could stay on screen until you restarted; it now reports a failure after 10 minutes
  without progress, and a refused update says so.
- A version released while Deckback was open was never offered once a check had found nothing new.
- Re-running the one-line installer, the fix for an update that needs new permissions, now really
  updates the app instead of saying it is already installed.
- Deckback no longer uses a full CPU core while no controller is connected.
- Backing out of the settings menu while holding Y could quit the app.
- With touch gestures on, tapping the settings menu could start the video behind it.
- After Deckback was force-closed, it could refuse to open again until the Deck restarted.
- A rare crash, and slow-loading pages being reloaded over and over.
- When Deckback was slow to respond with the settings menu open, the menu stayed on screen while
  your buttons went to the video behind it.
- A D-pad direction let go while the first-run controls card was up came back as a phantom move once
  the card closed.
- Quitting, or putting the Deck back to sleep, right after waking it could be held up for up to 8
  seconds.
- If a system service restarted, sleep handling and keep-awake during playback stopped working until
  the next launch; Deckback now recovers on its own.
- A protected-video component (Widevine) cut short by a crash or a full disk is now detected at
  launch and downloaded again.
- In a custom keymap, `touch_gestures` now binds the gesture toggle, like its other two names.
- Controllers that report their sticks or triggers on a different scale are now read correctly,
  instead of a small push counting as a full one.

## [0.0.9] - 2026-07-31

### Added
- **Touch gestures.** The touchscreen can now drive Deckback like a phone. It stays **off** unless
  you turn it on — set `"disable_touch": false` and `"touch_gestures": true` in `app.json`.
  - **Swipe** to move the selection — one move per swipe, however far you swipe.
  - **Tap** to select: activate the highlighted video, or play/pause.
  - **Double-tap** the left or right third to seek 10 seconds. Keep double-tapping the same side and
    the jump grows — 20, 30, 40 seconds — instead of nudging you 10 at a time.
  - **Hold** the left third for slow motion (0.5x) or the right third for fast (2x). Let go and you
    return to the speed you were watching at, not to normal.
  - **Swipe in from the left edge** to go back.
  - Every seek and hold shows an indicator on the side you touched, so a tap is never a guess.
  - **Y — or the R4 grip — turns gestures on and off at any time**, with a toast and a rumble. The
    moment you want touch off is usually the moment a palm is already on the screen.
- **Settings ▸ Keys now lists the touch gestures** when they are on, and the Y button that toggles
  them. They are otherwise undiscoverable: nothing is drawn on the panel to hint at them.
- **A fuller feature list** in the About panel and the README.

### Fixed
- **Touch gestures no longer stop working after the first launch, or after using the Steam menu.**
  They worked once, then went completely dead — no response at all, or your finger just moved the
  highlight between tiles — until the Deck was rebooted. It also happened mid-session after opening
  the Steam menu, for example to change screen brightness. Deckback has to ask the system to send it
  real touch input, and Steam sets that back to its own preference every time it hands control to an
  app. Deckback only asked once, and only when the setting looked wrong to it — but it was reading a
  stale copy, so it usually looked fine when it wasn't. Deckback now keeps asking for as long as
  it's on screen, so touch comes back within a second of anything taking it away.
- **The mouse pointer no longer sits on screen when touch gestures are on.** Deckback hides the
  pointer as part of making the touchscreen inert, and turning gestures on replaces that — so the
  pointer came back and stayed visible over the video.
- **Turning gestures off while holding no longer leaves playback stuck at 2x.** Pressing Y during a
  press-and-hold discarded the "let go" event, so the speed never returned to normal.
- **The seek indicator no longer stops counting.** After six quick double-taps it stayed at
  "+60 s" while the video kept moving 10 seconds per tap, so it understated where you actually were.
- **Deckback would not install over itself if a previous install had been interrupted.** The
  installer checked the internal name Flatpak gives a sideloaded build, and Flatpak renames it when
  a leftover from an interrupted install is still present. The install had actually succeeded; only
  the check failed — and it hid the real reason behind "run it by hand to see why".

## [0.0.8] - 2026-07-24

### Fixed
- **Updating from inside the app works again.** On 0.0.7 the update would appear, "Update now"
  would say it had worked, and the next launch would still be on the old version — with the app
  then reporting no updates. 0.0.7 asked for one extra system permission, and Flatpak refuses to
  install an update that wants more access than the version you already have. That permission is
  gone, so 0.0.6 and 0.0.7 can both update to this release normally.
- **Deckback no longer claims an update succeeded before it has.** The confirmation appeared the
  instant you pressed the button, whatever happened afterwards. It now waits for the real answer
  and tells you which one it got: installed, already up to date, or failed and why. If an update
  ever is refused for needing new permissions, Deckback now says so and gives you the one command
  that fixes it.
- **"No update is currently available" is gone.** Deckback never checked at startup — it waits for
  the system to announce one, which happens about every half hour — so that line was a guess
  presented as a fact, and read as "your update already installed". It now says what it actually
  knows.

### Added
- **Check for updates.** A button in **Settings ▸ Updates** that asks right now instead of waiting
  for the next automatic check, and tells you if you are already on the latest version.
- **The changelog is readable.** Release notes were cut off after a few lines with no way to scroll
  them. In the Updates tab, **↑/↓ now scroll the notes** and **←/→ move between the buttons**; the
  hint bar at the bottom says so. Deckback also shows what changed in the version you are running,
  not only in one you have not installed yet.

## [0.0.7] - 2026-07-23

### Added
- **Closed captions on the View (⧉) button.** Press View during a video to turn subtitles on or off.
  The new **Settings ▸ Captions** section lets you list the languages you prefer, in order, and
  choose whether to favour human-written or auto-generated tracks — Deckback then picks the best
  match for each video, and translates when your language isn't offered.
- **Exit without leaving the app.** Open the menu and **hold Y** to quit, from any tab and wherever
  the highlight happens to be. Deckback pauses and saves your place first, so the next launch picks
  up where you stopped. (Holding STEAM + B still force-quits, but that skips the save.)
- **The Settings menu now opens while a video is playing.** The Menu (☰) button previously did
  nothing on the watch screen.
- **One-line install.** Deckback can now be installed with a single command in Desktop Mode — see
  the README.
- **One-step uninstall.** A single script removes Deckback along with everything it put on the
  system: both helper services and the Steam library shortcut. Your YouTube sign-in is kept unless
  you ask for a full wipe.

### Fixed
- **The screen no longer dims, and the Deck no longer suspends, in the middle of a video.** The
  helper that keeps the screen awake could quietly disable itself while Deckback was being updated,
  and then stay off — with nothing on screen to say so. It now waits much longer before deciding
  Deckback is really gone, and its own cleanup can no longer be interrupted half-finished. If the
  helper is not running, Deckback now tells you the first time you play something instead of
  leaving you to guess.
- **Long on-screen messages are no longer cut off.** Notices wider than the screen were clipped at
  both edges, with no "…" to show anything was missing. They now wrap.
- **Updates keep working after the Deck sleeps.** The update check could go silently inert after a
  suspend/resume and never recover until the app was restarted.

### Changed
- **The audio and keep-awake helpers now remove themselves** when you uninstall Deckback, instead of
  staying enabled on the system afterwards.

## [0.0.6] - 2026-07-15

### Fixed
- **Settings ▸ Updates** no longer sits on "Checking for updates…" forever when you're already on
  the latest version. That text implied a check that never finishes; it now shows a resolved
  **"No update is currently available."** (a newer release still shows what's new and the update
  actions, unchanged).

## [0.0.5] - 2026-07-15

### Fixed
- **Settings menu no longer traps input after sleep/resume.** If you opened the menu and the Deck
  slept (or the page reloaded for any reason), the menu could linger on screen while your controller
  drove the YouTube UI behind it — or the reverse, the menu could keep swallowing input with nothing
  on screen. The launcher now continuously reconciles "menu captured" with "menu actually painted",
  so a reload can never leave the two out of sync.

### Changed
- **Settings menu (OSD).** The self-update pill/card are replaced by an in-app **Settings** menu:
  a persistent top-right button (active everywhere except during video playback) opens a
  controller-driven overlay with tabs. **Settings ▸ Keys** shows the controller hot-keys
  currently in use (read from your live config, never hardcoded). **Updates** shows whether you're
  up to date or has the changelog and actions for a new release. Open it with **Menu (☰)**; navigate
  with the **D-pad** (and the right stick to scroll), **A** to select, **B** to go back/close, and
  **L1/R1** to switch tabs. On the Updates tab, **A** on *Update now* installs (applies next launch)
  and **Y** ignores a version. An amber dot on the button flags an available update.
- **Settings ▸ Keys** now lists the **L2 / R2** chapter-seek controls (Previous / Next chapter).
  They were being dropped because the launcher didn't recognise the chapter/skip seeks as controls
  it performs itself. The Updates tab's status and changelog text is also larger and better spaced.

### Added
- **About tab** in the Settings menu: what Deckback is, its feature list, version, author, and
  project/support links — all read from the app's own store metadata (one source, so the in-app
  page can't drift from the Flathub listing).

## [0.0.4] - 2026-07-14

### Added
- **Self-update, notify-first** (`self_update_mode`: `notify` | `auto` | `off`, **default
  `notify`**). Deckback now tells you when a new version is out instead of updating behind your back.
  A small **"Update available" pill** sits in the top-right corner with a **☰** hint — open it from
  the Menu button any time — and once per version an **Update available** card shows what's new, with
  colour-coded buttons: **A** Update now (green), **B** Not now (red), **Y** Ignore this version
  (yellow). Nothing installs until you press **A**; the update then applies the next time you open
  Deckback. The pill stays out of the way during video playback. Prefer silent updates? Set
  `self_update_mode: "auto"`; `"off"` disables it and you update from Desktop Mode. Updates touch
  **only Deckback**, from its own repo — no root, no password; keeping the runtime and other apps
  current is still a separate `flatpak update`. See `.internal/findings/durable/self-update.md`.

## [0.0.3] - 2026-07-13

### Added
- **L2/R2 chapter seek**: the triggers now jump to the previous/next chapter of the playing video
  (chapter boundaries fetched from YouTube's TVHTML5 `/next` endpoint and cached per video). Videos
  without chapters — or a press before the chapter data has arrived — fall back to the fixed
  ±`skip_seconds` jump introduced alongside (configurable in `app.json`).

### Fixed
- Launcher CDP requests no longer all time out instantly once the Deck has been up for ~25 days
  (a 32-bit monotonic-clock truncation in the DevTools socket deadline).

### Changed
- Slimmed the engine build: ~40 feature-off GN args (WebGPU/Dawn backends, SwiftShader, Vulkan, VR,
  TFLite/WebNN, printing/PDF/plugins, chromoting, WebRTC call codecs, HLS/MPEG2-TS, HSTS preload
  list, qt/gtk shims) plus a patch dropping content_shell's web-test harness. Stripped engine binary
  193.4 → 175.0 MB (−9.5%); `libvk_swiftshader.so` (29.4 MB) no longer ships; ~11% fewer compile
  units per build. Playback-critical paths (VP9/H.264/HEVC, software-VP9 fallback, AV1 steering,
  VA-API, Widevine hooks, voice-search mic capture) are unchanged; verified by the headless Leanback
  smoke gate. On-Deck re-verification of hardware decode is pending
  (`.internal/findings/durable/build-slimming.md`).

### Development
- **CI/local parity gate (`just preflight`)**: one script (`scripts/preflight.sh`) now defines the
  pre-push and pre-release checks — shellcheck, the harness suite, clang-format-18, and the launcher
  gcc/clang builds — and both `.githooks/pre-push` and CI (`.github/workflows/lint.yml`) call it, so
  a local push and a CI run can no longer diverge. `just release` refuses to build unless the tagged
  commit is green in CI. Run `just hooks` once per clone. See
  `.internal/findings/durable/preflight-parity.md`.

## [0.0.2] - 2026-07-10

### Added
- Optional host-side **idle-nudge helper** (`just idle-nudge`): keeps the screen on and prevents
  auto-suspend while a video plays — SteamOS Game Mode otherwise blanks and suspends it, and nothing
  inside the Flatpak sandbox can stop that. Gated on playback (menus still sleep) and doesn't block a
  deliberate power-button sleep. Self-uninstalls when Deckback is removed.
- Self-hosted Flatpak repo published to GitHub Pages, with one-click install via a `.flatpakref` and
  automatic background updates (`flatpak update`).
- Flathub submission scaffold under `flathub/` (extra-data engine manifest, `apply_extra`,
  `flathub.json`, `SUBMISSION.md`, and `just flathub-prep`).
- Steam library artwork (capsule / hero / logo / header / icon) and `scripts/steam_shortcuts.py` to
  install it onto the non-Steam shortcut.
- Neutral synthetic screenshots and Flathub-grade AppStream metadata (screenshots, branding,
  keywords) in the catalogue entry.

### Fixed
- Swapped **X/Y face buttons**: physical **X** now play/pauses. The control table used the positional
  `BTN_NORTH`/`BTN_WEST` codes, which are aliased to the labelled `BTN_X`/`BTN_Y` the Deck's pad
  actually reports — so X and Y were reversed (pressing Y did play/pause).

## [0.0.1] - 2026-07-08

### Added
- First Game Mode packaging: launches straight to the interactive TV app on a real Steam Deck.
- Controller input, persistent sign-in, sleep/resume, and audio (all verified on-Deck, OLED).
- Hardware VP9 decode via VA-API (clean on M138 / cobalt-27).
- zypak-sandboxed Flatpak with a `.desktop` entry, icon, and AppStream metainfo.

[Unreleased]: https://github.com/properrr/deckback/compare/v0.0.14...HEAD
[0.0.14]: https://github.com/properrr/deckback/releases/tag/v0.0.14
[0.0.13]: https://github.com/properrr/deckback/releases/tag/v0.0.13
[0.0.12]: https://github.com/properrr/deckback/releases/tag/v0.0.12
[0.0.11]: https://github.com/properrr/deckback/releases/tag/v0.0.11
[0.0.10]: https://github.com/properrr/deckback/releases/tag/v0.0.10
[0.0.9]: https://github.com/properrr/deckback/releases/tag/v0.0.9
[0.0.8]: https://github.com/properrr/deckback/releases/tag/v0.0.8
[0.0.7]: https://github.com/properrr/deckback/releases/tag/v0.0.7
[0.0.6]: https://github.com/properrr/deckback/releases/tag/v0.0.6
[0.0.5]: https://github.com/properrr/deckback/releases/tag/v0.0.5
[0.0.4]: https://github.com/properrr/deckback/releases/tag/v0.0.4
[0.0.3]: https://github.com/properrr/deckback/releases/tag/v0.0.3
[0.0.2]: https://github.com/properrr/deckback/releases/tag/v0.0.2
[0.0.1]: https://github.com/properrr/deckback/releases/tag/v0.0.1
