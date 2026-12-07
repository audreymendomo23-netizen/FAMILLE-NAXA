#!/usr/bin/env bash
# Exact application candidate; derive immutable origin only from its successful deployment log.
set -euo pipefail
run=47808924981
sha=77f83619cade258bb932625b5dd57cb25e99d796
application=aaf0a3ac6f2aef3f2a3e9cdc5b6017ad6cfc8a7f
# The preview was superseded by a qualification-only commit; prove equivalence.
comparison="$(gh api "repos/$GITHUB_REPOSITORY/compare/$application...$sha")"
jq -e --arg app "$application" '.status=="ahead" and .merge_base_commit.sha==$app and (.files|length)==5 and ([.files[].filename]|sort)==(["docs/loyable/LOYABLE_CONTINUITE.md","docs/loyable/qualification/conformity-journeys.mjs","docs/loyable/qualification/hosted-backend-smoke.mjs","docs/loyable/qualification/hosted-visual-audit.mjs","docs/loyable/qualification/resolve-current-uiux-preview.sh"]|sort)' <<<"$comparison" >/dev/null
echo "Verified unchanged application $application; preview revision $sha"

for attempt in $(seq 1 90); do
  info="$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$run")"
  test "$(jq -r .head_sha <<<"$info")" = "$sha"
  test "$(jq -r .head_branch <<<"$info")" = work/loyable-web-kanban-20261204
  if [ "$(jq -r .status <<<"$info")" = completed ]; then
    test "$(jq -r .conclusion <<<"$info")" = success
    break
  fi
  sleep 10
done
test "$(jq -r .status <<<"$info")" = completed
test "$(jq -r .conclusion <<<"$info")" = success
jobs="$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$run/jobs?per_page=100")"
job="$(jq -er '[.jobs[]|select(.name=="preview" and .conclusion=="success")]|if length==1 then .[0].id else error("preview not uniquely qualified") end' <<<"$jobs")"
log="$(mktemp)"
trap 'rm -f "$log"' EXIT
gh api --allow-escape-sequences "repos/$GITHUB_REPOSITORY/actions/jobs/$job/logs" > "$log"
origin="$(python3 - "$log" <<'PY'
import pathlib,re,sys
s=pathlib.Path(sys.argv[1]).read_text(errors='replace')
s=re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]', '', s)
assert re.search(r'(?m)^\S+Z LOYABLE_IMMUTABLE_PREVIEW_READY\s*$',s), 'missing actual preview readiness output'
assert '"revision":"entry_assets_identical_to_candidate_build","passed":23,"failed":0' in s, 'missing strict hosted review'
urls=set(re.findall(r'Deployment complete!.*?(https://[a-f0-9]{8,32}\.loyable(?:-[a-z0-9]+)?\.pages\.dev)',s))
assert len(urls)==1, 'deployment origin not unique'
print(next(iter(urls)))
PY
)"
printf 'origin=%s\nrevision=%s\npreview_revision=%s\n' "$origin" "$application" "$sha" >> "$GITHUB_OUTPUT"
echo "Qualified immutable preview: $origin"
