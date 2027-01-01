#!/usr/bin/env bash
# Deckback one-line "smart install" for a new Steam Deck.
#
#   curl -fsSL https://properrr.github.io/deckback/install.sh | bash
#
# Published AS install.sh by scripts/publish-repo.sh, next to every file fetched below. STANDALONE:
# does not source scripts/lib.sh. Adds the update repo + installs --user (so self-update works),
# confirms evdev access, then with Steam off writes the Steam shortcut + artwork (steam_shortcuts.py;
# undo with `steam_shortcuts.py remove`). Steam starts with Desktop Mode, so it offers to close and
# reopen it. Env: DECKBACK_SITE overrides the site base URL, DECKBACK_TTY where answers are read.
set -euo pipefail

APP=io.github.properrr.deckback
BASE="${DECKBACK_SITE:-https://properrr.github.io/deckback}"
FLATHUB="https://flathub.org/repo/flathub.flatpakrepo"
TTY="${DECKBACK_TTY:-/dev/tty}" # stdin is the script itself under curl | bash

say() { printf '\033[1;36m==>\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33mnote:\033[0m %s\n' "$*" >&2; }
die() {
  printf '\033[1;31merror:\033[0m %s\n' "$*" >&2
  exit 1
}

fetch() { curl -fsSL --retry 3 --retry-connrefused "$BASE/$1" -o "$2" || die "could not download $BASE/$1 — check the network and run this again."; }
steam_running() { pgrep -x steam >/dev/null 2>&1; }
wait_for_steam_exit() {
  for _ in $(seq 1 "$1"); do
    steam_running || return 0
    sleep 1
  done
  ! steam_running
}

# Get Steam closed: it rewrites shortcuts.vdf from memory when it exits, so an edit made while it runs
# is lost. Sets reopen_steam when we were the ones to close it. False if it is still running.
reopen_steam=0
close_steam() {
  steam_running || return 0
  if pgrep -x "gamescope|gamescope-wl" >/dev/null 2>&1; then
    die "this is Game Mode, where Steam cannot be closed. Deckback IS installed; to add it to your library,
     switch to Desktop Mode (STEAM button > Power > Switch to Desktop) and run this again."
  fi
  local answer=""
  if command -v steam >/dev/null 2>&1 && { : <"$TTY"; } 2>/dev/null; then
    printf 'Steam has to close for a moment to add Deckback to your library. Save any running game first.\n' >&2
    printf 'Close Steam now and reopen it afterwards? [Y/n] ' >&2
    read -r answer <"$TTY" || answer=n
    case "$answer" in
    [nN]*) ;;
    *)
      say "Closing Steam ..."
      steam -shutdown >/dev/null 2>&1 </dev/null || true
      reopen_steam=1
      wait_for_steam_exit 60 && return 0
      reopen_steam=0
      ;;
    esac
  fi
  warn "Close Steam yourself (Steam menu > Exit). Waiting up to 2 minutes ..."
  wait_for_steam_exit 120
}

