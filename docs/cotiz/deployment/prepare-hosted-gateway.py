#!/usr/bin/env python3
"""Reproduce the initial hosted COTIZ gateway v1, locked until official release."""
import argparse
import hashlib
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("output", type=Path, help="Write a local deployment candidate only")
args = parser.parse_args()
root = Path(__file__).resolve().parents[3]
source = root / "supabase/functions/cotiz-gateway/index.ts"
raw = source.read_bytes()
blob = hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()
if blob != "1f9f44ad01650c8f3242497baaf4b6fa3d0198fc":
    raise SystemExit("Source changed; review and requalify deployment guard before rebuilding")
marker = b" if(origin&&!origins.includes(origin))return reply({error:'forbidden'},403);"
guard = b" // Hosted launch guard: no real user/financial/KYC traffic before official launch approval.\n if(Deno.env.get('COTIZ_HOSTED_ENABLED')!=='true')return reply({error:'release_locked'},503);\n"
if raw.count(marker) != 1:
    raise SystemExit("Unexpected gateway source")
if args.output.resolve() == source.resolve():
    raise SystemExit("Do not overwrite canonical source")
args.output.write_bytes(raw.replace(marker, guard + marker, 1))
print("Prepared COTIZ hosted candidate; no deployment performed")
