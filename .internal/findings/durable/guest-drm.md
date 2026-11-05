---
scope: durable
verified: 2026-11-04
status: confirmed
sources:
  - on-Deck (OLED, Galileo) and workstation runs of the shipped engine, 2026-11-04
  - yt-dlp issue 12563 (TV client DRM experiment)
---

# A signed-out session on a Cobalt UA is served DRM-only

## Symptom

Not signed in, almost every video fails with **"Something went wrong. This video format is not
supported."** Signed in, everything plays. Reported on an LCD Deck; **not LCD-specific**: it
reproduced on the OLED unit and on a workstation with software decode.

## Cause

The server offers a signed-out session on a Cobalt UA only encrypted formats. There is no Widevine
CDM, so Leanback has nothing it can play and reports a format error. No decoder is ever created.

Evidence from the player's own `/api/stats/qoe` beacon: `drm=1`, `drm_product=1`,
`cat=streaming,protected`, `vps=…:ER` about 0.5 s in. Its `ctmp` `fmtflt` trace lists only encrypted
itags: H.264 142–145/161, AAC 148–149, VP9 (`v9e`) 274/279/280/317. The JSON `/youtubei/v1/player`
call never appears: the player response arrives inside the encrypted `initplayback` (Onesie) POST,
so read the beacon, not `/player`.

## What decides it: "Cobalt" in the UA

Fresh profile per row, signed out, same engine (2026-11-04):

| UA | Played | `drm` | `cplatform` |
|---|---|---|---|
| `Cobalt/26.lts.0,gzip(gfe)` (shipped until now) | 0/2 | 1 | DESKTOP |
| same, no `,gzip(gfe)` | 0/2 | 1 | DESKTOP |
| exact Cobalt 25 form, `Unknown_TV_Unknown_0` device | 0/2 | 1 | TV |
| exact Cobalt 27 form + Starboard section, Deckback brand | 0/2 | 1 | DESKTOP |
| the same, plus `userAgentMetadata` client hints | 0/2 | 1 | DESKTOP |
| **PS4 Leanback Shell** | **2/2** | — | GAME_CONSOLE |
| **Tizen 7** | **2/2** | — | TV |

The assignment is not stable per profile: a long-lived workstation profile played 8/8 clear VP9 under
the Cobalt UA and then, an hour later, failed like a fresh one. A passing old profile proves nothing;
**test on a fresh profile**. The reported "99%" fits an assignment that moves.

## The fix: a non-Cobalt TV UA

`config/app.json:user_agent` is the PS4 Leanback Shell string. Measured on the OLED through the real
launcher, signed out and on a copy of a signed-in profile:

- Plays, including an ad then the content, at 1080p on `VaapiVideoDecoder`,
  `kIsPlatformVideoDecoder=true`, 0.0% green-band rows over 4 frames, 0 of 534 frames dropped.
- A signed-in profile stays signed in. Subscriptions, YouTube's own Settings, every side-menu entry
  and the deep link all work; the player API our scripts use is complete.
- Same results as the Cobalt baseline for: swipe, tap, double-tap seek, hold for 0.5×/2×, left-edge
  Back, subtitles, chapter and fixed seek, media keys, the Settings menu. Touch was injected as real
  `TouchEvent`s through the launcher's router, **not by a finger**.
- Playback CPU 23% of a core under both UAs, at 1080p here against 2160p under Cobalt.
- Repeated on the installed bundle through Steam (Flatpak, real profile upgraded in place): signed out
  3/3 with no DRM, signed in 23/23, L2 gates 20/20 with none skipped.
- Browsing is unchanged: `ytlr-playback-preview` elements exist on Home under this UA but nothing
  auto-plays (video paused, `readyState` 0, CPU 1%).

PS4 over Tizen: Tizen passes too but streamed 720p. Both show opaque boxes behind ad labels
("Sponsored"), the bundle difference `app.json` used to warn about. Cosmetic, ads only.

**Not measured:** the LCD unit; `just power` under this UA; a real finger.

## Traps found on the way

- A "fresh" profile is only fresh through **`--user-data-dir`**: `--data-path` is ignored on M138
  (`milestones/m138.md`). Under `DECKBACK_PROFILE` an empty directory also triggers
  `migrate_legacy_profile`, which copies the signed-in profile in. Check the side menu says "Sign in"
  before trusting a guest result.
- A new guest has no feed ("Make YouTube your own"): reach a video through a side-menu category.
- `location.hash='#/'` drops a guest back to the sign-in card, and a deep link with no account chosen
  gets `CONTENT_CHECK_REQUIRED`. Both look like failures and are neither.

## After any UA change

