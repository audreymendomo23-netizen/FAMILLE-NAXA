"""OpenAlex direct TEI collection, bounded free credit and explicit document rights.
Derived concept links never mutate the immutable research archive."""
import argparse, gzip, hashlib, io, json, os, re, time, urllib.parse, urllib.request, urllib.error, xml.etree.ElementTree as ET
from decimal import Decimal, InvalidOperation
from pathlib import Path
from scientific_apis import request, rows, Blocked, NoRedirect, agrovoc
from corpus_sources import doi_value,topic
from corpus_industrial import DOMAINS
from corpus_incremental import load_archive,add
from corpus_bulk import CONCEPTS,norm,vector
from corpus_catalog import atomic
from corpus_ingest import LICENSE

MAX_DOWNLOADS=40
SEARCH_CAP=12
MAX_XML=4_000_000
def key():
    k=os.environ.get("AGRICOLTE_OPENALEX_API_KEY","").strip()
    if not k:raise Blocked("OpenAlex key missing")
    return k
def budget(kind,opener=None):
    try:
        b=request("api.openalex.org","/rate-limit",{"api_key":key()},opener=opener)["rate_limit"]
        daily,used,left,prepaid=[Decimal(str(b[x])) for x in ("daily_budget_usd","daily_used_usd","daily_remaining_usd","prepaid_balance_usd")]
        costs=b["endpoint_costs_usd"]
        aliases=("content","content_download","download","fulltext") if kind=="content" else ("search",)
        found=[Decimal(str(costs[x])) for x in aliases if x in costs]
        if not found or len(set(found))!=1:raise ValueError("price unavailable")
        cost=found[0];cap=Decimal("0.01") if kind=="content" else Decimal("0.001")
        if any(not x.is_finite() or x<0 for x in (daily,used,left,prepaid,cost)) or daily!=1 or prepaid!=0 or not 0<cost<=cap:raise ValueError("free-only policy")
        if left<cost+Decimal("0.05") or used+cost>Decimal("0.95"):raise ValueError("free budget exhausted")
        return str(cost)
    except (KeyError,ValueError,TypeError,InvalidOperation):raise Blocked("free budget or price contract unavailable") from None
def discover(query,page,opener=None):
    if not 1<=page<=2:raise ValueError("page bound")
    budget("search",opener)
    d=request("api.openalex.org","/works",{"api_key":key(),"search":query,"filter":"is_oa:true,is_retracted:false,has_content.grobid_xml:true,best_oa_location.license:cc-by","per_page":50,"page":page,"select":"id,doi,title,content_urls,best_oa_location,authorships,is_retracted"},opener=opener)
    out=[]
    for r in rows(d,"results",50):
        doi=doi_value(r.get("doi"));wid=(r.get("id") or "").removeprefix("https://openalex.org/");title=r.get("title")
        url="https://content.openalex.org/works/"+wid+".grobid-xml"
        if not doi or not re.fullmatch(r"W[0-9]+",wid) or not topic(title) or r.get("is_retracted") is not False or (r.get("best_oa_location") or {}).get("license")!="cc-by" or (r.get("content_urls") or {}).get("grobid_xml")!=url:continue
        authors=[a["author"]["display_name"] for a in r.get("authorships",[]) if isinstance((a.get("author") or {}).get("display_name"),str)]
        if authors:out.append({"doi":doi,"work":wid,"title":title,"authors":authors,"url":url,"licenseHint":"cc-by"})
    return out
