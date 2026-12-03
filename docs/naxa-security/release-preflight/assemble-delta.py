"""Prepare the ordered, atomic SECURITY delta from immutable reviewed candidates.
Never connects to any database. The output is a rehearsal candidate, not deployment approval.
"""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[3]
MANIFEST = ROOT / "docs/naxa-security/release-preflight/manifest.json"
m = json.loads(MANIFEST.read_text())
assert len(m["pending_candidates"]) == len(set(m["pending_candidates"])) == 38
assert len(m["expected_web_relations"]) == 43 and len(m["expected_web_rpcs"]) == 45
base = sorted(m["observed_hosted_relations"])
assert len(base) == 7 and all(re.fullmatch(r"sec_[a-z_]+", x) for x in base)
names = ", ".join("'" + x + "'" for x in base)
prefix = f"""-- SECURITY migration rehearsal; do not execute on production.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';
SELECT pg_advisory_xact_lock(hashtext('naxa-security-delta-rehearsal'));
DO $baseline$
BEGIN
 IF (SELECT array_agg(c.relname::text ORDER BY c.relname) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND left(c.relname,4)='sec_' AND c.relkind IN ('r','p','v','m')) IS DISTINCT FROM ARRAY[{names}]::text[]
 OR EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND left(p.proname,4)='sec_')
 OR EXISTS(SELECT 1 FROM pg_namespace WHERE nspname='sec_private')
 THEN RAISE EXCEPTION 'SECURITY baseline mismatch; no migration applied'; END IF;
END $baseline$;
"""
parts = [prefix]
inventory = []
for path in m["pending_candidates"]:
    assert re.fullmatch(r"docs/naxa-security/contracts/[a-z-]+-candidate\.sql", path), path
    blob = (ROOT / path).read_bytes()
    original = subprocess.check_output(["git", "show", m["candidate_commit"] + ":" + path], cwd=ROOT)
    assert blob == original, f"SQL changed since qualified source: {path}"
    text = blob.decode("utf-8")
    # Remove only the outer transaction statements. Inner function bodies are untouched.
    opening = re.search(r"(?im)^\s*begin;[ \t]*$", text)
    closing = re.search(r"(?im)^\s*commit;[ \t]*$", text)
    assert opening and closing and opening.end() < closing.start() and not text[closing.end():].strip(), path
    assert not any(line.strip() and not line.lstrip().startswith("--") for line in text[:opening.start()].splitlines()), path
    body = text[opening.end():closing.start()]
    assert not re.search(r"(?im)^\s*(begin|commit|rollback);[ \t]*$", body), f"Unexpected transaction boundary: {path}"
    parts += [f"\n-- SOURCE {path}\n", body]
    inventory.append({"path": path, "sha256": hashlib.sha256(blob).hexdigest()})
parts += ["\nCOMMIT;\n"]
out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
data = "\n".join(parts).encode()
(out / "security-delta-candidate.sql").write_bytes(data)
(out / "sources.json").write_text(json.dumps({"source_commit": m["candidate_commit"], "files": inventory, "delta_sha256": hashlib.sha256(data).hexdigest(), "status": "REHEARSAL_ONLY"}, indent=2) + "\n")
print("Atomic rehearsal candidate:", len(inventory), "sources")
