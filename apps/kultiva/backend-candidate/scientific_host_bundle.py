"""Prepare strictly scoped static AGRICOLTE preview; no other apps, credentials or review queue."""
import argparse,hashlib,json,shutil
from pathlib import Path
from scientific_independent_review import audit
def build(web,archive,out):
    report,_=audit(archive)
    source=web/"scientific-data"/"evidence.json";pack=json.loads(source.read_text())
    if pack["archiveManifestSha256"]!=report["archiveManifestSha256"] or len(pack["sources"])!=report["articles"] or len(pack["fragments"])!=report["fragments"] or any(pack[k] is not False for k in ("scientificValidation","adviceAuthorized","generationEnabled")):raise ValueError("pack stale or scope")
    out.mkdir(parents=True,exist_ok=True)
    for x in web.iterdir():
        if x.is_file() and not x.name.startswith(".") and x.suffix in (".mjs",".js",".html",".css",".svg",".webmanifest"):shutil.copyfile(x,out/x.name)
    (out/"scientific-data").mkdir(exist_ok=True);shutil.copyfile(source,out/"scientific-data"/"evidence.json")
    if any(x.stat().st_size>25*1024*1024 for x in out.rglob("*") if x.is_file()):raise ValueError("asset size")
    proof={"archiveManifestSha256":report["archiveManifestSha256"],"articles":report["articles"],"fragments":report["fragments"],"evidenceSha256":hashlib.sha256(source.read_bytes()).hexdigest(),"mode":"extractive_rag","neuralGeneration":False,"adviceAuthorized":False}
    (out/"scientific-data"/"release.json").write_text(json.dumps(proof))
    print(json.dumps(proof))
if __name__=="__main__":
    a=argparse.ArgumentParser()
    for k in ("web","archive","out"):a.add_argument("--"+k,type=Path,required=True)
    x=a.parse_args();build(x.web,x.archive,x.out)