def local(el):return el.tag.split("}")[-1].lower()
def descendants(el,name):return [x for x in el.iter() if local(x)==name]
def txt(el):return " ".join("".join(el.itertext()).split())
def parse_tei(raw,row):
    if len(raw)>MAX_XML or b"<!ENTITY" in raw.upper() or b"<!DOCTYPE" in raw.upper():raise ValueError("unsafe XML")
    root=ET.fromstring(raw);teis=descendants(root,"tei")
    if len(teis)!=1:raise ValueError("TEI wrapper")
    tei=teis[0];headers=descendants(tei,"teiheader")
    if len(headers)!=1:raise ValueError("header")
    h=headers[0]
    # Header identity only, never a reference-list DOI.
    ids={doi_value(txt(x)) for x in descendants(h,"idno") if (x.get("type") or "").lower()=="doi"}
    if ids!={row["doi"]}:raise ValueError("document DOI absent or conflicting")
    titles=[txt(x) for t in descendants(h,"titlestmt") for x in descendants(t,"title") if txt(x)]
    if not titles:raise ValueError("document title missing")
    terms=lambda t:set(re.findall(r"[a-z0-9]+",norm(t)))
    a,b=terms(titles[0]),terms(row["title"])
    if not a or len(a&b)/len(a|b)<0.8 or not topic(titles[0]):raise ValueError("title mismatch")
    # Only an explicit document license in the availability/license header.
    licences=[]
    for avail in descendants(h,"availability"):
        for lic in descendants(avail,"licence")+descendants(avail,"license"):
            target=(lic.get("target") or lic.get("ref") or "").strip()
            if not target:
                targets=[(x.get("target") or "").strip() for x in descendants(lic,"ref")]
                target=next((x for x in targets if x),"")
            if not LICENSE.fullmatch(target):raise ValueError("document rights unresolved")
            licences.append(target)
    if not licences or len({x.replace("http://","https://").rstrip("/") for x in licences})!=1:raise ValueError("document rights absent/conflicting")
    source={"pmcid":None,"doi":row["doi"],"url":"https://doi.org/"+row["doi"],"title":row["title"],"authors":row["authors"],"license":licences[0],"sourceSha256":hashlib.sha256(raw).hexdigest(),"retrievalSha256":hashlib.sha256(raw).hexdigest(),"retrievalUrl":row["url"],"provider":"OpenAlex TEI","workId":row["work"]}
    texts=[x for x in tei if local(x)=="text"]
    if len(texts)!=1:raise ValueError("text")
    body=next((x for x in texts[0] if local(x)=="body"),texts[0])
    chunks=[]
    def visit(node,section):
        for child in node:
            tag=local(child)
            if tag=="head":section=txt(child)[:200]
            elif tag=="div":visit(child,section)
            elif tag=="p":
                if any(local(x) in ("figure","table","quote","listbibl","formula") for x in child.iter()):continue
                t=txt(child)
                if not 40<=len(t)<=8000:continue
                for start in range(0,len(t),1200):
                    part=t[start:start+1200]
                    if len(part)>=40:chunks.append({"id":row["work"]+"-"+str(len(chunks)+1),"section":section,"text":part,"source":source,"scientificValidation":False})
    visit(body,"Body")
    if not 1<=len(chunks)<=1000:raise ValueError("empty or excessive fragments")
    return chunks
def fetch(row,opener=None):
    budget("content",opener)
    url="https://content.openalex.org/works/"+row["work"]+".grobid-xml"
    if not re.fullmatch(r"W[0-9]+",row["work"]) or row["url"]!=url:raise ValueError("content endpoint")
    req=urllib.request.Request(url+"?"+urllib.parse.urlencode({"api_key":key()}),headers={"Accept":"application/xml","Accept-Encoding":"gzip","User-Agent":"AGRICOLTE-Research/1.0"})
    try:
        with (opener or urllib.request.build_opener(NoRedirect()).open)(req,timeout=25) as r:raw=r.read(MAX_XML+1)
    except urllib.error.HTTPError as e:raise Blocked("content HTTP "+str(e.code)) from None
    except OSError:raise Blocked("content network failure") from None
    if len(raw)>MAX_XML:raise ValueError("compressed bound")
    wire=hashlib.sha256(raw).hexdigest()
    if raw.startswith(b"\x1f\x8b"):
        with gzip.GzipFile(fileobj=io.BytesIO(raw)) as g:raw=g.read(MAX_XML+1)
    chunks=parse_tei(raw,row)
    for c in chunks:c["source"]["retrievalSha256"]=wire
    return chunks

URI=re.compile(r"https?://aims\.fao\.org/aos/agrovoc/c_[A-Za-z0-9]+")
SKOS="http://www.w3.org/2004/02/skos/core#"
def concept_data(uri,opener=None):
    if not URI.fullmatch(uri):raise ValueError("concept URI")
    data=request("agrovoc.fao.org","/browse/rest/v1/data/",{"uri":uri,"format":"application/ld+json"},opener=opener)
    graph=data.get("graph",data.get("@graph",[]))
    if not isinstance(graph,list):raise ValueError("graph shape")
    node=next((x for x in graph if x.get("uri",x.get("@id"))==uri),None)
    if not node:raise ValueError("concept missing")
    labels=[];edges=[]
    for name in ("prefLabel","altLabel"):
        vals=node.get(name,node.get("skos:"+name,node.get(SKOS+name,[])))
        if isinstance(vals,dict):vals=[vals]
        if not isinstance(vals,list):continue
        for v in vals:
            if not isinstance(v,dict):continue
            lang=v.get("lang",v.get("@language"));label=v.get("value",v.get("@value"))
            if lang in ("fr","en") and isinstance(label,str) and 0<len(label)<=200:labels.append({"lang":lang,"label":label,"type":name})
    for name in ("broader","narrower","related"):
        vals=node.get(name,node.get("skos:"+name,node.get(SKOS+name,[])))
        if isinstance(vals,dict):vals=[vals]
        if not isinstance(vals,list):continue
        for v in vals[:100]:
            target=v.get("uri",v.get("@id","")) if isinstance(v,dict) else v
            if isinstance(target,str) and URI.fullmatch(target):edges.append({"type":name,"target":target})
    return {"uri":uri,"labels":labels,"edges":edges}
