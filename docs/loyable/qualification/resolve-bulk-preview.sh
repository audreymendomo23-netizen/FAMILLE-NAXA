#!/usr/bin/env bash
# Resolve the already qualified immutable preview; never execute raw logs.
set -euo pipefail
run=47692648595
sha=9e86423a348bb326e39790a455a54d3055555f6c
origin=https://a29dd057.loyable-r0g.pages.dev
info="$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$run")"
test "$(jq -r .head_sha <<<"$info")" = "$sha"
test "$(jq -r .head_branch <<<"$info")" = work/loyable-web-kanban-20261204
test "$(jq -r .status <<<"$info")" = completed
test "$(jq -r .conclusion <<<"$info")" = success
jobs="$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$run/jobs?per_page=100")"
job="$(jq -er '[.jobs[]|select(.name=="preview" and .conclusion=="success")]|if length==1 then .[0].id else error("preview not uniquely qualified") end' <<<"$jobs")"
log="$(mktemp)"
trap 'rm -f "$log"' EXIT
gh api --allow-escape-sequences "repos/$GITHUB_REPOSITORY/actions/jobs/$job/logs" > "$log"
python3 - "$log" "$origin" <<'PY'
import pathlib,re,sys
s=pathlib.Path(sys.argv[1]).read_text(errors='replace')
s=re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]', '', s)
assert re.search(r'(?m)^\S+Z LOYABLE_IMMUTABLE_PREVIEW_READY\s*$',s), 'missing actual preview readiness output'
assert '"revision":"entry_assets_identical_to_candidate_build","passed":23,"failed":0' in s, 'missing strict hosted review'
urls=set(re.findall(r'Deployment complete!.*?(https://[a-f0-9]{8,32}\.loyable(?:-[a-z0-9]+)?\.pages\.dev)',s))
assert urls=={sys.argv[2]}, 'deployment origin mismatch'
PY
printf 'origin=%s\nrevision=%s\n' "$origin" "$sha" >> "$GITHUB_OUTPUT"
echo "Qualified immutable preview: $origin"
