"""Incremental research archive expansion, explicit institution evidence, no automatic advice."""
import argparse,hashlib,json,re,time,urllib.parse,urllib.request
from pathlib import Path
from collections import Counter
from corpus_bulk import recover,fragment,search,AXES,vector
from corpus_sources import CROSSREF,CGSPACE,INSTITUTIONS,affiliation_ok,doi_value,topic
from corpus_industrial import DOMAINS,discover_domain
from corpus_discovery import read_json
from corpus_catalog import atomic,HEX
from corpus_ingest import LICENSE

def cgspace(opener=urllib.request.urlopen,sleep=time.sleep,query='Cameroon',page=0):
    if not isinstance(query,str) or not 1<=len(query)<=100 or not 0<=page<=3:raise ValueError('CGSpace query bound')
    result=read_json(CGSPACE+urllib.parse.urlencode({"query":query,"size":10,"page":page}),opener,sleep)
    objects=result["_embedded"]["searchResult"]["_embedded"]["objects"]
    if not isinstance(objects,list) or len(objects)>10:raise ValueError("CGSpace shape")
    rows=[]
    for entry in objects:
        item=entry.get("_embedded",{}).get("indexableObject",{})
        metadata=item.get("metadata",{})
        def values(key):return [x["value"] for x in metadata.get(key,[]) if isinstance(x.get("value"),str)]
        title=next(iter(values("dc.title")),"")
        if not title or not topic(title):continue
        doi=next((d for v in values("cg.identifier.doi")+values("dc.identifier.doi")+values("dc.identifier.uri") if (d:=doi_value(v))),None)
        handle=item.get("handle")
        if not doi and not isinstance(handle,str):continue
        rows.append({"doi":doi,"title":title,"handle":handle if isinstance(handle,str) else None,"institution":"CGSpace test snapshot","discoveryProvider":"CGSpace","topicCandidates":topic(title),"licenseHints":values("dc.rights")+values("dc.rights.uri"),"status":"metadata_only","scientificValidation":False})
    return rows,len(objects)

def discover_plos(domain,opener=urllib.request.urlopen,sleep=time.sleep,start=0):
    if not 0<=start<=100:raise ValueError('PLOS page bound')
    terms=DOMAINS[domain][1]
    q="("+" OR ".join('title:"'+t+'"' for t in terms)+") AND doc_type:full"
    u="https://api.plos.org/search?"+urllib.parse.urlencode({"q":q,"fl":"id,title","rows":25,"start":start,"wt":"json"})
    data=read_json(u,opener,sleep)["response"]["docs"]
    if not isinstance(data,list) or len(data)>25:raise ValueError("PLOS result bound")
    return [{"doi":d,"title":x["title"]} for x in data if (d:=doi_value(x.get("id"))) and isinstance(x.get("title"),str) and domain in topic(x["title"])]


def load_archive(root):
    m=json.loads((root/"manifest.json").read_text())
    if m["schema"]!=2 or m["scienceValidated"] is not False or m["adviceAuthorized"] is not False:raise ValueError("archive scope")
    records={};ids=set()
    for r in m["records"]:
        d=doi_value(r["doi"]);name=hashlib.sha256(d.encode()).hexdigest()+".json"
        if d!=r["doi"] or name!=r["file"] or d in records:raise ValueError("manifest identity")
        raw=(root/name).read_bytes()
        if hashlib.sha256(raw).hexdigest()!=r["sha256"]:raise ValueError("archive file hash")
        e=json.loads(raw);s=e["source"]
        if doi_value(s["doi"])!=d or not LICENSE.fullmatch(s["license"]) or len(e["fragments"])!=r["fragments"]:raise ValueError("archive provenance")
        for f in e["fragments"]:
            if f!=fragment(f) or f["id"] in ids or f["source"]["sourceSha256"]!=s["sourceSha256"] or f["source"]["retrievalSha256"]!=s["retrievalSha256"] or doi_value(f["source"]["doi"])!=d:raise ValueError("archive fragment")
            ids.add(f["id"])
        records[d]=e
    if len(records)!=m["articles"] or len(ids)!=m["fragments"] or sum(bool(e["fragments"]) for e in records.values())!=m["indexedArticles"]:raise ValueError("archive counts")
    return {"schema":2,"origin":m["origin"],"articles":m["articles"],"indexedArticles":m["indexedArticles"],"fragments":m["fragments"],"records":records,"scienceValidated":False,"adviceAuthorized":False}

