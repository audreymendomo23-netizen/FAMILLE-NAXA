#!/usr/bin/env bash
# Retry ONLY a confirmed local host-port collision, before any fixture or schema.
set -euo pipefail
kind="${1:?kind required}"
suite="${2:?suite required}"
envfile="${3:?envfile required}"
helper="${GITHUB_WORKSPACE:?}/docs/apps/zipple/n1/backend/local-stack-config.py"
umask 077
log="$(mktemp)"
trap 'rm -f "$log"' EXIT
for attempt in 1 2 3; do
  python3 "$helper" configure supabase/config.toml "$kind" "$suite" "$attempt"
  if supabase start -x studio,imgproxy,inbucket,logflare,vector,supavisor 2>&1 | tee "$log"; then
    supabase status -o env > "$envfile"
    chmod 600 "$envfile"
    python3 "$helper" verify supabase/config.toml "$envfile"
    exit 0
  fi
  # Never stop a different project's containers, and never retry functional errors.
  if ! grep -Eqi 'address already in use|port is already allocated|failed to bind host port' "$log"; then
    exit 1
  fi
  echo "ZIPPLE_LOCAL_PORT_COLLISION attempt=$attempt"
  supabase stop --no-backup
  if [ "$attempt" = 3 ]; then exit 1; fi
done
