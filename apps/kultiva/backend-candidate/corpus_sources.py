"""Institution-targeted discovery, independently checked full text and cumulative candidate.
Metadata is not a license or a scientific endorsement. No arbitrary URL retrieval."""
import argparse, hashlib, json, re, time, urllib.parse, urllib.request, unicodedata
from pathlib import Path
from corpus_catalog import merge, atomic, identity
from corpus_discovery import read_json
from corpus_ingest import fetch_article, LICENSE
from corpus_industrial import DOMAINS, matches, enrich
INSTITUTIONS={
 "IRAD":("Institute of Agricultural Research for Development","Institut de recherche agricole pour le développement"),
 "FAO":("Food and Agriculture Organization of the United Nations","Food and Agriculture Organization","Organisation des Nations Unies pour l'alimentation et l'agriculture"),
 "CIRAD":("Centre de coopération internationale en recherche agronomique pour le développement","CIRAD"),
 "IITA":("International Institute of Tropical Agriculture","IITA"),
 "CGIAR":("Consultative Group on International Agricultural Research","CGIAR"),
 "WorldFish":("WorldFish","World Fish Center"),
 "ILRI":("International Livestock Research Institute","ILRI"),
}
CROSSREF="https://api.crossref.org/works?"
CGSPACE="https://dspace7test.ilri.org/server/api/discover/search/objects?"
NCBI="https://eutils.ncbi.nlm.nih.gov/entrez/eutils/"
DOI=re.compile(r"10\.\d{4,9}/[^\s,<>]+",re.I)
def norm(s):return " ".join(re.sub(r"[^a-z0-9]+"," ",unicodedata.normalize("NFKD",s.casefold()).encode("ascii","ignore").decode()).split())
def affiliation_ok(name,affiliations):
    return any((" "+norm(a)+" ") in (" "+norm(s)+" ") for a in INSTITUTIONS[name] for s in affiliations)
def topic(title):return [d for d in DOMAINS if matches(d,title)]
def doi_value(s):
    if not isinstance(s,str):return None
    s=re.sub(r"^https?://(?:dx\.)?doi\.org/","",s.strip(),flags=re.I)
    return s.casefold() if DOI.fullmatch(s) else None
def crossref(name,opener=urllib.request.urlopen,sleep=time.sleep):
    rows=[];seen=set();raw_count=0
    for alias in INSTITUTIONS[name]:
        url=CROSSREF+urllib.parse.urlencode({"query.affiliation":alias,"filter":"type:journal-article","rows":30,"select":"DOI,title,author,license,published,URL"})
        data=read_json(url,opener,sleep);items=data["message"]["items"]
        if not isinstance(items,list) or len(items)>30:raise ValueError("crossref shape")
        raw_count+=len(items)
        for item in items:
            d=doi_value(item.get("DOI"));title=next((x for x in item.get("title",[]) if isinstance(x,str) and x.strip()),"")
            affiliations=[a["name"] for person in item.get("author",[]) for a in person.get("affiliation",[]) if isinstance(a.get("name"),str)]
            if not d or d in seen or not title or not topic(title) or not affiliation_ok(name,affiliations):continue
            seen.add(d)
            rows.append({"doi":d,"title":title,"institution":name,"affiliationEvidence":[s for s in affiliations if affiliation_ok(name,[s])][:5],"topicCandidates":topic(title),"discoveryProvider":"Crossref","sourceUrl":"https://doi.org/"+d,"licenseHints":[x["URL"] for x in item.get("license",[]) if isinstance(x.get("URL"),str)][:10],"status":"metadata_only","scientificValidation":False})
        sleep(1)
    return rows,raw_count
def cgspace(opener=urllib.request.urlopen,sleep=time.sleep):
    result=read_json(CGSPACE+urllib.parse.urlencode({"query":"Cameroon","size":10,"page":0}),opener,sleep)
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
def pmc_map(dois,opener=urllib.request.urlopen,sleep=time.sleep):
    # Existing NCBI ESearch/ESummary interface; batch DOI lookup, recheck identity.
    if not dois:return {}
    if len(dois)>30 or any(not DOI.fullmatch(d) for d in dois):raise ValueError("doi batch")
    term=" OR ".join('"'+d.replace('"',"")+'"[DOI]' for d in dois)
    data=read_json(NCBI+"esearch.fcgi?"+urllib.parse.urlencode({"db":"pmc","term":term,"retmode":"json","retmax":60}),opener,sleep)
    ids=data["esearchresult"]["idlist"]
    if not isinstance(ids,list) or len(ids)>60 or any(not isinstance(i,str) or not i.isdigit() for i in ids):raise ValueError("pmc ids")
    if not ids:return {}
    sleep(1)
    summary=read_json(NCBI+"esummary.fcgi?"+urllib.parse.urlencode({"db":"pmc","id":",".join(ids),"retmode":"json"}),opener,sleep)["result"]
    result={}
    for uid in ids:
        for a in summary.get(uid,{}).get("articleids",[]):
            d=doi_value(a.get("value")) if a.get("idtype")=="doi" else None
            if d in dois:
                if d in result and result[d]!="PMC"+uid:raise ValueError("ambiguous pmc identity")
                result[d]="PMC"+uid
    return result
