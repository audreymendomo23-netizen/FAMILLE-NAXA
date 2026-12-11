"""Incremental repair of TEI and AGROVOC, with immutable research archive.
Previous failed candidates are diagnosed, not promoted. No advice authorization."""
import argparse, json, re, time, hashlib, xml.etree.ElementTree as ET
from pathlib import Path
from collections import Counter
from corpus_catalog import atomic
from corpus_incremental import load_archive, add, evaluate
from corpus_bulk import recover, CONCEPTS, norm, vector
from corpus_sources import doi_value, topic
from scientific_apis import Blocked, agrovoc
from scientific_tei import fetch, concept_data, URI
from corpus_industrial import DOMAINS

# Narrow agronomic equivalents; no generic word substitutions or guessed FAO URIs.
ALIASES={
 "plantain":[("en","plantains"),("en","plantain bananas"),("fr","bananes plantains"),("fr","banane plantain")],
 "cocoa":[("en","cacao"),("en","Theobroma cacao"),("fr","cacaoyer"),("fr","cacao")],
 "disease":[("en","plant diseases"),("fr","maladies des plantes"),("en","plant disease")],
 "pest":[("en","plant pests"),("en","crop pests"),("fr","ravageurs des cultures")],
 "fertilizer":[("en","fertilizers"),("en","fertilisers"),("fr","engrais")],
 "tropical":[("en","tropical zones"),("fr","zones tropicales"),("en","tropical climate")],
 "yield":[("en","crop yield"),("en","crop yields"),("fr","rendement des cultures")],
 "feed":[("en","animal feeds"),("en","animal feed"),("fr","aliments pour animaux")],
 "aflatoxin":[("en","aflatoxins"),("fr","aflatoxines")]
}
def normalize(t):return " ".join(re.findall(r"[a-z0-9]+",norm(t)))
def safe_reason(x):
    # Never expose URLs, headers, credentials, or raw provider payload.
    s=str(x)
    if re.search(r"api[_-]?key|https?://|authorization|bearer|token",s,re.I):return "redacted provider diagnostic"
    return s[:200]
def category(r):
    reason=str(r.get("reason","")).lower()
    if "rights" in reason or "licen" in reason:return "rights"
    if "doi" in reason or "title" in reason or "identity" in reason:return "identity"
    if "budget" in reason or "price" in reason:return "budget"
    if "429" in reason:return "rate_limit"
    if "http" in reason or "network" in reason or "redirect" in reason:return "transport"
    if any(k in reason for k in ("xml","wrapper","header","fragment","gzip","text")):return "format"
    return "other"
def diagnose(history):
    out=[]
    for r in history:
        if not isinstance(r,dict):raise ValueError("diagnostic schema")
        out.append({"doi":doi_value(r.get("doi")),"result":r.get("result","discovery"),"category":category(r),"reason":safe_reason(r.get("reason",""))})
    return out
def approved_rows(metadata):
    seen=set();out=[]
    for r in metadata:
        d=doi_value(r.get("doi"));w=r.get("work");t=r.get("title")
        if not d or d in seen or not isinstance(w,str) or not re.fullmatch(r"W[0-9]+",w) or r.get("url")!="https://content.openalex.org/works/"+w+".grobid-xml" or r.get("licenseHint")!="cc-by" or not topic(t) or not isinstance(r.get("authors"),list) or not r["authors"]:continue
        seen.add(d);out.append(r)
    return out
def resolve(concept,opener=None,sleep=time.sleep):
    terms=CONCEPTS[concept]; queries=[("en",terms[0])]+ALIASES.get(concept,[])
    attempts=[]
    for lang,q in queries:
        try:
            # Search results are hints; resolve unique exact preferred/alternative label in full concept.
            hits=agrovoc(q,lang,opener)
            candidates={}
            for h in hits[:10]:
                uri=h.get("uri")
                if not isinstance(uri,str) or not URI.fullmatch(uri):continue
                n=concept_data(uri,opener)
                if any(l["lang"]==lang and normalize(l["label"])==normalize(q) for l in n["labels"]):
                    candidates[uri]=n
                sleep(.3)
            if len(candidates)==1:
                return next(iter(candidates.values())),{"query":q,"lang":lang,"method":"unique_exact_label"}
            attempts.append({"query":q,"lang":lang,"matches":len(candidates)})
        except (Blocked,ValueError,KeyError,TypeError) as e:attempts.append({"query":q,"lang":lang,"reason":safe_reason(e)})
        sleep(.5)
    return None,{"concept":concept,"attempts":attempts}
