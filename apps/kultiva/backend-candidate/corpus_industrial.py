"""Research-only thematic acquisition and auditable enrichment. No clinical or agronomic authorization."""
import argparse, hashlib, json, re, time, urllib.parse, urllib.request
from pathlib import Path
from collections import Counter
from corpus_ingest import fetch_article, LICENSE
from corpus_discovery import read_json, select_candidates
from corpus_catalog import merge, atomic, identity, HEX

# Named title gates are conservative routing, not relevance or scientific validation.
DOMAINS = {
    "crops": (r"\b(maize|cassava|plantain|banana|rice|sorghum|millet|tomato|cocoa|coffee|crop[s]?)\b", ["maize","cassava","plantain","rice","cocoa","crop"]),
    "soil_water": (r"\b(soil|irrigation|fertili[sz]\w*|agronom\w*|water use efficiency)\b", ["soil","irrigation","fertilizer","agronomy"]),
    "livestock": (r"\b(livestock|poultry|broiler[s]?|cattle|goat[s]?|sheep|pig[s]?|dairy|ruminant[s]?)\b", ["livestock","poultry","cattle","goat","dairy"]),
    "aquaculture_fisheries": (r"\b(aquaculture|fishery|fisheries|tilapia|catfish|fish farming|fish feed)\b", ["aquaculture","fisheries","tilapia","catfish"]),
    "plant_health": (r"\b(plant disease|plant pathogen[s]?|crop disease|phytopath\w*|cassava mosaic|fall armyworm|crop pest[s]?)\b", ["plant disease","plant pathogen","cassava mosaic","fall armyworm","crop pest"]),
    "postharvest": (r"\b(post[- ]?harvest|grain storage|food preservation|crop storage|aflatoxin[s]?|mycotoxin[s]?)\b", ["postharvest","grain storage","food preservation","aflatoxin","mycotoxin"]),
}
DENY=r"\b(diabet\w*|nephropathy|polyuria|clinical trial|patients?|human subjects)\b"
REGIONS={"cameroon":r"\b(cameroon|cameroun)\b","central_africa":r"\b(central africa|congo|gabon|chad)\b","west_africa":r"\b(west africa|ghana|nigeria|benin|senegal)\b","tropical":r"\b(tropical|sub[- ]?saharan africa)\b"}
def matches(domain,title):
    return isinstance(title,str) and bool(re.search(DOMAINS[domain][0],title,re.I)) and not re.search(DENY,title,re.I)

def discover_domain(domain,excluded,opener=urllib.request.urlopen,sleep=time.sleep,fetcher=fetch_article,target=4,max_attempts=8):
    if domain not in DOMAINS or not 1<=target<=4 or not target<=max_attempts<=12:raise ValueError("bounds")
    terms=DOMAINS[domain][1]
    term="("+" OR ".join('"'+s+'"[Title]' for s in terms)+') AND open access[filter] AND "cc by license"[filter]'
    base="https://eutils.ncbi.nlm.nih.gov/entrez/eutils/"
    chunks=[]; manifest=[]; failures=[]; attempts=[]; providers=[]
    seen=list(excluded)
    for page in range(8):
        if len(manifest)>=target or len(attempts)>=max_attempts:break
        try:
            data=read_json(base+"esearch.fcgi?"+urllib.parse.urlencode({"db":"pmc","term":term,"retmax":25,"retstart":25*page,"retmode":"json"}),opener,sleep)
            ids=data.get("esearchresult",{}).get("idlist",[])
            if not isinstance(ids,list) or len(ids)>25 or any(not isinstance(i,str) or not re.fullmatch(r"[0-9]+",i) for i in ids):raise ValueError("ids")
            if not ids:break
            sleep(1)
            meta=read_json(base+"esummary.fcgi?"+urllib.parse.urlencode({"db":"pmc","id":",".join(ids),"retmode":"json"}),opener,sleep).get("result",{})
            providers.append({"provider":"NCBI PMC","page":page+1,"status":"searched"})
            for uid in ids:
                if len(manifest)>=target or len(attempts)>=max_attempts:break
                item=meta.get(uid,{})
                if not matches(domain,item.get("title")):continue
                doi=next((a.get("value","") for a in item.get("articleids",[]) if a.get("idtype")=="doi"),"")
                pmc="PMC"+uid
                try:p,d=identity(pmc,doi)
                except ValueError:continue
                if any(p==x or d==y.casefold() for x,y in seen):continue
                seen.append((p,doi));attempts.append((p,doi))
                try:
                    rows=fetcher(p,doi)
                    if not rows or any(c.get("scientificValidation") is not False or c["source"]["pmcid"]!=p or c["source"]["doi"].casefold()!=d or not matches(domain,c["source"].get("title")) for c in rows):raise ValueError("identity or thematic title")
                    chunks.extend(rows);manifest.append({"pmcid":p,"doi":doi})
                except Exception as e:failures.append({"pmcid":p,"doi":doi,"reason":str(e)[:500]})
                sleep(0.5)
            if len(ids)<25:break
            sleep(1)
        except Exception as e:
            providers.append({"provider":"NCBI PMC","status":"failed","reason":str(e)[:500]});break
    return {"schema":2,"domain":domain,"articles":len(manifest),"requestedArticles":len(attempts),"targetAdditionalArticles":target,"manifest":manifest,"failures":failures,"providers":providers,"chunks":chunks,"scienceValidated":False,"batchStatus":"complete" if len(manifest)==target else "partial" if manifest else "blocked"}

