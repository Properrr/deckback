#!/usr/bin/env bash
# L0 test for scripts/audio-repair.sh with a stub pactl: it unmutes Deckback's muted stream and no
# other, on a system whose pactl output is translated, and again when a stream event arrives.
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/bin" "$tmp/home/.local/share/flatpak/app/io.github.properrr.deckback"
cat >"$tmp/bin/pactl" <<'STUB'
#!/usr/bin/env bash
# A German pactl, unless LC_ALL=C asks for the original text.
case "$1" in
list)
  if [ "${LC_ALL:-}" = C ]; then head="Sink Input #" mute="Mute: yes" open="Mute: no"
  else head="Ziel-Eingabe #" mute="Stumm: ja" open="Stumm: nein"; fi
  printf '%s7\n\t%s\n\t\tpipewire.access.portal.app_id = "io.github.properrr.deckback"\n\n' "$head" "$mute"
  printf '%s8\n\t%s\n\t\tpipewire.access.portal.app_id = "org.example.other"\n\n' "$head" "$mute"
  printf '%s9\n\t%s\n\t\tpipewire.access.portal.app_id = "io.github.properrr.deckback"\n' "$head" "$open"
  ;;
subscribe)
  sleep 0.3
  if [ "${LC_ALL:-}" = C ]; then echo "Event 'change' on sink-input #7"; else echo "Ereignis »change« auf Ziel-Eingabe #7"; fi
  sleep 5
  ;;
set-sink-input-mute) echo "$2 $3" >>"$STUB_LOG" ;;
esac
STUB
chmod +x "$tmp/bin/pactl"

STUB_LOG="$tmp/log" HOME="$tmp/home" LC_ALL='' LANG=de_DE.UTF-8 PATH="$tmp/bin:$PATH" \
  timeout 1.5 bash scripts/audio-repair.sh

fail=0
if [ "$(sort -u "$tmp/log" 2>/dev/null)" = "7 0" ]; then echo "ok   unmutes only Deckback's muted stream"
else echo "FAIL unmuted: $(tr '\n' ';' <"$tmp/log" 2>/dev/null)"; fail=1; fi
if [ "$(wc -l <"$tmp/log" 2>/dev/null)" = 2 ]; then echo "ok   once at start and once on the event"
else echo "FAIL want 2 unmutes, got: $(cat "$tmp/log" 2>/dev/null)"; fail=1; fi
exit "$fail"
