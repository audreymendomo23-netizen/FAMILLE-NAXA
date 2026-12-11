"""Bounded OA discovery with independent search fallback and strict XML admission."""
import argparse,json,re,hashlib,urllib.parse,urllib.request,urllib.error,time,xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from corpus_ingest import fetch_article,SEEDS
QUERY='OPEN_ACCESS:Y AND (LICENSE:"CC BY" OR LICENSE:"CC0") AND (TITLE_ABS:maize OR TITLE_ABS:cassava OR TITLE_ABS:plantain) AND (TITLE_ABS:agriculture OR TITLE_ABS:crop OR TITLE_ABS:disease)'
MAX_ATTEMPTS=12
NCBI_QUERY='(maize[Title/Abstract] OR cassava[Title/Abstract] OR plantain[Title/Abstract] OR crop[Title/Abstract] OR farming[Title/Abstract]) AND (agriculture[Title/Abstract] OR crop[Title/Abstract] OR farming[Title/Abstract] OR plant disease[Title/Abstract]) AND open access[filter] AND "cc by license"[filter]'
# Conservative title triage, not scientific validation. Uncertain titles require review outside automatic acquisition.
def agricultural_title(title):
    return isinstance(title,str) and bool(re.search(r'\b(maize|cassava|plantain|crop[s]?|farming|agricultur\w*|agronom\w*|seed[s]?|irrigation|soil|harvest\w*|pest[s]?|plant disease|vegetable[s]?|bean[s]?|broiler[s]?|poultry|livestock|aquaculture|fish farming)\b',title,re.I)) and not bool(re.search(r'\b(diabet\w*|nephropathy|polyuria|clinical trial|patients?|human subjects)\b',title,re.I))
def select_candidates(data,limit=4,excluded=()):
    if not 1<=limit<=4: raise ValueError("batch limit")
    rows=data.get("resultList",{}).get("result",[])
    if not isinstance(rows,list): raise ValueError("discovery shape")
    seen=set(SEEDS)|{p for p,d in excluded}; dois={v.lower() for v in SEEDS.values()}|{d.lower() for p,d in excluded}; result=[]
    for r in rows:
        if not isinstance(r,dict):continue
        pmc=r.get("pmcid",""); doi=r.get("doi","")
        if not isinstance(pmc,str) or not re.fullmatch(r"PMC[0-9]+",pmc) or not isinstance(doi,str) or not re.fullmatch(r"10\.\d{4,9}/[^\s]+",doi) or r.get("isOpenAccess")!="Y" or pmc in seen or doi.lower() in dois: continue
        # Discovery titles only triage; the XML title is checked again after retrieval.
        title=r.get('title')
        if title is not None and not agricultural_title(title):continue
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
def ncbi_candidates(opener,sleep,excluded=(),offset=0):
    base="https://eutils.ncbi.nlm.nih.gov/entrez/eutils/"
    found=read_json(base+"esearch.fcgi?"+urllib.parse.urlencode({"db":"pmc","term":NCBI_QUERY,"retmax":25,"retstart":offset,"retmode":"json"}),opener,sleep)
    ids=found.get("esearchresult",{}).get("idlist",[])
    if not isinstance(ids,list) or not all(isinstance(x,str) and re.fullmatch(r"[0-9]+",x) for x in ids) or len(ids)>25: raise ValueError("NCBI ids")
    if not ids:return [],False
    sleep(1)
    summary=read_json(base+"esummary.fcgi?"+urllib.parse.urlencode({"db":"pmc","id":",".join(ids),"retmode":"json"}),opener,sleep).get("result",{})
    rows=[]
    for uid in ids:
        item=summary.get(uid,{})
        doi=next((x.get("value","") for x in item.get("articleids",[]) if x.get("idtype")=="doi"),"")
        # Search filter is only discovery metadata; fetch_article independently checks XML rights.
        rows.append({"pmcid":"PMC"+uid,"doi":doi,"isOpenAccess":"Y","title":item.get("title")})
    return select_candidates({"resultList":{"result":rows}},excluded=excluded),len(ids)==25
