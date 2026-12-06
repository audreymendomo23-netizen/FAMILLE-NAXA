#!/usr/bin/env bash
# Wait for this exact checked-out application SHA, never use the canonical site.
set -euo pipefail
sha="$GITHUB_SHA"
run=""
for i in $(seq 1 90); do
  runs="$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/loyable-web-kanban-preview.yml/runs?head_sha=$sha&event=push&per_page=20")"
  run="$(jq -r --arg sha "$sha" '[.workflow_runs[] | select(.head_sha==$sha and .head_branch=="work/loyable-web-kanban-20261204")][0].id // empty' <<<"$runs")"
  if test -n "$run"; then
    info="$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$run")"
    test "$(jq -r .head_sha <<<"$info")" = "$sha"
    if test "$(jq -r .status <<<"$info")" = completed; then
      test "$(jq -r .conclusion <<<"$info")" = success
      break
    fi
  fi
  if test "$i" = 90; then echo "::error::Exact candidate preview not ready"; exit 1; fi
  sleep 15
done
jobs="$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$run/jobs?per_page=100")"
job="$(jq -er '[.jobs[]|select(.name=="preview" and .conclusion=="success")]|if length==1 then .[0].id else error("preview not uniquely qualified") end' <<<"$jobs")"
log="$(mktemp)"
trap 'rm -f "$log"' EXIT
gh api --allow-escape-sequences "repos/$GITHUB_REPOSITORY/actions/jobs/$job/logs" > "$log"
origin="$(python3 - "$log" <<'PY'
import pathlib,re,sys
s=pathlib.Path(sys.argv[1]).read_text(errors='replace')
s=re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]', '', s)
assert re.search(r'(?m)^\S+Z LOYABLE_IMMUTABLE_PREVIEW_READY\s*$',s)
assert '"revision":"entry_assets_identical_to_candidate_build","passed":23,"failed":0' in s
urls=set(re.findall(r'Deployment complete!.*?(https://[a-f0-9]{8,32}\.loyable(?:-[a-z0-9]+)?\.pages\.dev)',s))
assert len(urls)==1
print(next(iter(urls)))
PY
)"
printf 'origin=%s\nrevision=%s\n' "$origin" "$sha" >> "$GITHUB_OUTPUT"
