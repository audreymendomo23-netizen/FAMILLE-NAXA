"""Research-only corpus snapshot, targeted publisher recovery and bilingual concept retrieval.
No claim of trained embeddings, scientific review, or authority to prescribe."""
import argparse, hashlib, json, re, time, math, unicodedata, urllib.parse, urllib.request
from collections import Counter
from pathlib import Path
from corpus_catalog import merge, atomic, HEX
from corpus_ingest import article_xml, extract, fetch_article, LICENSE
from corpus_industrial import DOMAINS, enrich, discover_domain
from corpus_sources import INSTITUTIONS, topic, pmc_map, crossref, cgspace, doi_value
from corpus_discovery import read_json

AXES={"IRAD":2,"FAO":1,"WorldFish":1,"CGSpace":2}
JOURNALS={"pone":"plosone","pgen":"plosgenetics","pntd":"plosntds","pbio":"plosbiology","pmed":"plosmedicine","pcbi":"ploscompbiol","pwat":"water","pclm":"climate","psus":"sustainabilitytransformation","pdig":"digitalhealth","pgph":"globalpublichealth"}
def plos_url(doi):
    m=re.fullmatch(r"10\.1371/journal\.([a-z]+)\.[0-9]+",doi.casefold())
    if not m or m[1] not in JOURNALS:raise ValueError("publisher not supported")
    return "https://journals.plos.org/"+JOURNALS[m[1]]+"/article/file?"+urllib.parse.urlencode({"id":doi,"type":"manuscript"})
class FixedRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        u=urllib.parse.urlsplit(newurl)
        if u.scheme!="https" or u.hostname!="journals.plos.org" or u.username or u.password or u.port not in (None,443):raise ValueError("unexpected publisher redirect")
        return super().redirect_request(req,fp,code,msg,headers,newurl)
def fetch_plos(doi,opener=None):
    url=plos_url(doi);opener=opener or urllib.request.build_opener(FixedRedirect()).open
    req=urllib.request.Request(url,headers={"User-Agent":"AGRICOLTE-research-corpus/1","Accept":"application/xml,text/xml"})
    with opener(req,timeout=25) as r:raw=r.read(4_000_001)
    rows=extract(article_xml(raw),None,doi)
    for c in rows:
        s=c["source"];s["retrievalUrl"]=url;s["retrievalSha256"]=hashlib.sha256(raw).hexdigest()
    return rows
def discover_plos(domain,opener=urllib.request.urlopen,sleep=time.sleep):
    terms=DOMAINS[domain][1]
    q="("+" OR ".join('title:"'+t+'"' for t in terms)+") AND doc_type:full"
    u="https://api.plos.org/search?"+urllib.parse.urlencode({"q":q,"fl":"id,title","rows":25,"wt":"json"})
    data=read_json(u,opener,sleep)["response"]["docs"]
    if not isinstance(data,list) or len(data)>25:raise ValueError("PLOS result bound")
    return [{"doi":d,"title":x["title"]} for x in data if (d:=doi_value(x.get("id"))) and isinstance(x.get("title"),str) and domain in topic(x["title"])]

def recover(rows,seen,target,opener=urllib.request.urlopen,sleep=time.sleep,pmc_fetch=fetch_article,plos_fetch=fetch_plos,attempt_cap=12):
    if not 1<=target<=4 or not target<=attempt_cap<=16:raise ValueError("recovery bound")
    unique={};diagnostics=[]
    for row in rows:
        d=doi_value(row.get("doi"))
        if not d:diagnostics.append({"reason":"no_valid_doi"});continue
        if d in seen:diagnostics.append({"doi":d,"reason":"already_catalogued"});continue
        if d in unique:continue
        unique[d]=row
    candidates=list(unique)[:90]
    mapping={}
    for i in range(0,len(candidates),30):mapping.update(pmc_map(candidates[i:i+30],opener,sleep))
    chunks=[];accepted=[];attempts=0
    for d in candidates:
        if len(accepted)>=target or attempts>=attempt_cap:
            diagnostics.append({"doi":d,"reason":"deferred_bound"});continue
        routes=[]
        if d in mapping:routes.append(("PMC",lambda:pmc_fetch(mapping[d],d)))
        else:diagnostics.append({"doi":d,"reason":"no_pmc_mapping"})
        try:plos_url(d);routes.append(("PLOS",lambda:plos_fetch(d)))
        except ValueError:pass
        if not routes:
            diagnostics.append({"doi":d,"reason":"no_supported_fulltext_route"});continue
        attempts+=1
        for name,fetch in routes:
            try:
                result=fetch()
                if not result or any(c.get("scientificValidation") is not False or doi_value(c["source"].get("doi"))!=d or not topic(c["source"].get("title","")) or not LICENSE.fullmatch(c["source"].get("license","")) or (name=="PMC" and c["source"].get("pmcid")!=mapping[d]) or (name=="PLOS" and c["source"].get("pmcid") is not None) for c in result):raise ValueError("identity, relevance or rights")
                chunks.extend(result);accepted.append(d);seen.add(d)
                diagnostics.append({"doi":d,"reason":"accepted","route":name});break
            except Exception as e:diagnostics.append({"doi":d,"route":name,"reason":"fulltext_rejected","detail":str(e)[:300]})
            finally:sleep(1)
    return {"articles":len(accepted),"acceptedDois":accepted,"attempts":attempts,"diagnostics":diagnostics,"chunks":chunks,"scienceValidated":False}

