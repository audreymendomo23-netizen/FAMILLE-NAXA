#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")" && pwd)"
dest="$root/src/main/assets/agricolte_hero.jpg"
mkdir -p "$(dirname "$dest")"
temp="$(mktemp)"
trap 'rm -f "$temp"' EXIT
curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' --retry 2 --retry-max-time 90 --max-time 45 --user-agent 'AGRICOLTE-Android-build/0.2.1 (public CC0 image asset; github.com/audreymendomo23-netizen/FAMILLE-NAXA)' 'https://upload.wikimedia.org/wikipedia/commons/f/f9/Tea_Farm_in_Cameroon.jpg' -o "$temp"
printf '%s  %s\n' bc016a92b7371ab5b393a7d07a2ef8a8e89fd4db "$temp" | sha1sum -c -
test "$(wc -c < "$temp")" = 2651537
cp "$temp" "$dest"
sha256sum "$dest"
