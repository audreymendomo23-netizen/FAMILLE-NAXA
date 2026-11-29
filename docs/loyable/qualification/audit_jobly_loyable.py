"""Static audit of JOBLY archive. Never extract or execute donor code."""
import hashlib, json, pathlib, re, zipfile
p=pathlib.Path("jobly/Jobly-source-minimal (1).zip")
raw=p.read_bytes()
assert hashlib.sha256(raw).hexdigest()=="451739737fb6906fa640c88d4898bd1a086274e76a48ad3711b850da90e04dfc", "Archive changed: review provenance"
patterns={"auth":r"auth|session|login|password|identity","billing":r"billing|subscription|entitlement|payment|invoice","admin":r"admin|role|permission","support":r"support|chat|ticket","notification":r"notif|push","ai":r"assistant|ai.core|analytics","offline":r"offline|sync","security":r"security|audit|rate.limit","document":r"pdf|upload|attachment|storage"}
rows=[]
with zipfile.ZipFile(p) as z:
    infos=z.infolist()
    assert len(infos)<30000 and sum(i.file_size for i in infos)<250_000_000
    assert all(not i.flag_bits&1 and not pathlib.PurePosixPath(i.filename).is_absolute() and ".." not in pathlib.PurePosixPath(i.filename).parts for i in infos)
    assert z.testzip() is None
    for i in infos:
        if i.is_dir() or not re.search(r"\.(tsx?|jsx?|mjs|cjs|kt|java|sql|py|dart|go|rs)$",i.filename,re.I) or re.search(r"(^|/)(node_modules|dist|build|\.git|\.next|vendor)(/|$)",i.filename): continue
        body=z.read(i)
        src=body.decode("utf-8",errors="replace")
        labels=[k for k,v in patterns.items() if re.search(v,i.filename,re.I)]
        rows.append({"path":i.filename,"bytes":len(body),"sha256":hashlib.sha256(body).hexdigest(),"categories":labels,"local_import_count":len(re.findall(r"""(?:from\s*|import\s*)['"](?:\.|@/)""",src)),"jobly_domain_signal":bool(re.search(r"\b(jobly|career|candidate|recruitment|institution)\b",src,re.I)),"security_review_required":bool(re.search(r"service_role|security definer|localStorage|dangerouslySetInnerHTML",src,re.I))})
assert len(rows)==726, f"Unexpected source inventory: {len(rows)}"
counts={k:sum(k in r["categories"] for r in rows) for k in patterns}
assert all(counts.values()), counts
pathlib.Path("loyable-jobly-inventory.json").write_text(json.dumps({"archive_sha256":hashlib.sha256(raw).hexdigest(),"source_count":len(rows),"categories":counts,"sources":rows},indent=2),encoding="utf-8")
print("Full static inventory",len(rows),"sources; category counts",counts)
print("No runtime compatibility or secret values claimed.")