# Explicit bilingual vocabulary. This is a deterministic concept-vector baseline,
# not a learned multilingual embedding or proof of scientific applicability.
CONCEPTS={
 "cassava":["cassava","manioc","manihot esculenta"],"maize":["maize","corn","mais","zea mays"],
 "plantain":["plantain","banana","banane"],"rice":["rice","riz","oryza"],"cocoa":["cocoa","cacao"],
 "soil":["soil","sol","fertility","fertilite"],"irrigation":["irrigation","arrosage","water use"],
 "drought":["drought","secheresse","water stress","stress hydrique"],"disease":["disease","maladie","pathogen","pathogene"],
 "pest":["pest","ravageur","chenille","armyworm"],"poultry":["poultry","volaille","broiler","poulet"],
 "cattle":["cattle","bovin","dairy","lait"],"aquaculture":["aquaculture","pisciculture","tilapia","catfish","silure"],
 "fisheries":["fisheries","peche","fishery"],"storage":["storage","stockage","postharvest","postrecolte"],
 "fertilizer":["fertilizer","fertiliser","engrais"],"cameroon":["cameroon","cameroun"],
 "tropical":["tropical","tropics","tropicaux"],"yield":["yield","rendement","productivity","productivite"],
 "feed":["feed","alimentation animale","ration","nutrition animale"],"aflatoxin":["aflatoxin","aflatoxine","mycotoxin","mycotoxine"]
}
def norm(s):return unicodedata.normalize("NFKD",s.casefold()).encode("ascii","ignore").decode()
def tokens(s):return re.findall(r"[a-z0-9]{2,}",norm(s))
def vector(s):
    normalized=" "+" ".join(tokens(s))+" "
    return {k:1 for k,terms in CONCEPTS.items() if any(" "+" ".join(tokens(t))+" " in normalized for t in terms)}
def fragment(c):
    s=c["source"];d=doi_value(s.get("doi"));t=c["text"]
    if not d or c.get("scientificValidation") is not False or not LICENSE.fullmatch(s.get("license","")) or not s.get("title") or not isinstance(s.get("authors"),list) or not s["authors"] or any(not HEX.fullmatch(s.get(k,"")) for k in ("sourceSha256","retrievalSha256")) or not isinstance(t,str) or not 40<=len(t)<=1200:raise ValueError("fragment provenance")
    if s.get("pmcid") is not None and not re.fullmatch(r"PMC[0-9]+",s["pmcid"]):raise ValueError("pmcid")
    digest=hashlib.sha256(t.encode()).hexdigest();section=c.get("section","")
    context=s["title"]+" "+section+" "+t
    return {"id":d+":"+digest,"text":t,"textSha256":digest,"section":section,"source":s,"conceptVector":vector(context),"scientificValidation":False,"adviceAuthorized":False}
