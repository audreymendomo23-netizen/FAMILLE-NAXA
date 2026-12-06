#!/usr/bin/env bash
# Resolve only the qualified immutable preview from the already running candidate.
set -euo pipefail
run=47679767129
sha=f8ac33d086844f74447d1f4d5a8897c1e4dd2455
for i in $(seq 1 120); do
  info="$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$run")"
  test "$(jq -r .head_sha <<<"$info")" = "$sha"
  test "$(jq -r .head_branch <<<"$info")" = work/loyable-web-kanban-20261204
  if [ "$(jq -r .status <<<"$info")" = completed ]; then
    test "$(jq -r .conclusion <<<"$info")" = success || { echo "::error::Pinned preview qualification failed"; exit 1; }
    break
  fi
  if [ "$i" = 120 ]; then echo "::error::Pinned preview still pending"; exit 1; fi
  sleep 20
done
jobs="$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$run/jobs?per_page=100")"
job="$(jq -er '[.jobs[]|select(.name=="preview" and .conclusion=="success")]|if length==1 then .[0].id else error("preview not uniquely qualified") end' <<<"$jobs")"
log="$(mktemp)"
trap 'rm -f "$log"' EXIT
gh api "repos/$GITHUB_REPOSITORY/actions/jobs/$job/logs" > "$log"
grep -q LOYABLE_IMMUTABLE_PREVIEW_READY "$log"
origin="$(grep -Eo 'https://[a-f0-9]{8,32}\.loyable(-[a-z0-9]+)?\.pages\.dev' "$log" | sort -u)"
test "$(printf '%s\n' "$origin" | wc -l)" -eq 1
[[ "$origin" =~ ^https://[a-f0-9]{8,32}\.loyable(-[a-z0-9]+)?\.pages\.dev$ ]]
printf 'origin=%s\n' "$origin" >> "$GITHUB_OUTPUT"
printf 'revision=%s\n' "$sha" >> "$GITHUB_OUTPUT"
echo "Qualified immutable preview: $origin"