Re-run a signed-out video on a **fresh** profile, and read `drm=` from the qoe beacon. If the server
extends this to non-Cobalt clients the fallbacks are Tizen, or a user-fetched CDM (`docs/legal.md`).

## The price of leaving Cobalt: the low-tier UI, and how it is repaired

Non-Cobalt identities get a different stylesheet build: the suffix of `_F_cssRowKey` in the `/tv` HTML
is `.L.W.O` against Cobalt's `.L.CO.O`, with `receiver_tier` 3 against 1 and `force_memory_saving_mode`.
Only a `Cobalt/<number>` token in the document's `User-Agent` gets `.L.CO.O`; no other identity tried
did (Tizen 7/9, PS5, Xbox, webOS, Android TV, Hisense, Fire TV). The `am=` value is a toggle bitfield,
not the driver: it drifts between fetches of one UA. Over video the build means an opaque black box per line
of text and no dimming, where Cobalt has a translucent layer and soft text shadows. Measured on the
OLED under PS4 and Tizen 7 alike, so moving between those two changes nothing; a report that Tizen
looked right did not reproduce here.

Three things produce it, in the stylesheet:
- `.app-quality-root .x { background-color: #000; display: inline }` on the text. The class is on
  every device (`S.push("app-quality-root")`, unconditional); it is the rules under it that differ.
- The dimming layer (`.XT6t8b` today, 80rem x 45rem, click-through) is compiled to opaque
  `rgb(11, 11, 11)` and hidden with `.app-quality-root ... { display: none }`.
- Leanback does not render that layer at all outside `full-animation` mode.

`env_forceFullAnimation` in the URL (`jta()`, Leanback's own override, read client-side) fixes the
third, and rewriting the rules the first two, matching by shape because the class names change.
`overlay_style.js` does both: it adds the flag with `history.replaceState` at document-start, so a load
of bare `/tv` that Leanback starts itself keeps it, where a flag in the configured URL would be lost.
Neither touches the identity, so the DRM result stands. Things that do NOT work: the flag alone (the
rules above still apply), or deleting every `.app-quality-root` rule (664 rules, and the opaque layer
then covers the video). Rules can be comma groups (345 of 6,836 here, 3 of the 11 text boxes), so the
rule hiding the layer is edited one selector at a time. A repair costs about 10 ms, and `<head>` did not
change in 18 s of browsing, so re-running it on every mutation needs no cache.

## Measured, not shipped: Cobalt on the document, PS4 on everything else

The two decisions read `User-Agent` on different requests: the UI build from `GET /tv`, the DRM choice
from `/player`. So a single request can carry each identity. A throwaway CDP prototype paused the
`/tv` Document request with `Fetch.enable` and continued it with the Cobalt UA, leaving the PS4
`Network.setUserAgentOverride` on everything else. Fresh signed-out profile, same walk, OLED, 2026-11-04:

| Arm | `navigator.userAgent` | What Leanback got | `X5xlTpuiRCE` | `aJBwX2eqZNk` |
|---|---|---|---|---|
| Cobalt everywhere (control) | Cobalt | `.L.CO.O`, tier 1, `browser` Cobalt, not limited-memory | `drm=1`, "Something went wrong" | `drm=1`, "Something went wrong" |
| Cobalt on `/tv` only | PS4 | `.L.CO.O`, tier 1, `browser` Cobalt, not limited-memory | 1080p, no `drm=` | 1080p, no `drm=` |

It would delete `overlay_style.js` and `env_forceFullAnimation`: the real Cobalt stylesheet instead of
a repaired low-tier one. Why it did not ship in 0.0.12:
- One pass, guest only. Signed-in is untested and L2 has never run against it.
- The pause screen was not seen: the only screenshot taken caught a pre-roll ad.
- `DevToolsClient` reads each reply synchronously and `Page.navigate` replies at commit, so a paused
  document would stall that call. It needs a read path that answers `Fetch.requestPaused`, on boot.
- Failure is worse. If the repair breaks the boxes come back; if YouTube ever compares the document's
  identity with the player's, playback could break, and that cannot be tested in advance.
- There is no fast way back. The launcher fetches no config, so a switch in `app.json` ships in the
  bundle: turning this off takes a release, and each user installing it.
- The assignment moves over time (see above), so one good run proves little. A failure here would be
  the bug this finding is about, intermittent, for signed-out users.

So the repair stays. Reopen this if Leanback changes keep breaking the repair, or a low-tier problem
appears that CSS cannot fix. Repeating the split on fresh profiles over several days would give
evidence first, at no risk to users.

Traps when repeating this: a `#/watch` deep link sends a guest session back to the account selector,
so the guest must be picked again or no video loads and "no `drm=`" means nothing. The two videos above
do go to DRM under Cobalt; `dQw4w9WgXcQ` does not, so it can never fail this check.
