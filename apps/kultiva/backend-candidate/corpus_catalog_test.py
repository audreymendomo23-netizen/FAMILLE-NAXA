from corpus_catalog import merge,atomic
from corpus_ingest import extract
from corpus_ingest_test import xml
from pathlib import Path
import tempfile,json
with tempfile.TemporaryDirectory() as tmp:
    p=Path(tmp)/"r.json";rows=extract(xml.replace(b"10.0/test",b"10.1234/test"),"PMC1","10.1234/test")
    for c in rows:c["source"].update(retrievalSha256="a"*64,retrievalUrl="https://example.invalid/fixture")
    atomic(p,{"articles":1,"scienceValidated":False,"chunks":rows})
    empty={"schema":1,"scienceValidated":False,"records":[]}
    first=merge(empty,[p],"fixture","a"*40);assert first["articles"]==1
    assert merge(first,[p],"second","b"*40)==first
    bad=json.loads(p.read_text());bad["chunks"][0]["source"]["license"]="https://creativecommons.org/licenses/by-nc/4.0/";atomic(p,bad)
    try:merge(first,[p],"third","c"*40)
    except ValueError:pass
    else:raise AssertionError("invalid license bypass")
print("Cumulative catalog idempotency and invalid license rejection PASS")
