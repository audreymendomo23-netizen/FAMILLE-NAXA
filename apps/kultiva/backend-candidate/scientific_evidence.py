"""Read-only, attributable scientific retrieval candidate; no generation or prescription.
AGROVOC links and concept vectors are retrieval signals, never proof of relevance."""
import argparse, hashlib, json, math, re, time
from pathlib import Path
from collections import Counter,defaultdict
from corpus_incremental import load_archive
from corpus_bulk import tokens, vector
from corpus_sources import doi_value
from corpus_catalog import atomic
from corpus_ingest import LICENSE

CONSUMERS={"doctor_ia","coach_ia","academy","laboratory","farm_twin","experts","library"}
STOP=set("le la les un une des du de et en pour dans sur au aux avec par est ce qui que quoi comment quel quelle the a an of and in to for on with is are how what which".split())
def words(s):return [w for w in tokens(s) if w not in STOP]
def canonical_digest(obj):return hashlib.sha256(json.dumps(obj,sort_keys=True,ensure_ascii=False,separators=(",",":")).encode()).hexdigest()
def graph_links(snapshot,graph):
    if graph.get("scienceValidated") is not False or graph.get("adviceAuthorized") is not False:raise ValueError("graph authorization")
    fr={f["id"]:f for e in snapshot["records"].values() for f in e["fragments"]}
    nodes={}
    for n in graph["nodes"]:
        u=n["uri"]
        if not re.fullmatch(r"https?://aims\.fao\.org/aos/agrovoc/c_[A-Za-z0-9]+",u) or u in nodes:raise ValueError("graph node identity")
        nodes[u]=n
    mapped={}
    for l in graph["links"]:
        fid=l["fragmentId"]
        if fid not in fr or fid in mapped or fr[fid]["textSha256"]!=l["textSha256"] or not l["concepts"] or any(u not in nodes for u in l["concepts"]):raise ValueError("graph link integrity")
        mapped[fid]=set(l["concepts"])
    if graph["mappedFragments"]!=len(mapped) or graph["processedFragments"]!=len(fr):raise ValueError("graph counts or archive alignment")
    return nodes,mapped
class EvidenceIndex:
    def __init__(self,snapshot,graph):
        if snapshot.get("scienceValidated") is not False or snapshot.get("adviceAuthorized") is not False:raise ValueError("archive authorization")
        self.snapshot=snapshot;self.nodes,self.links=graph_links(snapshot,graph)
        self.docs={};self.lex=defaultdict(dict);self.con=defaultdict(set);self.agro=defaultdict(set);self.labels=defaultdict(set);self.length={}
        for u,n in self.nodes.items():
            for l in n["labels"]:
                if l["lang"] in ("fr","en"):
                    k=tuple(words(l["label"]))
                    if k:self.labels[k].add(u)
        for d,e in snapshot["records"].items():
            for f in e["fragments"]:
                fid=f["id"]
                if fid in self.docs or doi_value(f["source"]["doi"])!=d or f["scientificValidation"] is not False or f["adviceAuthorized"] is not False:raise ValueError("fragment authorization")
                self.docs[fid]=f
                ts=Counter(words(f["source"]["title"]+" "+f["section"]+" "+f["text"]))
                self.length[fid]=sum(ts.values())
                for w,n in ts.items():self.lex[w][fid]=n
                for c in f["conceptVector"]:self.con[c].add(fid)
                for u in self.links.get(fid,()):self.agro[u].add(fid)
        if len(self.docs)!=snapshot["fragments"]:raise ValueError("index count")
        self.avg=sum(self.length.values())/max(1,len(self.docs))
        self.revision=canonical_digest({"archiveOrigin":snapshot["origin"],"fragmentIds":sorted(self.docs),"graph":graph})
    def query(self,q,consumer,limit=6):
        if consumer not in CONSUMERS or not isinstance(q,str) or not 1<=len(q.strip())<=300 or type(limit) is not int or not 1<=limit<=10:raise ValueError("request bounds")
        qw=words(q);qt=set(qw);qv=set(vector(q));qu=set()
        for k,us in self.labels.items():
            if len(us)==1 and any(tuple(qw[i:i+len(k)])==k for i in range(len(qw)-len(k)+1)):qu.update(us)
        scores=defaultdict(lambda:[0.,0.,0.])
        for w in qt:
            p=self.lex.get(w,{})
            if not p:continue
            idf=math.log(1+(len(self.docs)-len(p)+.5)/(len(p)+.5))
            for fid,tf in p.items():scores[fid][0]+=idf*tf*2.2/(tf+1.2*(.25+.75*self.length[fid]/max(1,self.avg)))
        for c in qv:
            for fid in self.con.get(c,()):scores[fid][1]+=2/max(1,len(qv))
        for u in qu:
            for fid in self.agro.get(u,()):scores[fid][2]+=1.5/max(1,len(qu))
        candidates=sorted(scores,key=lambda fid:(-sum(scores[fid]),fid))
        results=[];per_doi=Counter()
        for fid in candidates:
            f=self.docs[fid];s=f["source"];d=doi_value(s["doi"])
            if per_doi[d]>=2:continue
            per_doi[d]+=1
            results.append({"fragmentId":fid,"textSha256":f["textSha256"],"excerpt":f["text"],"section":f["section"],"source":{"doi":d,"url":"https://doi.org/"+d,"title":s["title"],"authors":s["authors"],"license":s["license"],"sourceSha256":s["sourceSha256"],"retrievalSha256":s["retrievalSha256"]},"scores":{"lexical":round(scores[fid][0],6),"concept":round(scores[fid][1],6),"agrovoc":round(scores[fid][2],6)},"conceptUris":sorted(self.links.get(fid,())),"scientificValidation":False,"adviceAuthorized":False})
            if len(results)>=limit:break
        return {"schema":1,"consumer":consumer,"indexRevision":self.revision,"status":"research_only" if results else "insufficient_evidence","evidence":results,"independentReviewRequired":True,"scientificValidation":False,"adviceAuthorized":False,"generationEnabled":False}

