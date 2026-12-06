#!/usr/bin/env bash
# Resolve only the qualified immutable preview from the already running candidate.
set -euo pipefail
run=47681427929
sha=23cdd53c3e6c6a7ce038ea65d20c065749eb6f18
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
gh api --allow-escape-sequences "repos/$GITHUB_REPOSITORY/actions/jobs/$job/logs" > "$log"
# Raw logs are never printed or executed. Strip ANSI control sequences before matching actual output.
python3 - "$log" <<'PY'
import pathlib,re,sys
p=pathlib.Path(sys.argv[1])
s=p.read_text(errors="replace")
p.write_text(re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]', '', s))
PY
grep -Eq 'Z LOYABLE_IMMUTABLE_PREVIEW_READY[[:space:]]*
test "$(printf '%s\n' "$origin" | wc -l)" -eq 1
[[ "$origin" =~ ^https://[a-f0-9]{8,32}\.loyable(-[a-z0-9]+)?\.pages\.dev$ ]]
printf 'origin=%s\n' "$origin" >> "$GITHUB_OUTPUT"
printf 'revision=%s\n' "$sha" >> "$GITHUB_OUTPUT"
echo "Qualified immutable preview: $origin"
 "$log"
grep -Fq '"revision":"entry_assets_identical_to_candidate_build","passed":23,"failed":0' "$log"
origin="$(grep 'Deployment complete!' "$log" | grep -Eo 'https://[a-f0-9]{8,32}\.loyable(-[a-z0-9]+)?\.pages\.dev' | sort -u)"
test "$origin" = "https://2a2d8c5d.loyable-r0g.pages.dev"
test "$(printf '%s\n' "$origin" | wc -l)" -eq 1
[[ "$origin" =~ ^https://[a-f0-9]{8,32}\.loyable(-[a-z0-9]+)?\.pages\.dev$ ]]
printf 'origin=%s\n' "$origin" >> "$GITHUB_OUTPUT"
printf 'revision=%s\n' "$sha" >> "$GITHUB_OUTPUT"
echo "Qualified immutable preview: $origin"