def acquire(rows,excluded,opener=urllib.request.urlopen,sleep=time.sleep,fetcher=fetch_article):
    chunks=[];manifest=[];failures=[];seen=set(excluded);attempts=0
    candidates=list(dict.fromkeys(r["doi"] for r in rows if r.get("doi") and r["doi"] not in seen))[:30]
    mapping=pmc_map(candidates,opener,sleep)
    for r in rows:
        d=r.get("doi")
        if not d or d in seen:continue
        if d not in mapping:continue
        if attempts>=8 or len(manifest)>=2:break
        p=mapping[d];seen.add(d);attempts+=1
        try:
            records=fetcher(p,d)
            if not records or any(c.get("scientificValidation") is not False or c["source"]["pmcid"]!=p or c["source"]["doi"].casefold()!=d or not topic(c["source"].get("title","")) or not LICENSE.fullmatch(c["source"].get("license","")) for c in records):raise ValueError("source identity, topic or license")
            chunks.extend(records);manifest.append({"pmcid":p,"doi":d})
        except Exception as e:failures.append({"doi":d,"pmcid":p,"reason":str(e)[:500]})
        sleep(1)
    return {"schema":2,"articles":len(manifest),"manifest":manifest,"chunks":chunks,"failures":failures,"requestedArticles":attempts,"scienceValidated":False}
def main():
    a=argparse.ArgumentParser()
    for k in ("baseline","first","industrial","out"):a.add_argument("--"+k,type=Path,required=True)
    a.add_argument("--run",required=True);a.add_argument("--sha",required=True);args=a.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    first=[args.first/"agricolte-research-expansion.json",args.first/"agricolte-research-expansion-2.json"]
    expected=["e7143cd156502999647433445f7010665bb421680175e95e311417df2748e08a","645013310917a076115aad5405cc949c1d4e3dfa6a810be5ef497138c08de3e8"]
    if any(hashlib.sha256(f.read_bytes()).hexdigest()!=h for f,h in zip(first,expected)):raise ValueError("prior digest")
    base=merge(json.loads(args.baseline.read_text()),first,"48733385404","d745ca6426456d4c4f246eab37ed2c5dd379d831")
    industrial=[args.industrial/(d+".json") for d in DOMAINS]
    base=merge(base,industrial,"48734559419","690b90fa9b41b1bb2335b8233bf417c5a846f2f2")
    if base["articles"]!=42 or base!=json.loads((args.industrial/"catalog.json").read_text()):raise ValueError("42 article reconciliation")
    old_reports=[json.loads(x.read_text()) for x in first+industrial]
    if enrich(old_reports)!=json.loads((args.industrial/"enriched-fragments.json").read_text()):raise ValueError("prior enriched index reconciliation")
    excluded={r["doi"].casefold() for r in base["records"]}
    status={};new_paths=[];new_reports=[];discovered=[]
    atomic(args.out/"catalog.json",base)
    for name in [*INSTITUTIONS,"CGSpace"]:
        rows=[];raw=0;error=None;acq_error=None
        try:rows,raw=cgspace() if name=="CGSpace" else crossref(name)
        except Exception as e:error=str(e)[:500]
        discovered.extend(rows)
        atomic(args.out/(name+"-metadata.json"),{"source":name,"records":rows,"scienceValidated":False})
        if error is None:
            try:
                report=acquire(rows,excluded)
                path=args.out/(name+"-report.json");atomic(path,report)
                # Merge checks source hashes, attribution, conflicting IDs; never suppress inconsistency.
                candidate=merge(base,new_paths+[path],args.run,args.sha)
                new_paths.append(path);new_reports.append(report)
                excluded.update(r["doi"].casefold() for r in candidate["records"])
                excluded.update(r["doi"].casefold() for r in report["failures"])
            except Exception as e:acq_error=str(e)[:500]
        count=report["articles"] if error is None and acq_error is None else 0
        status[name]={"rawMetadata":raw,"eligibleMetadata":len(rows),"acceptedArticles":count,"discoveryError":error,"acquisitionError":acq_error,"status":"complete" if count>=2 and error is None and acq_error is None else "partial" if rows else "blocked"}
        catalog=merge(base,new_paths,args.run,args.sha)
        index=enrich(old_reports+new_reports)
        atomic(args.out/"catalog.json",catalog);atomic(args.out/"enriched-fragments.json",index)
        summary={"sources":status,"candidateCatalogArticles":catalog["articles"],"indexMetrics":index["metrics"],"metadataDistinctDois":len({r["doi"] for r in discovered if r.get("doi")}),"scienceValidated":False,"adviceAuthorized":False}
        atomic(args.out/"summary.json",summary);print(json.dumps(summary,ensure_ascii=False),flush=True)
    if any(s["status"]!="complete" for s in status.values()):raise RuntimeError("one or more institutional discovery/acquisition targets incomplete")
if __name__=="__main__":main()
