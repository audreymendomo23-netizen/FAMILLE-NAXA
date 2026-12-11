"""Validate an immutable corpus snapshot before an additive git archive commit."""
import argparse,hashlib,json,re
from pathlib import Path
from corpus_bulk import fragment,doi_value,vector
from corpus_ingest import LICENSE
from corpus_catalog import HEX,atomic
def publish(snapshot,root):
    if snapshot.get("schema")!=2 or snapshot.get("scienceValidated") is not False or snapshot.get("adviceAuthorized") is not False:raise ValueError("scope")
    records=snapshot["records"];ids=set();indexed=0;manifest=[]
    if not 52<=len(records)<=1500:raise ValueError("record bound")
    root.mkdir(parents=True,exist_ok=True)
    for d,e in sorted(records.items()):
        s=e["source"]
        if doi_value(d)!=d or doi_value(s.get("doi"))!=d or not LICENSE.fullmatch(s.get("license","")) or not s.get("authors") or not s.get("title") or any(not HEX.fullmatch(s.get(k,"")) for k in ("sourceSha256","retrievalSha256")):raise ValueError("record provenance")
        for f in e["fragments"]:
            if f!=fragment(f) or doi_value(f["source"]["doi"])!=d or f["source"]["sourceSha256"]!=s["sourceSha256"] or f["source"]["retrievalSha256"]!=s["retrievalSha256"] or f["id"] in ids:raise ValueError("fragment integrity")
            ids.add(f["id"])
        indexed+=bool(e["fragments"])
        key=hashlib.sha256(d.encode()).hexdigest()+".json"
        path=root/key
        if path.exists():
            prior=json.loads(path.read_text())
            if prior!=e:raise ValueError("immutable source collision; review required")
        else:atomic(path,e)
        manifest.append({"doi":d,"file":key,"sha256":hashlib.sha256(path.read_bytes()).hexdigest(),"fragments":len(e["fragments"])})
    if snapshot["articles"]!=len(records) or snapshot["indexedArticles"]!=indexed or snapshot["fragments"]!=len(ids) or len(ids)<2176:raise ValueError("snapshot counts")
    dest=root/"manifest.json"
    if dest.exists():
        prior=json.loads(dest.read_text())
        existing={r["doi"]:r for r in prior["records"]};new={r["doi"]:r for r in manifest}
        if any(new.get(d)!=r for d,r in existing.items()):raise ValueError("prior archive would be lost")
    atomic(dest,{"schema":2,"origin":snapshot["origin"],"articles":len(records),"indexedArticles":indexed,"fragments":len(ids),"scienceValidated":False,"adviceAuthorized":False,"records":manifest})
    print(json.dumps({"archivedArticles":len(records),"archivedFragments":len(ids),"indexedArticles":indexed}))
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("snapshot",type=Path);a.add_argument("root",type=Path);x=a.parse_args();publish(json.loads(x.snapshot.read_text()),x.root)