def build_snapshot(prior_catalog,raw_chunks,origin):
    entries={}
    for r in prior_catalog["records"]:
        d=doi_value(r["doi"])
        if not d or not LICENSE.fullmatch(r["license"]) or any(not HEX.fullmatch(r.get(k,"")) for k in ("sourceSha256","retrievalSha256","reportSha256")) or r.get("scientificValidation") is not False:raise ValueError("catalog")
        if d in entries:raise ValueError("duplicate DOI")
        entries[d]={"source":r,"fragments":[]}
    seen=set()
    for c in raw_chunks:
        f=fragment(c);d=doi_value(f["source"]["doi"])
        if d not in entries:entries[d]={"source":f["source"],"fragments":[]}
        e=entries[d]
        if e["source"]["sourceSha256"]!=f["source"]["sourceSha256"] or e["source"]["retrievalSha256"]!=f["source"]["retrievalSha256"]:raise ValueError("source revision conflict")
        if f["id"] not in seen:e["fragments"].append(f);seen.add(f["id"])
    for e in entries.values():e["fragments"].sort(key=lambda f:f["id"])
    return {"schema":2,"origin":origin,"scienceValidated":False,"adviceAuthorized":False,"articles":len(entries),"indexedArticles":sum(bool(e["fragments"]) for e in entries.values()),"fragments":len(seen),"records":dict(sorted(entries.items()))}
def search(snapshot,q,limit=10):
    if not isinstance(q,str) or not 1<=len(q)<=300 or not 1<=limit<=20:raise ValueError("search bound")
    qt=set(tokens(q));qv=set(vector(q));docs=[f for e in snapshot["records"].values() for f in e["fragments"]];freq=Counter()
    terms=[Counter(tokens(f["source"]["title"]+" "+f["section"]+" "+f["text"])) for f in docs]
    for t in terms:freq.update(t.keys())
    avg=sum(sum(t.values()) for t in terms)/max(1,len(terms));rank=[]
    for f,t in zip(docs,terms):
        lexical=sum(math.log(1+(len(docs)-freq[w]+.5)/(freq[w]+.5))*t[w]*2.2/(t[w]+1.2*(.25+.75*sum(t.values())/max(1,avg))) for w in qt if t[w])
        fv=set(f["conceptVector"]);semantic=len(qv&fv)/math.sqrt(len(qv)*len(fv)) if qv and fv else 0
        score=lexical+2*semantic
        if score>0:rank.append({"fragment":f,"score":round(score,6),"lexicalScore":round(lexical,6),"conceptScore":round(semantic,6)})
    return sorted(rank,key=lambda r:(-r["score"],r["fragment"]["id"]))[:limit]
def reconcile(args):
    first=[args.first/"agricolte-research-expansion.json",args.first/"agricolte-research-expansion-2.json"]
    expected=["e7143cd156502999647433445f7010665bb421680175e95e311417df2748e08a","645013310917a076115aad5405cc949c1d4e3dfa6a810be5ef497138c08de3e8"]
    if any(hashlib.sha256(f.read_bytes()).hexdigest()!=h for f,h in zip(first,expected)):raise ValueError("prior digest")
    base=merge(json.loads(args.baseline.read_text()),first,"48733385404","d745ca6426456d4c4f246eab37ed2c5dd379d831")
    industrial=[args.industrial/(d+".json") for d in DOMAINS]
    base=merge(base,industrial,"48734559419","690b90fa9b41b1bb2335b8233bf417c5a846f2f2")
    sources=[args.sources/(n+"-report.json") for n in [*INSTITUTIONS,"CGSpace"]]
    base=merge(base,sources,"48735744459","e23cea374c9370c3c78ecd1957672c74d5d266cc")
    if base["articles"]!=52 or base!=json.loads((args.sources/"catalog.json").read_text()):raise ValueError("52 article reconciliation")
    reports=[json.loads(f.read_text()) for f in first+industrial+sources]
    idx=enrich(reports)
    if idx!=json.loads((args.sources/"enriched-fragments.json").read_text()) or idx["metrics"]["distinctFragments"]!=2176:raise ValueError("2176 fragment reconciliation")
    chunks=[c for r in reports for c in r["chunks"]]
    # Recover historic ten only on exact provenance match; otherwise preserve metadata.
    baseline={doi_value(r["doi"]):r for r in json.loads(args.baseline.read_text())["records"]}
    missing=[]
    for d,s in baseline.items():
        try:
            paths=list(args.historic.glob("agricolte-research-*.json"))
            matches=[c for f in paths for c in json.loads(f.read_text()).get("chunks",[]) if doi_value(c["source"].get("doi"))==d and c["source"]["sourceSha256"]==s["sourceSha256"] and c["source"]["retrievalSha256"]==s["retrievalSha256"]]
            if not matches:missing.append(d)
            else:chunks.extend(matches)
        except (OSError,ValueError,KeyError):missing.append(d)
    return base,chunks,missing