def expand_affiliation(name,opener=urllib.request.urlopen,sleep=time.sleep):
    rows={};raw=0;issues=[]
    # More than one ranked page; explicit affiliation evidence remains mandatory.
    for alias in INSTITUTIONS[name]:
        cursor="*";used=set()
        for page in range(3):
            if cursor in used:break
            used.add(cursor)
            try:
                q={"query.affiliation":alias,"filter":"type:journal-article,has-license:true","rows":30,"cursor":cursor,"select":"DOI,title,author,license"}
                msg=read_json(CROSSREF+urllib.parse.urlencode(q),opener,sleep)["message"];items=msg["items"]
                if not isinstance(items,list) or len(items)>30:raise ValueError("Crossref page")
                raw+=len(items)
                for item in items:
                    d=doi_value(item.get("DOI"));title=next((t for t in item.get("title",[]) if isinstance(t,str) and t),"")
                    aff=[a["name"] for person in item.get("author",[]) for a in person.get("affiliation",[]) if isinstance(a.get("name"),str)]
                    evidence=[a for a in aff if affiliation_ok(name,[a])]
                    if not d or not topic(title) or not evidence:continue
                    rows.setdefault(d,{"doi":d,"title":title,"institution":name,"affiliationEvidence":evidence[:5],"status":"metadata_only"})
                cursor=msg.get("next-cursor")
                if len(items)<30 or not isinstance(cursor,str) or not cursor:break
                sleep(1)
            except Exception as e:issues.append({"alias":alias,"page":page,"reason":str(e)[:300]});break
        sleep(1)
    return list(rows.values()),{"raw":raw,"eligible":len(rows),"issues":issues}

def add(snapshot,chunks):
    grouped={}
    for c in chunks:
        f=fragment(c);d=doi_value(f["source"]["doi"])
        if d in snapshot["records"]:raise ValueError("would replace archived DOI")
        e=grouped.setdefault(d,{"source":f["source"],"fragments":{}})
        if e["source"]!=f["source"]:raise ValueError("inconsistent new source")
        e["fragments"][f["id"]]=f
    for d,e in grouped.items():
        snapshot["records"][d]={"source":e["source"],"fragments":[e["fragments"][k] for k in sorted(e["fragments"])]}
    snapshot["articles"]=len(snapshot["records"])
    snapshot["indexedArticles"]=sum(bool(e["fragments"]) for e in snapshot["records"].values())
    snapshot["fragments"]=sum(len(e["fragments"]) for e in snapshot["records"].values())
    return len(grouped)

def evaluate(snapshot):
    # Real-corpus retrieval smoke, no gold-labelled scientific accuracy assertion.
    pairs=[("manioc sécheresse","cassava drought"),("volaille alimentation animale","poultry feed"),("pisciculture","aquaculture"),("sol irrigation","soil irrigation"),("maïs rendement","maize yield"),("stockage aflatoxine","storage aflatoxin")]
    results=[]
    for fr,en in pairs:
        a=search(snapshot,fr,5);b=search(snapshot,en,5)
        concepts=set(vector(fr))&set(vector(en))
        if not concepts or not a or not b:raise ValueError("missing bilingual results")
        if not all(x["fragment"]["scientificValidation"] is False and x["fragment"]["adviceAuthorized"] is False for x in a+b):raise ValueError("unapproved advice")
        hits=lambda rows:{x["fragment"]["source"]["doi"] for x in rows}
        results.append({"fr":fr,"en":en,"frHits":len(a),"enHits":len(b),"overlapDois":len(hits(a)&hits(b)),"sharedConcepts":sorted(concepts)})
    return {"cases":results,"scientificAccuracyEstablished":False}