# Conservative lexical screening for potentially divergent findings; never infer
# causality, outcome equivalence, or a contradiction from text alone.
DIRECTIONS={
 "positive":re.compile(r"\b(increased|improved|higher|enhanced|augmented|amélioré|augmenté)\b",re.I),
 "negative":re.compile(r"\b(decreased|reduced|lower|declined|diminué|réduit)\b",re.I),
 "null":re.compile(r"\b(no significant difference|not significantly different|no significant effect|aucune différence significative)\b",re.I)
}
def signals(text):
    hits=[k for k,r in DIRECTIONS.items() if r.search(text)]
    return hits[0] if len(hits)==1 else None
def review_candidates(index,query,limit=10):
    packet=index.query(query,"experts",limit)
    rows=packet["evidence"];pairs=[]
    for i,a in enumerate(rows):
        for b in rows[i+1:]:
            if a["source"]["doi"]==b["source"]["doi"]:continue
            sa,sb=signals(a["excerpt"]),signals(b["excerpt"])
            shared=sorted(set(a["conceptUris"])&set(b["conceptUris"]))
            if not sa or not sb or sa==sb or not shared:continue
            pairid=canonical_digest(sorted([a["fragmentId"],b["fragmentId"]]))
            pairs.append({"reviewId":pairid,"fragmentIds":[a["fragmentId"],b["fragmentId"]],"textHashes":[a["textSha256"],b["textSha256"]],"dois":[a["source"]["doi"],b["source"]["doi"]],"lexicalSignals":[sa,sb],"sharedConceptUris":shared,"status":"requires_independent_review","comparisonFieldsRequired":["species","intervention","comparator","outcome","study_design","geography","climate","sample_size","uncertainty","limitations"],"confirmedContradiction":False,"adviceAuthorized":False})
    return {"indexRevision":index.revision,"candidatePairs":pairs[:20],"confirmedContradictions":0,"independentReviewRequired":True}
def make_review_packet(index,fragment_id):
    f=index.docs.get(fragment_id)
    if not f:raise ValueError("unknown fragment")
    s=f["source"]
    return {"reviewId":canonical_digest([index.revision,fragment_id,f["textSha256"]]),"indexRevision":index.revision,"fragmentId":fragment_id,"textSha256":f["textSha256"],"doi":s["doi"],"license":s["license"],"sourceSha256":s["sourceSha256"],"status":"pending_independent_review","reviewerId":None,"reviewReference":None,"criteria":{k:None for k in ("identity","rights","relevance","methodology","applicability","limitations","contradictory_evidence")},"scientificValidation":False,"adviceAuthorized":False}
def main():
    a=argparse.ArgumentParser()
    for k in ("archive","graph","out"):a.add_argument("--"+k,type=Path,required=True)
    x=a.parse_args();x.out.mkdir(parents=True,exist_ok=True)
    s=load_archive(x.archive);g=json.loads(x.graph.read_text());start=time.perf_counter();idx=EvidenceIndex(s,g)
    build_ms=round((time.perf_counter()-start)*1000,2)
    queries=[("manioc sécheresse","cassava drought"),("maïs rendement","maize yield"),("volaille alimentation animale","poultry feed"),("pisciculture","aquaculture"),("sol irrigation","soil irrigation"),("stockage aflatoxine","storage aflatoxin")]
    results=[];reviews={};pairs={}
    for fr,en in queries:
        a,b=idx.query(fr,"library"),idx.query(en,"library")
        if not a["evidence"] or not b["evidence"]:raise ValueError("bilingual retrieval smoke failed")
        for row in a["evidence"]+b["evidence"]:
            if row["adviceAuthorized"] is not False or row["scientificValidation"] is not False:raise ValueError("candidate promoted")
            reviews[row["fragmentId"]]=make_review_packet(idx,row["fragmentId"])
        for q in (fr,en):
            for pair in review_candidates(idx,q)["candidatePairs"]:pairs[pair["reviewId"]]=pair
        results.append({"fr":fr,"en":en,"frHits":len(a["evidence"]),"enHits":len(b["evidence"]),"commonDois":len({r["source"]["doi"] for r in a["evidence"]}&{r["source"]["doi"] for r in b["evidence"]})})
    consumers=[]
    for consumer in sorted(CONSUMERS):
        r=idx.query("cassava drought",consumer)
        if not r["evidence"] or r["adviceAuthorized"] is not False:raise ValueError("consumer contract")
        consumers.append(consumer)
    empty=idx.query("zzzxxyyqqvv","library")
    if empty["status"]!="insufficient_evidence" or empty["evidence"]:raise ValueError("abstention")
    atomic(x.out/"review-queue.json",{"indexRevision":idx.revision,"reviews":list(reviews.values()),"candidatePairs":list(pairs.values()),"confirmedContradictions":0})
    summary={"articles":s["articles"],"fragments":s["fragments"],"graphLinks":len(idx.links),"indexRevision":idx.revision,"buildMs":build_ms,"bilingualSmoke":results,"consumerContracts":consumers,"reviewQueue":len(reviews),"potentiallyDivergentPairs":len(pairs),"confirmedContradictions":0,"independentReviewCompleted":0,"scientificAccuracyEstablished":False,"generationEnabled":False,"adviceAuthorized":False}
    atomic(x.out/"summary.json",summary);print(json.dumps(summary),flush=True)
if __name__=="__main__":main()