def main():
    a=argparse.ArgumentParser()
    for k in ("baseline","first","industrial","sources","historic","out"):a.add_argument("--"+k,type=Path,required=True)
    a.add_argument("--run",required=True);a.add_argument("--sha",required=True);args=a.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    base,chunks,missing=reconcile(args);seen={doi_value(r["doi"]) for r in base["records"]}
    initial=build_snapshot(base,chunks,{"run":args.run,"sha":args.sha,"priorRun":48735744459})
    if initial["articles"]!=52 or initial["fragments"]<2176:raise ValueError("initial archive bounds")
    atomic(args.out/"snapshot.json",initial)
    rows={n:json.loads((args.sources/(n+"-metadata.json")).read_text())["records"] for n in [*INSTITUTIONS,"CGSpace"]}
    all_dois={doi_value(r.get("doi")) for a in rows.values() for r in a if doi_value(r.get("doi"))}
    if len(all_dois)!=102:raise ValueError("metadata reconciliation")
    status={};recovery=[]
    def checkpoint():
        s=build_snapshot(base,chunks,{"run":args.run,"sha":args.sha,"priorRun":48735744459})
        atomic(args.out/"snapshot.json",s)
        info={"priorArticles":52,"priorFragments":2176,"articles":s["articles"],"indexedArticles":s["indexedArticles"],"fragments":s["fragments"],"metadataDistinctDois":len(all_dois),"historicMissing":missing,"axes":status,"scienceValidated":False,"adviceAuthorized":False}
        atomic(args.out/"summary.json",info);print(json.dumps(info,ensure_ascii=False),flush=True)
    for name,target in AXES.items():
        try:
            extra,_=cgspace() if name=="CGSpace" else crossref(name)
            result=recover(rows[name]+extra,seen,target)
        except Exception as e:result={"articles":0,"diagnostics":[{"reason":"provider_failure","detail":str(e)[:300]}],"chunks":[]}
        chunks.extend(result.pop("chunks"));status[name]={"target":target,"accepted":result["articles"],"complete":result["articles"]>=target}
        atomic(args.out/(name+"-recovery.json"),result);checkpoint()
    # All 102 DOI records are triaged, not counted as acquired. Bounded extra pass.
    combined=[r for a in rows.values() for r in a]
    try:result=recover(combined,seen,4,attempt_cap=12)
    except Exception as e:result={"articles":0,"diagnostics":[{"reason":"provider_failure","detail":str(e)[:300]}],"chunks":[]}
    chunks.extend(result.pop("chunks"));atomic(args.out/"discovered-dois-recovery.json",result)
    atomic(args.out/"discovered-metadata.json",{"records":combined,"scienceValidated":False})
    status["discovered_dois"]={"target":4,"accepted":result["articles"],"complete":result["articles"]>=4};checkpoint()
    # Publisher-native acquisition plus proven NCBI thematic pipeline, separately bounded.
    for domain in DOMAINS:
        try:result=recover(discover_plos(domain),seen,2,attempt_cap=4)
        except Exception as e:result={"articles":0,"diagnostics":[{"reason":"provider_failure","detail":str(e)[:300]}],"chunks":[]}
        chunks.extend(result.pop("chunks"));atomic(args.out/(domain+"-publisher.json"),result)
        try:
            exclusion=[(c["source"]["pmcid"],c["source"]["doi"]) for c in chunks if c["source"].get("pmcid")]
            exclusion.extend((r["pmcid"],r["doi"]) for r in base["records"])
            # Prevent DOI-only entries being repeated by PMC.
            exclusion.extend(("PMC0",d) for d in seen)
            themed=discover_domain(domain,exclusion,target=4,max_attempts=8)
            fresh=[c for c in themed["chunks"] if doi_value(c["source"]["doi"]) not in seen]
            n=len({doi_value(c["source"]["doi"]) for c in fresh});chunks.extend(fresh);seen.update(doi_value(c["source"]["doi"]) for c in fresh)
            themed.pop("chunks");atomic(args.out/(domain+"-thematic.json"),themed)
        except Exception as e:n=0;atomic(args.out/(domain+"-thematic.json"),{"error":str(e)[:300]})
        status[domain]={"publisherTarget":2,"publisherAccepted":result["articles"],"thematicTarget":4,"thematicAccepted":n,"complete":result["articles"]>=2 and n>=4};checkpoint()
if __name__=="__main__":main()
