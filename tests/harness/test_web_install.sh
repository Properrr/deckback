#!/usr/bin/env bash
# The one-line installer, run whole against a file:// site with flatpak, Steam and the clock faked.
# shellcheck disable=SC2016  # check() evals its condition
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 3
root="$(mktemp -d)"
trap 'rm -rf "$root"' EXIT
fails=0
check() { if eval "$2"; then echo "ok   $1"; else echo "FAIL $1"; fails=$((fails + 1)); sed 's/^/     /' "$home/out"; fi; }

site="$root/site"; bin="$root/bin"
mkdir -p "$site" "$bin"
cp config/steam_input.vdf "$site/"
# An empty process table: the helper must not see a Steam that runs on this computer.
mkdir "$root/proc"
sed "s|/proc|$root/proc|g" scripts/steam_shortcuts.py >"$site/steam_shortcuts.py"
cp -R flatpak/assets/steam "$site/steam"
cat >"$bin/flatpak" <<'S'
#!/usr/bin/env bash
case "$*" in
--version) echo "Flatpak 1.16.0" ;;
*--show-permissions*) echo "devices=dri;input;" ;;
esac
S
# "Running" is a file per process name; `steam -shutdown` removes Steam's unless it hangs.
cat >"$bin/pgrep" <<'S'
#!/usr/bin/env bash
case "$2" in steam) [ -e "$HOME/steam-on" ] ;; *gamescope*) [ -e "$HOME/gamescope-on" ] ;; esac
S
cat >"$bin/steam" <<'S'
#!/usr/bin/env bash
echo "steam $*" >>"$HOME/steam-calls"
[ "${1:-}" != -shutdown ] || [ -e "$HOME/steam-hangs" ] || rm -f "$HOME/steam-on"
S
printf '#!/usr/bin/env bash\n' >"$bin/sleep"
printf '#!/usr/bin/env bash\nexec "$@"\n' >"$bin/setsid"
printf '#!/usr/bin/env bash\necho "${FAKE_UID:-1000}"\n' >"$bin/id"
chmod +x "$bin"/*

# run <name> <answer|-> <file to create in HOME ...>: '-' means there is no terminal to ask on.
run() {
  home="$root/$1"; local tty="$home/tty"
  mkdir -p "$home/.local/share/Steam/userdata/840/config"
  [ "$2" = - ] && tty="$home/none" || printf '%s\n' "$2" >"$tty"
  shift 2
  for f in "$@"; do touch "$home/$f"; done
  HOME="$home" PATH="$bin:$PATH" DECKBACK_SITE="file://$site" DECKBACK_TTY="$tty" \
    bash <"${script:-scripts/web-install.sh}" >"$home/out" 2>&1
  rc=$?
  cfg="$home/.local/share/Steam/userdata/840/config"
}
tile() { [ -s "$cfg/shortcuts.vdf" ] && [ "$(find "$cfg/grid" -name '*.png' 2>/dev/null | wc -l)" = 5 ]; }

run off -
check "Steam off: tile and all five images" '[ $rc = 0 ] && tile'
run accept "" steam-on
check "Steam on: Enter closes it, adds the tile, reopens it" \
  '[ $rc = 0 ] && tile && [ "$(tr "\n" , <"$home/steam-calls")" = "steam -shutdown,steam ," ]'
run decline n steam-on
check "Steam on and declined: Steam untouched, and the missing tile is reported" \
  '[ $rc = 1 ] && [ ! -e "$home/steam-calls" ] && [ ! -e "$cfg/shortcuts.vdf" ] && grep -q "NOT in your Steam library" "$home/out"'
run hangs y steam-on steam-hangs
check "Steam ignores the shutdown: nothing is written" '[ $rc = 1 ] && [ ! -e "$cfg/shortcuts.vdf" ]'
run notty - steam-on
check "no terminal: Steam is never closed unasked" '[ $rc = 1 ] && [ ! -e "$home/steam-calls" ]'
run gamemode y steam-on gamescope-on
check "Game Mode: Steam is never closed" '[ $rc = 1 ] && [ ! -e "$home/steam-calls" ] && grep -q "Desktop Mode" "$home/out"'
FAKE_UID=0 run root -
check "root is refused" '[ $rc = 1 ] && [ ! -e "$cfg/shortcuts.vdf" ]'
head -c "$(($(wc -c <scripts/web-install.sh) - 20))" scripts/web-install.sh >"$root/cut.sh"
script="$root/cut.sh" run cut -
check "a download cut short runs nothing" '[ ! -s "$cfg/shortcuts.vdf" ] && ! grep -q "Adding the runtime" "$home/out"'
mv "$site/steam/icon.png" "$site/gone.png"
run missing -
check "a missing file is named" '[ $rc = 1 ] && grep -q "could not download .*icon.png" "$home/out"'

[ "$fails" = 0 ] || { echo "$fails check(s) failed"; exit 1; }
echo "web-install: all checks passed"
