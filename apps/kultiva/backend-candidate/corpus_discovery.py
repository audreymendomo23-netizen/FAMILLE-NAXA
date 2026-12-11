"""Bounded discovery of additional OA publications. Full XML rights verified by existing importer.
No source is admitted to operational advice. Distinct records only; no claim of 1500 articles."""
import argparse,json,re,hashlib,urllib.parse,urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from corpus_ingest import fetch_article,SEEDS
QUERY='OPEN_ACCESS:Y AND (TITLE_ABS:maize OR TITLE_ABS:cassava OR TITLE_ABS:plantain) AND (TITLE_ABS:agriculture OR TITLE_ABS:crop OR TITLE_ABS:disease)'
def select_candidates(data,limit=4):
    if not 1<=limit<=4: raise ValueError("batch limit")
    rows=data.get("resultList",{}).get("result",[])
    if not isinstance(rows,list): raise ValueError("discovery shape")
    seen=set(SEEDS); dois={v.lower() for v in SEEDS.values()}; result=[]
    for r in rows:
        pmc=r.get("pmcid",""); doi=r.get("doi","")
        if not isinstance(pmc,str) or not re.fullmatch(r"PMC[0-9]+",pmc) or not isinstance(doi,str) or not re.fullmatch(r"10\.\d{4,9}/[^\s]+",doi) or r.get("isOpenAccess")!="Y" or pmc in seen or doi.lower() in dois: continue
        seen.add(pmc);dois.add(doi.lower());result.append((pmc,doi))
        if len(result)==limit: break
    return result
def discover(out,opener=urllib.request.urlopen,fetcher=fetch_article):
    url="https://www.ebi.ac.uk/europepmc/webservices/rest/search?"+urllib.parse.urlencode({"query":QUERY,"format":"json","pageSize":25,"resultType":"core"})
    with opener(urllib.request.Request(url,headers={"User-Agent":"AGRICOLTE-research-corpus/1","Accept":"application/json"}),timeout=45) as response: raw=response.read(2_000_001)
    if len(raw)>2_000_000: raise ValueError("discovery bound")
    candidates=select_candidates(json.loads(raw)); chunks=[];failures=[]
    with ThreadPoolExecutor(max_workers=2) as pool:
        futures=[(pmc,pool.submit(fetcher,pmc,doi)) for pmc,doi in candidates]
        for pmc,future in futures:
            try: chunks.extend(future.result())
            except Exception as e: failures.append({"pmcid":pmc,"reason":str(e)})
    n=len({c["source"]["pmcid"] for c in chunks})
    report={"schema":1,"articles":n,"requestedArticles":len(candidates),"failures":failures,"chunks":chunks}
    out.write_text(json.dumps(report,ensure_ascii=False),encoding="utf8")
    print(json.dumps({"additionalDistinctArticles":n,"requested":len(candidates),"failed":len(failures),"chunks":len(chunks),"artifactSha256":hashlib.sha256(out.read_bytes()).hexdigest(),"scienceValidated":False,"target1500Met":False}))
    if n==0: raise RuntimeError("No new verified full text; discovery not qualified")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--out",type=Path,required=True);discover(p.parse_args().out)
