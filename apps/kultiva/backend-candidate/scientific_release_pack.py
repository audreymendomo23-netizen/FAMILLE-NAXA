"""Build common read-only Web/Android evidence pack from audited immutable archive.
No user data, no network, no generated advice. All fragments retained."""
import argparse,json,hashlib
from pathlib import Path
from scientific_independent_review import audit
from scientific_evidence import EvidenceIndex
from corpus_incremental import load_archive
from corpus_catalog import atomic
def build(archive,graph_path,out):
    report,_=audit(archive);s=load_archive(archive);g=json.loads(graph_path.read_text());idx=EvidenceIndex(s,g)
    records=[];docs=[]
    for d,e in sorted(s["records"].items()):
        source=e["source"];i=len(records)
        records.append({"doi":d,"title":source["title"],"authors":source["authors"],"license":source["license"],"sourceSha256":source["sourceSha256"],"retrievalSha256":source["retrievalSha256"]})
        for f in e["fragments"]:
            docs.append({"source":i,"id":f["id"],"hash":f["textSha256"],"section":f["section"],"text":f["text"],"concepts":sorted(f["conceptVector"]),"agrovoc":sorted(idx.links.get(f["id"],()))})
    pack={"schema":1,"indexRevision":idx.revision,"archiveManifestSha256":report["archiveManifestSha256"],"scientificValidation":False,"adviceAuthorized":False,"generationEnabled":False,"sources":records,"fragments":docs,"labels":[{"uri":u,"labels":n["labels"]} for u,n in idx.nodes.items()]}
    out.parent.mkdir(parents=True,exist_ok=True);atomic(out,pack)
    print(json.dumps({"sources":len(records),"fragments":len(docs),"bytes":out.stat().st_size,"sha256":hashlib.sha256(out.read_bytes()).hexdigest()}))
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("--archive",type=Path,required=True);a.add_argument("--graph",type=Path,required=True);a.add_argument("--out",type=Path,required=True);x=a.parse_args();build(x.archive,x.graph,x.out)
