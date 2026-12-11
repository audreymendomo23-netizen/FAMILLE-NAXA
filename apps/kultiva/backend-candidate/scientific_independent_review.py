"""Independent implementation of archive integrity audit and human review intake.
Technical verification is NOT scientific peer review. No automatic authorization."""
import argparse, hashlib, json, re, subprocess, tempfile
from pathlib import Path
from urllib.parse import urlsplit
from collections import Counter
from corpus_catalog import atomic

DOI=re.compile(r"10\.\d{4,9}/\S+")
LICENSE=re.compile(r"https?://creativecommons\.org/(?:licenses/by/[234]\.0|publicdomain/zero/1\.0)/?")
HEX=re.compile(r"[0-9a-f]{64}")
CRITERIA=("identity","rights","relevance","study_design","methodology","sample_and_uncertainty","local_applicability","limitations","conflicts_of_interest","contradictory_evidence")
def digest(raw):return hashlib.sha256(raw).hexdigest()
def canon(obj):return json.dumps(obj,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()
def audit(root):
    raw=(root/"manifest.json").read_bytes();m=json.loads(raw)
    if m["schema"]!=2 or m["scienceValidated"] is not False or m["adviceAuthorized"] is not False:raise ValueError("archive scope")
    packets=[];seen=set();fragment_ids=set();records=[]
    for entry in m["records"]:
        doi=entry["doi"]
        if not DOI.fullmatch(doi) or doi!=doi.casefold() or doi in seen:raise ValueError("DOI uniqueness")
        seen.add(doi);name=digest(doi.encode())+".json"
        if name!=entry["file"]:raise ValueError("manifest filename")
        data=(root/name).read_bytes()
        if digest(data)!=entry["sha256"]:raise ValueError("file tampering")
        item=json.loads(data);source=item["source"]
        if source["doi"].casefold()!=doi or not LICENSE.fullmatch(source["license"]) or not source["title"] or not isinstance(source["authors"],list) or not source["authors"] or any(not isinstance(x,str) or not x.strip() for x in source["authors"]):raise ValueError("attribution")
        if not all(HEX.fullmatch(source.get(k,"")) for k in ("sourceSha256","retrievalSha256")):raise ValueError("source hash")
        u=urlsplit(source["retrievalUrl"])
        if u.scheme!="https" or not u.hostname or u.username or u.password or re.search(r"api[_-]?key|token|authorization",u.query,re.I):raise ValueError("unsafe retrieval provenance")
        fragments=item["fragments"]
        if len(fragments)!=entry["fragments"] or not fragments:raise ValueError("fragment inventory")
        sections=Counter()
        for f in fragments:
            t=f["text"];fid=f["id"];h=digest(t.encode())
            if not 40<=len(t)<=1200 or f["textSha256"]!=h or fid!=doi+":"+h or fid in fragment_ids or f["scientificValidation"] is not False or f["adviceAuthorized"] is not False:raise ValueError("fragment hash or authorization")
            if f["source"]["doi"].casefold()!=doi or any(f["source"][k]!=source[k] for k in ("sourceSha256","retrievalSha256","license")):raise ValueError("source mismatch")
            fragment_ids.add(fid);sections[f["section"]]+=1
        packet={"doi":doi,"title":source["title"],"authors":source["authors"],"license":source["license"],"sourceSha256":source["sourceSha256"],"retrievalSha256":source["retrievalSha256"],"archiveFile":name,"archiveFileSha256":entry["sha256"],"fragments":len(fragments),"sections":dict(sections),"sourceUrl":"https://doi.org/"+doi,"criteria":{k:None for k in CRITERIA},"status":"pending_independent_reviewer"}
        packet["reviewId"]=digest(canon(packet));packets.append(packet);records.append(item)
    if len(seen)!=m["articles"] or len(fragment_ids)!=m["fragments"] or len(seen)!=m["indexedArticles"]:raise ValueError("counts")
    return {"archiveManifestSha256":digest(raw),"articles":len(seen),"fragments":len(fragment_ids),"technicalAuditPassed":True,"scientificValidation":False,"adviceAuthorized":False,"packets":packets},records
def verify_decision(packet,decision,registry,signature):
    """Verify detached signature using an explicitly enrolled expert public key.
    Enrollment/identity evidence is external, not inferred from a self-declared name."""
    required={"reviewId","reviewerId","decision","criteria","rationale","conflictDeclared","reviewReference","reviewedAt"}
    if set(decision)!=required or decision["reviewId"]!=packet["reviewId"] or decision["decision"] not in ("accept_research_only","reject","request_revision") or set(decision["criteria"])!=set(CRITERIA) or any(v not in ("pass","fail","uncertain") for v in decision["criteria"].values()):raise ValueError("decision shape")
    if decision["decision"]=="accept_research_only" and (any(v!="pass" for v in decision["criteria"].values()) or decision["conflictDeclared"] is not False):raise ValueError("unresolved acceptance")
    if not all(isinstance(decision[k],str) and decision[k].strip() for k in ("reviewerId","rationale","reviewReference","reviewedAt")) or type(decision["conflictDeclared"]) is not bool:raise ValueError("review metadata")
    reviewer=registry.get(decision["reviewerId"])
    if not reviewer or reviewer.get("active") is not True or not reviewer.get("identityEvidence") or not reviewer.get("mandateReference") or reviewer.get("independent") is not True:raise PermissionError("reviewer not enrolled")
    if not isinstance(signature,bytes) or not 1<=len(signature)<=8192:raise ValueError("signature")
    with tempfile.TemporaryDirectory() as tmp:
        root=Path(tmp);(root/"key.pem").write_text(reviewer["publicKeyPem"]);(root/"decision.json").write_bytes(canon(decision));(root/"sig").write_bytes(signature)
        r=subprocess.run(["openssl","dgst","-sha256","-verify",str(root/"key.pem"),"-signature",str(root/"sig"),str(root/"decision.json")],capture_output=True,timeout=10)
        if r.returncode:raise PermissionError("invalid signature")
    return {"decision":decision,"verifiedSignature":True,"researchOnly":True,"adviceAuthorized":False}
def main():
    a=argparse.ArgumentParser();a.add_argument("--archive",type=Path,required=True);a.add_argument("--out",type=Path,required=True);x=a.parse_args();x.out.mkdir(parents=True,exist_ok=True)
    report,_=audit(x.archive)
    atomic(x.out/"independent-review-queue.json",report)
    summary={k:v for k,v in report.items() if k!="packets"};summary.update({"pendingHumanReviews":len(report["packets"]),"verifiedHumanReviews":0,"reviewerRegistryEnrolled":0})
    atomic(x.out/"independent-review-summary.json",summary);print(json.dumps(summary))
if __name__=="__main__":main()