def enrich(reports):
    """Preserve verbatim fragments; deterministic labels, never invent study evidence."""
    output=[]; seen={}; duplicates=0
    for report in reports:
        if report.get("scienceValidated") is not False:raise ValueError("report scope")
        for c in report.get("chunks",[]):
            s=c["source"]; p,d=identity(s["pmcid"],s["doi"])
            text=c["text"]; section=c["section"]
            if c.get("scientificValidation") is not False or not LICENSE.fullmatch(s.get("license","")) or any(not HEX.fullmatch(s.get(k,"")) for k in ("sourceSha256","retrievalSha256")) or not s.get("title") or not s.get("authors") or not isinstance(text,str) or not 40<=len(text)<=1200 or not isinstance(section,str):raise ValueError("fragment provenance")
            digest=hashlib.sha256(text.encode("utf8")).hexdigest()
            key=(p,d,digest)
            if key in seen:
                if seen[key]!=s["sourceSha256"]:raise ValueError("conflicting article revision")
                duplicates+=1;continue
            seen[key]=s["sourceSha256"]
            title=s["title"]; context=title+" "+section+" "+text
            tags=[name for name,(pattern,_) in DOMAINS.items() if re.search(pattern,context,re.I)]
            regions=[name for name,pattern in REGIONS.items() if re.search(pattern,context,re.I)]
            kind=next((name for name,pattern in [("limitations",r"limit|uncertain"),("methods",r"method|material"),("results",r"result"),("discussion",r"discussion"),("conclusion",r"conclu")] if re.search(pattern,section,re.I)),"other")
            output.append({"id":p+":"+digest,"sourceFragmentId":c["id"],"text":text,"textSha256":digest,"section":section,"sectionKind":kind,"topicMentions":tags,"regionMentions":regions,"source":s,"scientificValidation":False,"reviewStatus":"pending_expert_review","adviceAuthorized":False})
    return {"schema":1,"scienceValidated":False,"adviceAuthorized":False,"fragments":output,"metrics":{"distinctFragments":len(output),"duplicateFragmentsExcluded":duplicates,"articles":len({x["source"]["pmcid"] for x in output}),"topicMentions":dict(Counter(t for x in output for t in x["topicMentions"])),"regionMentions":dict(Counter(t for x in output for t in x["regionMentions"])),"sectionKinds":dict(Counter(x["sectionKind"] for x in output))}}

def main():
    a=argparse.ArgumentParser()
    a.add_argument("--baseline",type=Path,required=True);a.add_argument("--prior",type=Path,required=True);a.add_argument("--out",type=Path,required=True);a.add_argument("--run",required=True);a.add_argument("--sha",required=True);a.add_argument("--prior-run",required=True);a.add_argument("--prior-sha",required=True)
    args=a.parse_args();args.out.mkdir(parents=True,exist_ok=True)
    # Reconcile exact previously successful reports against CI hashes, before acquisition.
    prior_paths=[args.prior/"agricolte-research-expansion.json",args.prior/"agricolte-research-expansion-2.json"]
    expected=["e7143cd156502999647433445f7010665bb421680175e95e311417df2748e08a","645013310917a076115aad5405cc949c1d4e3dfa6a810be5ef497138c08de3e8"]
    if any(hashlib.sha256(path.read_bytes()).hexdigest()!=digest for path,digest in zip(prior_paths,expected)):raise ValueError("prior report hash")
    prior=merge(json.loads(args.baseline.read_text()),prior_paths,args.prior_run,args.prior_sha)
    if prior["articles"]!=18:raise ValueError("prior article reconciliation")
    atomic(args.out/"catalog.json",prior)
    excluded=[(r["pmcid"],r["doi"]) for r in prior["records"]]
    reports=[json.loads(path.read_text()) for path in prior_paths]
    paths=[]; status={}
    for domain in DOMAINS:
        report=discover_domain(domain,excluded)
        path=args.out/(domain+".json");atomic(path,report);paths.append(path);reports.append(report)
        excluded.extend((r["pmcid"],r["doi"]) for r in report["manifest"]+report["failures"])
        status[domain]={"articles":report["articles"],"target":4,"attempts":report["requestedArticles"],"status":report["batchStatus"]}
        catalog=merge(prior,paths,args.run,args.sha);atomic(args.out/"catalog.json",catalog)
        index=enrich(reports);atomic(args.out/"enriched-fragments.json",index)
        summary={"domains":status,"catalogArticles":catalog["articles"],"metrics":index["metrics"],"scienceValidated":False,"adviceAuthorized":False}
        atomic(args.out/"summary.json",summary);print(json.dumps(summary,ensure_ascii=False),flush=True)
    if any(r["status"]!="complete" for r in status.values()):raise RuntimeError("thematic acquisition incomplete; artifacts preserved")
if __name__=="__main__":main()