def enrich(snapshot,opener=None,sleep=time.sleep):
    nodes={};errors=[];mapping={}
    for concept,terms in CONCEPTS.items():
        # Query the established English concept; only exact labels count.
        q=terms[0]
        try:
            hits=agrovoc(q,"en",opener)
            exact=[h for h in hits if norm(h["label"])==norm(q)]
            if len(exact)!=1:raise ValueError("ambiguous or absent label")
            uri=exact[0]["uri"];node=concept_data(uri,opener)
            if not any(l["lang"]=="en" and norm(l["label"])==norm(q) for l in node["labels"]):raise ValueError("label not confirmed")
            nodes[uri]=node;mapping[concept]=uri
        except (Blocked,ValueError,KeyError,TypeError) as e:errors.append({"concept":concept,"reason":str(e)[:150]})
        sleep(0.5)
    links=[];processed=0
    for d,e in snapshot["records"].items():
        for f in e["fragments"]:
            processed+=1;matches=sorted({mapping[c] for c in vector(f["source"]["title"]+" "+f["section"]+" "+f["text"]) if c in mapping})
            if matches:links.append({"fragmentId":f["id"],"textSha256":f["textSha256"],"concepts":matches})
    return {"schema":1,"attribution":"FAO AGROVOC; FR/EN labels and relationships, AGRICOLTE concept mapping added","license":"https://creativecommons.org/licenses/by/4.0/","source":"https://www.fao.org/agrovoc/maintenance","archiveOrigin":snapshot["origin"],"processedFragments":processed,"mappedFragments":len(links),"nodes":list(nodes.values()),"links":links,"unresolved":errors,"scienceValidated":False,"adviceAuthorized":False}
def main():
    a=argparse.ArgumentParser()
    for k in ("archive","prior","out"):a.add_argument("--"+k,type=Path,required=True)
    a.add_argument("--run",required=True);a.add_argument("--sha",required=True);x=a.parse_args()
    x.out.mkdir(parents=True,exist_ok=True);s=load_archive(x.archive);base=s["articles"];before=s["fragments"]
    s["origin"]={"run":x.run,"sha":x.sha,"priorArchiveArticles":base}
    history=[];attempts=0;prior_added=0;metadata=[];seen=set(s["records"])
    if x.prior.is_file():
        prior=json.loads(x.prior.read_text())
        fresh=[c for c in prior["chunks"] if doi_value(c["source"]["doi"]) not in seen]
        prior_added=add(s,fresh);seen.update(s["records"])
    def checkpoint():
        atomic(x.out/"snapshot.json",s)
        atomic(x.out/"diagnostics.json",history)
    checkpoint()
    stopped=False
    for domain,terms in DOMAINS.items():
        for page in (1,2):
            try:metadata.extend(discover(terms[1][0],page))
            except (Blocked,ValueError,KeyError,TypeError) as e:
                history.append({"domain":domain,"reason":str(e)[:150]});stopped=True;break
            time.sleep(1)
        if stopped:break
    unique={r["doi"]:r for r in metadata if r["doi"] not in seen}
    atomic(x.out/"metadata.json",list(unique.values()))
    # Round-robin across domains to avoid consuming the whole batch on the first crop.
    groups={d:[] for d in DOMAINS}
    for r in unique.values():
        group=next(iter(topic(r["title"])),None)
        if group:groups[group].append(r)
    while attempts<MAX_DOWNLOADS and any(groups.values()) and not stopped:
        for d in groups:
            if not groups[d] or attempts>=MAX_DOWNLOADS:continue
            r=groups[d].pop(0);attempts+=1
            try:
                chunks=fetch(r);n=add(s,chunks);seen.add(r["doi"]);history.append({"doi":r["doi"],"result":"accepted","fragments":len(chunks)})
            except Blocked as e:
                history.append({"doi":r["doi"],"result":"blocked","reason":str(e)[:150]});stopped=True;break
            except (ValueError,ET.ParseError,OSError,KeyError,TypeError) as e:history.append({"doi":r["doi"],"result":"rejected","reason":str(e)[:150]})
            checkpoint();time.sleep(1)
    graph=enrich(s);atomic(x.out/"agrovoc-graph.json",graph);checkpoint()
    summary={"baselineArticles":base,"baselineFragments":before,"priorCandidateAdded":prior_added,"metadataDistinctNew":len(unique),"attemptedTEI":attempts,"acceptedTEI":s["articles"]-base-prior_added,"articles":s["articles"],"fragments":s["fragments"],"agrovocNodes":len(graph["nodes"]),"agrovocMappedFragments":graph["mappedFragments"],"agrovocProcessedFragments":graph["processedFragments"],"agrovocUnresolved":len(graph["unresolved"]),"scienceValidated":False,"adviceAuthorized":False}
    atomic(x.out/"summary.json",summary);print(json.dumps(summary))
if __name__=="__main__":main()
