#!/usr/bin/env bash
# L0 tests that scripts/release.sh builds only the tagged commit: HEAD must be the tag, with no local
# changes, even under FORCE=1. A scratch repo and a stub flatpak.sh stand in for the real build.
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/scripts" "$tmp/cobalt/src/out/deck"
cp scripts/lib.sh scripts/release.sh "$tmp/scripts/"
printf '#!/bin/sh\necho BUILT; exit 9\n' >"$tmp/scripts/flatpak.sh"
printf '#!/bin/sh\n' >"$tmp/cobalt/src/out/deck/content_shell"
chmod +x "$tmp/scripts/flatpak.sh" "$tmp/cobalt/src/out/deck/content_shell"
echo 1.2.3 >"$tmp/VERSION"
echo cobalt >"$tmp/.gitignore"
g() { git -C "$tmp" -c user.name=t -c user.email=t@example.invalid -c core.hooksPath=/dev/null -c commit.gpgsign=false -c tag.gpgsign=false "$@"; }
g init -q && g add -A && g commit -qm one && g tag v1.2.3

fail=0
# check <name> <want-built 0|1> <want-rc>
check() {
  local out rc built=0
  out="$(cd "$tmp" && FORCE=1 RELEASE_ENGINE_PRESET=deck COBALT_SRC=./cobalt bash scripts/release.sh v1.2.3 2>&1)"
  rc=$?
  case "$out" in *BUILT*) built=1 ;; esac
  if [ "$built" = "$2" ] && [ "$rc" = "$3" ]; then echo "ok   $1"
  else echo "FAIL $1: built=$built rc=$rc"; echo "$out" | sed 's/^/     /'; fail=1; fi
}
check "the tagged commit is built" 1 9
echo x >"$tmp/untracked"
check "an untracked file does not block it" 1 9
echo "# edit" >>"$tmp/scripts/flatpak.sh"
check "a local change is refused" 0 2
g commit -qam two
check "a commit past the tag is refused" 0 2
exit "$fail"