# The body is a function, so a download cut short runs nothing.
main() {
  # --- 0. This only makes sense on a SteamOS-like host, run from Desktop Mode (Konsole). -------------
  [ "$(id -u)" -ne 0 ] || die "run this as the normal user, without sudo: it installs into your own account."
  command -v flatpak >/dev/null 2>&1 ||
    die "flatpak not found. Run this in SteamOS Desktop Mode: switch to Desktop, open Konsole, paste again."
  command -v python3 >/dev/null 2>&1 || die "python3 not found (SteamOS ships it — is this a Steam Deck?)."
  host_fp="$(flatpak --version 2>/dev/null | awk '{print $NF}')"
  if [ -n "$host_fp" ] && [ "$(printf '%s\n%s\n' 1.16.0 "$host_fp" | sort -V | head -1)" != "1.16.0" ]; then
    die "this host has flatpak ${host_fp}; Deckback needs >= 1.16.0 (where --device=input landed, which
     the gamepad depends on). Update SteamOS (3.5+ ships flatpak 1.16.x) and retry."
  fi

  # --- 1. Repo + install --user (what lets the app self-update via the portal). ------------------------
  say "Adding the runtime + Deckback repos ..."
  # The Freedesktop runtime comes from Flathub.
  flatpak remote-add --user --if-not-exists flathub "$FLATHUB" >/dev/null 2>&1 || true
  flatpak remote-add --user --if-not-exists deckback "$BASE/deckback.flatpakrepo"
  # An install from another remote (a bundle's "deckback-origin") cannot be switched over in place:
  # flatpak refuses with "already installed from remote X", which would abort here under `set -e`.
  origin="$(flatpak info --user --show-origin "$APP" 2>/dev/null || true)"
  if [ -n "$origin" ] && [ "$origin" != deckback ]; then
    die "Deckback is installed from '$origin', which never receives these updates. Remove it (your
     sign-in and settings are kept): flatpak uninstall --user $APP — then run this again."
  fi
  say "Installing or updating Deckback (first run also pulls the Freedesktop runtime — a few minutes) ..."
  # --or-update: re-running this is also the fix when a release adds a sandbox permission, which the
  # in-app self-update cannot accept.
  flatpak install --user -y --or-update deckback "$APP"

  # --- 2. Confirm evdev access. Without 'input', the gamepad fails silently. -------------
  # Mirrors scripts/lib.sh:flatpak_grants_input — only the devices= line counts; 'all' is a superset.
  perms="$(flatpak info --show-permissions "$APP" 2>/dev/null || true)"
  case "$(printf '%s\n' "$perms" | sed -n 's/^devices=//p')" in
  *input* | *all*) say "Controller (input) access is granted." ;;
  *)
    warn "granting controller (input) access ..."
    flatpak override --user --device=input "$APP" ||
      warn "could not grant it; if the gamepad does nothing, run: flatpak override --user --device=input $APP"
    ;;
  esac

  # --- 3. Fetch the Steam-tile helper + artwork into a scratch dir. ----------------------------------
  tmp="$(mktemp -d)" # global: the EXIT trap runs after main has returned
  trap 'rm -rf "$tmp"' EXIT
  say "Fetching the Steam library helper + tile artwork ..."
  fetch steam_shortcuts.py "$tmp/steam_shortcuts.py"
  fetch steam_input.vdf "$tmp/steam_input.vdf"
  mkdir -p "$tmp/steam"
  for png in capsule header hero logo icon; do
    fetch "steam/${png}.png" "$tmp/steam/${png}.png"
  done

  # --- 4. Steam must be OFF. -------------------------------------------------------------------------
  close_steam ||
    die "Steam is still running, so Deckback is NOT in your Steam library yet and has no icon there. The
     app itself is installed: close Steam and run this again to finish."

  # --- 5. Steam-off: write the shortcut + artwork ourselves (crc appid → art matches). --------------
  say "Adding 'Deckback' to your Steam library with full artwork ..."
  python3 "$tmp/steam_shortcuts.py" add
  python3 "$tmp/steam_shortcuts.py" art --assets "$tmp/steam"
  python3 "$tmp/steam_shortcuts.py" layout --template "$tmp/steam_input.vdf" ||
    warn "Could not set Deckback's controller layout, so Settings > Controls cannot turn the trackpads off."

  if [ "$reopen_steam" = 1 ]; then
    say "Reopening Steam ..."
    setsid steam >/dev/null 2>&1 </dev/null &
  fi

  say "Done. 'Deckback' is in your Steam library with its artwork. Return to Game Mode to play."
  cat >&2 <<'EOF'

In Game Mode:
  - Controls: A=select · B=back · X=play/pause · L1/R1=scrub · L2/R2=previous/next chapter · View=captions · Menu=settings (hold Y there to exit).
  - The "Deckback" controller layout is set for you, unless you had already chosen another one.
  - DRM (rentals/some originals) is OFF by default; free YouTube needs nothing (docs/SUPPORT.md).
EOF
}

main "$@"
