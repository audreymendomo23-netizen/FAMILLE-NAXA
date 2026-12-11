"""Cumulative research metadata catalog, not scientific approval. Atomic merge; no release authority."""
import argparse,json,re,hashlib
from pathlib import Path
from corpus_ingest import LICENSE
HEX=re.compile(r"^[a-f0-9]{64}$")
def atomic(path,data):
    tmp=path.with_suffix(path.suffix+".tmp");tmp.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf8");tmp.replace(path)
def identity(p,d):
    if not isinstance(p,str) or not re.fullmatch(r"PMC[0-9]+",p) or not isinstance(d,str) or not re.fullmatch(r"10\.\d{4,9}/[^\s]+",d):raise ValueError("identity")
    return p,d.casefold()
def merge(prior,reports,run,sha):
    if prior.get("schema")!=1 or prior.get("scienceValidated") is not False:raise ValueError("catalog schema")
    records={};dois={}
    def add(r):
        p,d=identity(r.get("pmcid"),r.get("doi"))
        if not LICENSE.fullmatch(r.get("license","")) or not HEX.fullmatch(r.get("sourceSha256","")) or not HEX.fullmatch(r.get("retrievalSha256","")) or not HEX.fullmatch(r.get("reportSha256","")) or not r.get("title") or not isinstance(r.get("authors"),list) or not r["authors"] or r.get("scientificValidation") is not False:raise ValueError("catalog provenance")
        if p in records and identity(p,records[p]["doi"])[1]!=d or d in dois and dois[d]!=p:raise ValueError("identity conflict")
        if p in records:return
        records[p]=r;dois[d]=p
    for r in prior.get("records",[]):add(r)
    for path in reports:
        raw=path.read_bytes();report=json.loads(raw)
        if report.get("scienceValidated") is not False:raise ValueError("report science flag")
        grouped={}
        for c in report.get("chunks",[]):
            if c.get("scientificValidation") is not False:raise ValueError("chunk science flag")
            s=c["source"];p,d=identity(s["pmcid"],s["doi"])
            if p in grouped and grouped[p]!=s:raise ValueError("inconsistent source")
            grouped[p]=s
        if len(grouped)!=report.get("articles"):raise ValueError("article count")
        for s in grouped.values():
            r={k:s[k] for k in ("pmcid","doi","title","authors","license","sourceSha256","retrievalSha256","retrievalUrl")}
            add(dict(r,reportSha256=hashlib.sha256(raw).hexdigest(),run=str(run),sha=sha,scientificValidation=False))
    return {"schema":1,"scienceValidated":False,"articles":len(records),"records":sorted(records.values(),key=lambda r:r["pmcid"]),"target1500Met":len(records)>=1500}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--prior",type=Path,required=True);p.add_argument("--out",type=Path,required=True);p.add_argument("--exclude",type=Path,required=True);p.add_argument("--run",required=True);p.add_argument("--sha",required=True);p.add_argument("reports",nargs="*",type=Path);a=p.parse_args()
    result=merge(json.loads(a.prior.read_text(encoding="utf8")),[x for x in a.reports if x.is_file()],a.run,a.sha)
    atomic(a.out,result);atomic(a.exclude,[{k:r[k] for k in ("pmcid","doi")} for r in result["records"]])
    print(json.dumps({"catalogArticles":result["articles"],"scienceValidated":False,"target1500Met":result["target1500Met"]}))
