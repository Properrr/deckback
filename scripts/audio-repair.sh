#!/usr/bin/env bash
# Host-side helper: unmutes Deckback's audio stream, which SteamOS can restore muted and the sandbox
# may not change. Acts on PulseAudio stream events, so it sleeps while nothing changes, and removes
# itself once Deckback has been gone for a while.
set -euo pipefail

export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}"
export LC_ALL=C # pactl translates its output, and the parsing below needs the original

APP="io.github.properrr.deckback"
BIN="$HOME/.local/bin/deckback-audio-repair"
UNIT="deckback-audio-repair.service"
UNIT_PATH="$HOME/.config/systemd/user/$UNIT"
RETRY_SECONDS=2  # between connections to a sound server that went away
CHECK_SECONDS=60 # between installed-checks, each with a repair in case an event was missed
# How long Deckback must be continuously absent before the helper removes itself. A Deckback update
# is an uninstall followed by an install, so the grace period must outlast it.
MISSING_GRACE_SECONDS=900
MISSING_LIMIT=$((MISSING_GRACE_SECONDS / CHECK_SECONDS))

deckback_installed() {
  compgen -G "$HOME/.local/share/flatpak/app/$APP" >/dev/null 2>&1 ||
    compgen -G "/var/lib/flatpak/app/$APP" >/dev/null 2>&1
}

self_uninstall() {
  # Transient unit = its own cgroup, so stopping this service cannot kill the cleanup mid-way.
  local cleanup="systemctl --user disable --now '$UNIT'; rm -f '$BIN' '$UNIT_PATH'; systemctl --user daemon-reload"
  if command -v systemd-run >/dev/null 2>&1; then
    systemd-run --user --collect --quiet /bin/sh -c "$cleanup" || true
  else
    setsid /bin/sh -c "$cleanup" </dev/null >/dev/null 2>&1 &
  fi
  exit 0
}

repair() {
  local input_id
  while read -r input_id; do
    [[ -n "$input_id" ]] || continue
    pactl set-sink-input-mute "$input_id" 0 || true
  done < <(
    pactl list sink-inputs 2>/dev/null | awk '
      /^Sink Input #/ { id=$3; sub(/^#/, "", id); deck=0; muted=0 }
      /pipewire.access.portal.app_id = "io.github.properrr.deckback"/ { deck=1 }
      /Mute: yes/ { muted=1 }
      /^$/ { if (deck && muted) print id; deck=0 }
      END { if (deck && muted) print id }
    '
  )
}

missing=0
next_check=$CHECK_SECONDS
# At most once per CHECK_SECONDS, however often it is called.
periodic_check() {
  ((SECONDS >= next_check)) || return 0
  next_check=$((SECONDS + CHECK_SECONDS))
  if deckback_installed; then
    missing=0
  else
    missing=$((missing + 1))
    if ((missing >= MISSING_LIMIT)); then self_uninstall; fi
  fi
  repair
}

while :; do
  exec {events}< <(exec pactl subscribe 2>/dev/null)
  repair
  while :; do
    periodic_check
    rc=0
    read -r -t "$CHECK_SECONDS" event <&"$events" || rc=$?
    if ((rc == 0)); then
      case "$event" in *" on sink-input #"*) repair ;; esac
    elif ((rc <= 128)); then
      break # the sound server went away; above 128 is the read timeout
    fi
  done
  exec {events}<&-
  sleep "$RETRY_SECONDS"
done