def graph_upgrade(snapshot,old,opener=None,sleep=time.sleep):
    if old.get("scienceValidated") is not False or old.get("adviceAuthorized") is not False:raise ValueError("graph scope")
    nodes={n["uri"]:n for n in old["nodes"]};mapping={};evidence=[];unresolved=[]
    # Rebuild known mapping only from exact canonical labels, retain all previous verified links.
    for c,terms in CONCEPTS.items():
        matches=[u for u,n in nodes.items() if any(l["lang"]=="en" and normalize(l["label"])==normalize(terms[0]) for l in n["labels"])]
        if len(matches)==1:mapping[c]=matches[0];continue
        n,proof=resolve(c,opener,sleep)
        if n:
            nodes[n["uri"]]=n;mapping[c]=n["uri"];evidence.append({"concept":c,"uri":n["uri"],**proof})
        else:unresolved.append(proof)
    prior={x["fragmentId"]:x for x in old["links"]};links=[];ids=set()
    for e in snapshot["records"].values():
        for f in e["fragments"]:
            fid=f["id"];ids.add(fid);prev=prior.get(fid)
            if prev and prev["textSha256"]!=f["textSha256"]:raise ValueError("old fragment hash changed")
            matches=set(prev["concepts"] if prev else [])
            # For narrow resolved concepts, use the existing concept vector. Do not infer relations from words alone.
            matches.update(mapping[c] for c in vector(f["source"]["title"]+" "+f["section"]+" "+f["text"]) if c in mapping)
            if any(u not in nodes for u in matches):raise ValueError("dangling concept link")
            if matches:links.append({"fragmentId":fid,"textSha256":f["textSha256"],"concepts":sorted(matches)})
    if set(prior)-ids or len(links)<old["mappedFragments"]:raise ValueError("graph regression")
    return {**old,"archiveOrigin":snapshot["origin"],"processedFragments":len(ids),"mappedFragments":len(links),"nodes":list(nodes.values()),"links":links,"unresolved":unresolved,"resolutionEvidence":evidence,"resolvedConcepts":sorted(mapping),"scienceValidated":False,"adviceAuthorized":False}

def main():
    a=argparse.ArgumentParser()
    for k in ("archive","graph","prior","out"):a.add_argument("--"+k,type=Path,required=True)
    a.add_argument("--run",required=True);a.add_argument("--sha",required=True);x=a.parse_args()
    x.out.mkdir(parents=True,exist_ok=True);s=load_archive(x.archive);base=s["articles"];before=s["fragments"];seen=set(s["records"])
    if base<142 or before<7459:raise ValueError("archive regression")
    old=json.loads(x.graph.read_text())
    diag=diagnose(json.loads((x.prior/"diagnostics.json").read_text()))
    metadata=approved_rows(json.loads((x.prior/"metadata.json").read_text()))
    if len(metadata)!=540 or sum(bool(r["doi"]) for r in diag)!=11:raise ValueError("prior artifact mismatch")
    reasons=dict(Counter(r["category"] for r in diag));atomic(x.out/"prior-diagnostics.json",diag)
    print(json.dumps({"priorTEIDiagnostics":reasons,"records":diag},ensure_ascii=False),flush=True)
    s["origin"]={"run":x.run,"sha":x.sha,"priorArchiveArticles":base}
    def checkpoint():atomic(x.out/"snapshot.json",s)
    checkpoint()
    # Every DOI is considered in six windows. Existing strict JATS paths can recover content
    # without spending the OpenAlex budget or depending on the incomplete GROBID header.
    recovered=0;fallback_diag=[];windows=[]
    for i in range(0,len(metadata),90):
        batch=metadata[i:i+90]
        try:
            r=recover(batch,seen,4,attempt_cap=8)
            n=add(s,r["chunks"]);seen.update(s["records"]);recovered+=n
            fallback_diag.extend(r["diagnostics"]);windows.append({"offset":i,"count":len(batch),"accepted":n})
        except Exception as e:windows.append({"offset":i,"count":len(batch),"accepted":0,"reason":safe_reason(e)})
        checkpoint()
        print(json.dumps({"fallbackWindows":windows,"articles":s["articles"],"fragments":s["fragments"]}),flush=True)
    atomic(x.out/"fallback-diagnostics.json",{"windows":windows,"records":fallback_diag})
    # Never re-download known rights/identity failures. Retry technical failures only once,
    # and take a small fresh sample so a structural TEI failure cannot consume the daily credit.
    rejected={r["doi"] for r in diag if r["category"] in ("rights","identity","format")}
    ranked=sorted(metadata,key=lambda r:(r["doi"] not in {q["doi"] for q in diag if q["category"] in ("budget","rate_limit","transport")},r["doi"]))
    tried=0;direct=0;direct_diag=[];consecutive=0
    for r in ranked:
        d=r["doi"]
        if d in seen or d in rejected:continue
        if tried>=12 or consecutive>=4:break
        tried+=1
        try:
            chunks=fetch(r);direct+=add(s,chunks);seen.update(s["records"]);consecutive=0
            direct_diag.append({"doi":d,"result":"accepted","fragments":len(chunks)})
        except Blocked as e:
            direct_diag.append({"doi":d,"result":"blocked","reason":safe_reason(e)});break
        except (ValueError,ET.ParseError,OSError,KeyError,TypeError) as e:
            consecutive+=1;direct_diag.append({"doi":d,"result":"rejected","reason":safe_reason(e)})
        checkpoint();time.sleep(1)
    atomic(x.out/"tei-diagnostics.json",direct_diag)
    graph=graph_upgrade(s,old);atomic(x.out/"agrovoc-graph.json",graph);checkpoint()
    retrieval=evaluate(s);atomic(x.out/"retrieval-smoke.json",retrieval)
    summary={"baselineArticles":base,"baselineFragments":before,"priorDiagnostics":reasons,"metadataConsidered":len(metadata),"fallbackWindows":len(windows),"fallbackAccepted":recovered,"attemptedTEI":tried,"acceptedTEI":direct,"articles":s["articles"],"fragments":s["fragments"],"agrovocNodes":len(graph["nodes"]),"agrovocResolvedConcepts":len(graph["resolvedConcepts"]),"agrovocUnresolved":len(graph["unresolved"]),"agrovocMappedFragments":graph["mappedFragments"],"agrovocProcessedFragments":graph["processedFragments"],"retrievalPairs":len(retrieval["cases"]),"scienceValidated":False,"adviceAuthorized":False}
    atomic(x.out/"summary.json",summary);print(json.dumps(summary),flush=True)
if __name__=="__main__":main()
