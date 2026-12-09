#!/usr/bin/env bash
set -euo pipefail
umask 077
test "${GITHUB_ACTIONS:-}" = true
ROOT="$(pwd)"
LAB="$(mktemp -d "${RUNNER_TEMP:?}/cotiz-b1-x03.XXXXXX")"
export COTIZ_RESTORE_LAB="$LAB"
export NODE_PATH="$RUNNER_TEMP/cotiz-restore-tools/node_modules"
export COTIZ_DB_CONTAINER=supabase_db_cotiz-b1-x03-ci
unset SUPABASE_ACCESS_TOKEN SUPABASE_DB_PASSWORD DATABASE_URL PGHOST PGPORT PGUSER PGPASSWORD PGSERVICE PGSERVICEFILE PGOPTIONS
cleanup(){ (cd "$LAB"; if test -f supabase/config.toml; then supabase stop --no-backup >/dev/null 2>&1 || true; fi); rm -rf "$LAB"; }
trap cleanup EXIT
bash "$ROOT/docs/cotiz/b1/candidat-2026-11-29/qualification/prepare.sh" "$LAB/candidate"
cd "$LAB"
supabase init
sed -i 's/^project_id = .*/project_id = "cotiz-b1-x03-ci"/;s/^major_version = .*/major_version = 17/' supabase/config.toml
python3 - <<'PY'
from pathlib import Path
import re,tomllib
p=Path('supabase/config.toml');s=p.read_text()
pat=r'(?m)^\[auth\.mfa\.totp\]\s*\n(?:(?!^\[)[^\n]*\n)*'
assert len(list(re.finditer(pat,s)))==1
s=re.sub(pat,'[auth.mfa.totp]\nenroll_enabled = true\nverify_enabled = true\n\n',s)
# CLI 2.75 uses [inbucket]. This recipe does not exercise SMTP; disable the unused listener explicitly.
mail=r'(?m)(^\[inbucket\][ \t]*\n(?:(?!^\[)[^\n]*\n)*?^enabled[ \t]*=[ \t]*)true\b'
s,n=re.subn(mail,r'\g<1>false',s)
assert n==1 or tomllib.loads(s).get('inbucket',{}).get('enabled') is False
assert tomllib.loads(s)['inbucket']['enabled'] is False
assert tomllib.loads(s)['auth']['mfa']['totp']['verify_enabled']
p.write_text(s)
PY
cat >> supabase/config.toml <<'TOML'
[functions.cotiz-b1]
verify_jwt = false
TOML
mkdir -p supabase/functions/cotiz-b1
cp "$LAB/candidate/docs/cotiz/b1/gateway/index.ts" supabase/functions/cotiz-b1/index.ts
printf 'COTIZ_ALLOWED_ORIGINS=http://127.0.0.1:4173\nCOTIZ_TERMS_VERSION=fixture-b1\nCOTIZ_KYC_APPROVED=false\nCOTIZ_KYC_UPLOAD_APPROVED=false\n' > supabase/functions/.env
start(){
 supabase start -x studio,imgproxy,inbucket,logflare,vector,supavisor
 supabase status -o env > "$LAB/local.env"
 set -a; source "$LAB/local.env"; set +a
 case "$DB_URL" in postgres*://*@127.0.0.1:*/*|postgres*://*@localhost:*/*) ;; *) exit 1;; esac
 case "$API_URL" in http://127.0.0.1:*|http://localhost:*) ;; *) exit 1;; esac
 for m in schema.sql schema-extension.sql private-storage.sql capacity-and-suspended-history.sql invitation-links.sql mandate-integrity.sql; do
  psql "$DB_URL" -X -v ON_ERROR_STOP=1 -f "$LAB/candidate/docs/cotiz/b1/$m"
 done
 psql "$DB_URL" -X -v ON_ERROR_STOP=1 -c "NOTIFY pgrst, 'reload schema'"
}
start
node "$ROOT/docs/cotiz/b1/qualification-auth-storage/restore.cjs" backup
supabase stop --no-backup
start
node "$ROOT/docs/cotiz/b1/qualification-auth-storage/restore.cjs" restore
