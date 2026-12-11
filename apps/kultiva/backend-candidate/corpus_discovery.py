"""Bounded OA discovery with independent search fallback and strict XML admission."""
import argparse,json,re,hashlib,urllib.parse,urllib.request,urllib.error,time,xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from corpus_ingest import fetch_article,SEEDS
QUERY='OPEN_ACCESS:Y AND (TITLE_ABS:maize OR TITLE_ABS:cassava OR TITLE_ABS:plantain) AND (TITLE_ABS:agriculture OR TITLE_ABS:crop OR TITLE_ABS:disease)'
NCBI_QUERY='(maize OR cassava OR plantain) AND (agriculture OR crop OR disease) AND open access[filter]'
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
def read_json(url,opener,sleep):
    for attempt in range(3):
        try:
            req=urllib.request.Request(url,headers={"User-Agent":"AGRICOLTE-research-corpus/1","Accept":"application/json"})
            with opener(req,timeout=15) as response: raw=response.read(2_000_001)
            if len(raw)>2_000_000: raise ValueError("discovery bound")
            return json.loads(raw)
        except (OSError,ValueError) as e:
            if isinstance(e,urllib.error.HTTPError) and e.code not in (408,429,500,502,503,504): raise
            if attempt==2: raise
            sleep(2**attempt)
def ncbi_candidates(opener,sleep):
    base="https://eutils.ncbi.nlm.nih.gov/entrez/eutils/"
    found=read_json(base+"esearch.fcgi?"+urllib.parse.urlencode({"db":"pmc","term":NCBI_QUERY,"retmax":25,"retmode":"json"}),opener,sleep)
    ids=found.get("esearchresult",{}).get("idlist",[])
    if not isinstance(ids,list) or not all(isinstance(x,str) and re.fullmatch(r"[0-9]+",x) for x in ids) or len(ids)>25: raise ValueError("NCBI ids")
    if not ids:return []
    sleep(1)
    summary=read_json(base+"esummary.fcgi?"+urllib.parse.urlencode({"db":"pmc","id":",".join(ids),"retmode":"json"}),opener,sleep).get("result",{})
    rows=[]
    for uid in ids:
        item=summary.get(uid,{})
        doi=next((x.get("value","") for x in item.get("articleids",[]) if x.get("idtype")=="doi"),"")
        # Search filter is only discovery metadata; fetch_article independently checks XML rights.
        rows.append({"pmcid":"PMC"+uid,"doi":doi,"isOpenAccess":"Y"})
    return select_candidates({"resultList":{"result":rows}})
def discover(out,opener=urllib.request.urlopen,fetcher=fetch_article,sleep=time.sleep):
    url="https://www.ebi.ac.uk/europepmc/webservices/rest/search?"+urllib.parse.urlencode({"query":QUERY,"format":"json","pageSize":25,"resultType":"core"})
    chunks=[];failures=[];attempted=set();dois=set();providers=[]
    def acquire(candidates):
        selected=[]
        for pmc,doi in candidates:
            if pmc in attempted or doi.lower() in dois or len(attempted)>=8:continue
            attempted.add(pmc);dois.add(doi.lower());selected.append((pmc,doi))
        with ThreadPoolExecutor(max_workers=2) as pool:
            futures=[(pmc,pool.submit(fetcher,pmc,doi)) for pmc,doi in selected]
            for pmc,future in futures:
                try: chunks.extend(future.result())
                except Exception as e: failures.append({"pmcid":pmc,"reason":str(e)})
    def checkpoint():
        n=len({c["source"]["pmcid"] for c in chunks})
        report={"schema":2,"articles":n,"requestedArticles":len(attempted),"failures":failures,"providers":providers,"chunks":chunks,"scienceValidated":False}
        tmp=out.with_suffix(out.suffix+".tmp");tmp.write_text(json.dumps(report,ensure_ascii=False),encoding="utf8");tmp.replace(out)
        return n
    try:
        candidates=select_candidates(read_json(url,opener,sleep));providers.append({"provider":"EuropePMC","status":"searched"});acquire(candidates)
    except Exception as e:providers.append({"provider":"EuropePMC","status":"failed","reason":str(e)})
    if checkpoint()<4:
        try:
            candidates=ncbi_candidates(opener,sleep);providers.append({"provider":"NCBI PMC","status":"searched"});acquire(candidates)
        except Exception as e:providers.append({"provider":"NCBI PMC","status":"failed","reason":str(e)})
    n=checkpoint()
    print(json.dumps({"additionalDistinctArticles":n,"requested":len(attempted),"failed":len(failures),"providers":providers,"chunks":len(chunks),"artifactSha256":hashlib.sha256(out.read_bytes()).hexdigest(),"scienceValidated":False,"target1500Met":False}))
    if n<4:raise RuntimeError("Expansion incomplete: fewer than four verified new articles; no false green")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--out",type=Path,required=True);discover(p.parse_args().out)
