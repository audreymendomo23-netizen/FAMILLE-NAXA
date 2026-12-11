from corpus_incremental import *
from corpus_bulk_test import fake,d
from tempfile import TemporaryDirectory
from corpus_archive import publish
s={"schema":2,"origin":{},"records":{},"articles":0,"indexedArticles":0,"fragments":0,"scienceValidated":False,"adviceAuthorized":False}
assert add(s,fake(d))==1
try:add(s,fake(d))
except ValueError:pass
else:raise AssertionError("overwriting old DOI")
with TemporaryDirectory() as tmp:
    root=Path(tmp);e=s["records"][d];key=hashlib.sha256(d.encode()).hexdigest()+".json";atomic(root/key,e)
    manifest={k:s[k] for k in ("schema","origin","articles","indexedArticles","fragments","scienceValidated","adviceAuthorized")}
    manifest["records"]=[{"doi":d,"file":key,"sha256":hashlib.sha256((root/key).read_bytes()).hexdigest(),"fragments":1}]
    atomic(root/"manifest.json",manifest);assert load_archive(root)["records"]==s["records"]
    (root/key).write_text("{}")
    try:load_archive(root)
    except ValueError:pass
    else:raise AssertionError("tampered archive accepted")
print("Incremental immutability and digest verification PASS (synthetic)")