def main():
    a=argparse.ArgumentParser()
    for k in ("archive","prior","out"):a.add_argument("--"+k,type=Path,required=True)
    a.add_argument("--run",required=True);a.add_argument("--sha",required=True);args=a.parse_args()
    args.out.mkdir(parents=True,exist_ok=True);s=load_archive(args.archive)
    if s["articles"]<92 or s["fragments"]<4932:raise ValueError("archive baseline")
    initial=(s["articles"],s["fragments"]);seen=set(s["records"]);status={};prior={}
    for name in AXES:
        p=args.prior/(name+"-recovery.json")
        if p.is_file():
            r=json.loads(p.read_text());prior[name]=dict(Counter(x["reason"] for x in r.get("diagnostics",[])))
    atomic(args.out/"prior-diagnostics.json",prior)
    s["origin"]={"run":args.run,"sha":args.sha,"priorArchiveArticles":initial[0]}
    def checkpoint():
        atomic(args.out/"snapshot.json",s)
        info={"baselineArticles":initial[0],"baselineFragments":initial[1],"articles":s["articles"],"fragments":s["fragments"],"indexedArticles":s["indexedArticles"],"axes":status,"scienceValidated":False,"adviceAuthorized":False}
        atomic(args.out/"summary.json",info);print(json.dumps(info),flush=True)
    checkpoint()
    for name,target in AXES.items():
        try:
            if name=="CGSpace":
                rows=[];raw=0;issues=[]
                for q in ("Cameroon","cassava Cameroon","aquaculture Cameroon","livestock Africa"):
                    for page in range(2):
                        try:r,n=cgspace(query=q,page=page);rows.extend(r);raw+=n
                        except Exception as e:issues.append(str(e)[:300]);break
                        time.sleep(1)
                evidence={"raw":raw,"eligible":len(rows),"issues":issues}
            else:rows,evidence=expand_affiliation(name)
            atomic(args.out/(name+"-metadata.json"),{"records":rows,"evidence":evidence})
            # Process all bounded metadata windows; never truncate silently at 90 DOIs.
            remaining=target;diagnostics=[];count=0
            for i in range(0,min(len(rows),270),90):
                if not remaining:break
                r=recover(rows[i:i+90],seen,remaining,attempt_cap=8)
                n=add(s,r["chunks"]);count+=n;remaining-=n;diagnostics.extend(r["diagnostics"])
            status[name]={"target":target,"accepted":count,"complete":count>=target,"discovery":evidence}
            atomic(args.out/(name+"-diagnostics.json"),{"records":diagnostics,"priorReasons":prior.get(name,{})})
        except Exception as e:status[name]={"target":target,"complete":False,"error":str(e)[:300]}
        checkpoint()
    for domain in DOMAINS:
        accepted=0;diagnostics=[]
        try:
            for start in (0,25,50):
                if accepted>=4:break
                r=recover(discover_plos(domain,start=start),seen,4-accepted,attempt_cap=6)
                accepted+=add(s,r["chunks"]);diagnostics.extend(r["diagnostics"])
            atomic(args.out/(domain+"-publisher.json"),{"accepted":accepted,"diagnostics":diagnostics})
        except Exception as e:diagnostics.append({"reason":"provider_failure","detail":str(e)[:300]})
        n=0
        try:
            excluded=[(e["source"].get("pmcid") or "PMC0",d) for d,e in s["records"].items()]
            r=discover_domain(domain,excluded,target=4,max_attempts=8)
            n=add(s,r["chunks"]);seen.update(s["records"])
            r.pop("chunks");atomic(args.out/(domain+"-thematic.json"),r)
        except Exception as e:atomic(args.out/(domain+"-thematic.json"),{"error":str(e)[:300]})
        status[domain]={"publisherAccepted":accepted,"publisherTarget":4,"thematicAccepted":n,"thematicTarget":4,"complete":accepted>=4 and n>=4};checkpoint()
    atomic(args.out/"retrieval-smoke.json",evaluate(s))
if __name__=="__main__":main()