def discover(out,opener=urllib.request.urlopen,fetcher=fetch_article,sleep=time.sleep,excluded=()):
    base="https://www.ebi.ac.uk/europepmc/webservices/rest/search?"
    chunks=[];failures=[];attempted=set();dois=set();providers=[];manifest=[];attempted_pairs=[]
    def acquire(candidates,cap=MAX_ATTEMPTS):
        selected=[]
        for pmc,doi in candidates:
            if pmc in attempted or doi.lower() in dois or len(attempted)>=cap:continue
            attempted.add(pmc);dois.add(doi.lower());selected.append((pmc,doi));attempted_pairs.append((pmc,doi))
        with ThreadPoolExecutor(max_workers=2) as pool:
            futures=[(pmc,doi,pool.submit(fetcher,pmc,doi)) for pmc,doi in selected]
            for pmc,doi,future in futures:
                try:
                    rows=future.result()
                    if not rows or any(c['source']['pmcid']!=pmc or c['source']['doi'].lower()!=doi.lower() or c.get('scientificValidation') is not False for c in rows):raise ValueError('article identity or empty result')
                    title=rows[0]['source'].get('title')
                    if title is not None and not agricultural_title(title):raise ValueError('topic requires manual review')
                    chunks.extend(rows);manifest.append({'pmcid':pmc,'doi':doi})
                except Exception as e: failures.append({"pmcid":pmc,"doi":doi,"reason":str(e)})
    def checkpoint():
        n=len({c["source"]["pmcid"] for c in chunks})
        report={"schema":2,"articles":n,"requestedArticles":len(attempted),"failures":failures,"providers":providers,"chunks":chunks,"manifest":manifest,"targetAdditionalArticles":4,"batchStatus":"complete" if n>=4 else "partial" if n else "blocked","scienceValidated":False}
        tmp=out.with_suffix(out.suffix+".tmp");tmp.write_text(json.dumps(report,ensure_ascii=False),encoding="utf8");tmp.replace(out)
        return n
    # Bounded pages permit progress after previous lots exhaust the first page.
    cursor="*"; cursors=set()
    for page in range(4):
        if checkpoint()>=4 or len(attempted)>=4 or cursor in cursors:break
        cursors.add(cursor)
        try:
            url=base+urllib.parse.urlencode({"query":QUERY,"format":"json","pageSize":25,"resultType":"core","cursorMark":cursor})
            data=read_json(url,opener,sleep)
            candidates=select_candidates(data,limit=min(4,4-len(manifest)),excluded=[*excluded,*attempted_pairs])
            providers.append({"provider":"EuropePMC","status":"searched","page":page+1})
            acquire(candidates,cap=4)
            cursor=data.get("nextCursorMark")
            if not isinstance(cursor,str) or not cursor:break
        except Exception as e:
            providers.append({"provider":"EuropePMC","status":"failed","reason":str(e)});break
    for page in range(8):
        if checkpoint()>=4 or len(attempted)>=MAX_ATTEMPTS:break
        try:
            candidates,more=ncbi_candidates(opener,sleep,excluded=[*excluded,*attempted_pairs],offset=page*25)
            providers.append({"provider":"NCBI PMC","status":"searched","page":page+1})
            # Refill from unused candidates on this page if early XML admissions fail.
            while candidates and len(manifest)<4 and len(attempted)<MAX_ATTEMPTS:
                count=min(4-len(manifest),MAX_ATTEMPTS-len(attempted))
                acquire(candidates[:count]);candidates=candidates[count:]
            if not more:break
        except Exception as e:
            providers.append({"provider":"NCBI PMC","status":"failed","reason":str(e)});break
    n=checkpoint()
    print(json.dumps({"additionalDistinctArticles":n,"requested":len(attempted),"failed":len(failures),"rejections":failures,"providers":providers,"chunks":len(chunks),"artifactSha256":hashlib.sha256(out.read_bytes()).hexdigest(),"scienceValidated":False,"target1500Met":False}))
    if n<4:raise RuntimeError("Expansion incomplete: fewer than four verified new articles; no false green")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--out",type=Path,required=True);p.add_argument("--exclude-manifest",type=Path);p.add_argument("--exclude-attempts",type=Path);args=p.parse_args()
    excluded=[]
    if args.exclude_manifest:
        data=json.loads(args.exclude_manifest.read_text(encoding="utf8"))
        if not isinstance(data,list) or len(data)>10000:raise ValueError("exclude manifest")
        for row in data:
            if not isinstance(row,dict) or not isinstance(row.get("pmcid"),str) or not re.fullmatch(r"PMC[0-9]+",row["pmcid"]) or not isinstance(row.get("doi"),str) or not re.fullmatch(r"10\.\d{4,9}/[^\s]+",row["doi"]):raise ValueError("exclude record")
            excluded.append((row["pmcid"],row["doi"]))
    if args.exclude_attempts:
        prior=json.loads(args.exclude_attempts.read_text(encoding="utf8"))
        for row in prior.get("failures",[]):
            if isinstance(row,dict) and re.fullmatch(r"PMC[0-9]+",str(row.get("pmcid",""))) and re.fullmatch(r"10\.\d{4,9}/[^\s]+",str(row.get("doi",""))):excluded.append((row["pmcid"],row["doi"]))
    discover(args.out,excluded=excluded)
