from corpus_discovery import select_candidates
from corpus_ingest import SEEDS
def row(p,d,oa="Y"):return {"pmcid":p,"doi":d,"isOpenAccess":oa}
data={"resultList":{"result":[row("PMC5032846",SEEDS["PMC5032846"]),row("PMC1","10.1234/a"),row("PMC1","10.1234/b"),row("PMC2","10.1234/A"),row("PMC3","10.1234/c","N"),row("PMC4","invalid"),row("PMC5","10.1234/e")]}}
assert select_candidates(data)==[("PMC1","10.1234/a"),("PMC5","10.1234/e")]
print("Bounded discovery metadata dedup fixture PASS; no real article or license inferred")

import tempfile,json,urllib.error
from pathlib import Path
from corpus_discovery import discover
class Response:
    def __init__(self,data):self.data=json.dumps(data).encode()
    def __enter__(self):return self
    def __exit__(self,*args):pass
    def read(self,n):return self.data[:n]
calls=[]
def opener(req,timeout):
    url=req.full_url;calls.append(url)
    if "europepmc" in url:raise urllib.error.HTTPError(url,503,"fixture",None,None)
    if "esearch" in url:return Response({"esearchresult":{"idlist":["101","102","103","104"]}})
    return Response({"result":{str(i):{"articleids":[{"idtype":"doi","value":"10.1234/"+str(i)}]} for i in range(101,105)}})
def fetch(pmc,doi):return [{"source":{"pmcid":pmc,"doi":doi},"scientificValidation":False}]
with tempfile.TemporaryDirectory() as d:
    out=Path(d)/"report.json"
    discover(out,opener,fetch,lambda _:None)
    report=json.loads(out.read_text());assert report["articles"]==4 and report["providers"][0]["status"]=="failed"
    assert sum("europepmc" in u for u in calls)==3
    try:discover(out,opener,lambda p,d:[] ,lambda _:None)
    except RuntimeError:pass
    else:raise AssertionError("empty expansion must fail")
    assert json.loads(out.read_text())["articles"]==0
print("503 retry, independent search fallback and incomplete checkpoint fixture PASS")

assert select_candidates(data,excluded=[("PMC1","10.1234/a")])==[("PMC5","10.1234/e")]
with tempfile.TemporaryDirectory() as d:
    out=Path(d)/"partial.json"
    try:discover(out,opener,lambda p,d:fetch(p,d) if p=="PMC101" else [],lambda _:None)
    except RuntimeError:pass
    else:raise AssertionError("partial expansion must remain unqualified")
    report=json.loads(out.read_text());assert report["batchStatus"]=="partial" and report["articles"]==1 and report["manifest"]==[{"pmcid":"PMC101","doi":"10.1234/101"}]
print("Cross-batch exclusion, verified identity and partial manifest fixture PASS")

# A later page must be used after the first page was excluded by the previous lot.
from urllib.parse import urlparse,parse_qs
def paged(req,timeout):
    q=parse_qs(urlparse(req.full_url).query)
    assert "europepmc" in req.full_url
    if q["cursorMark"]==["*"]:
        return Response({"resultList":{"result":[row("PMC101","10.1234/101")]},"nextCursorMark":"second"})
    assert q["cursorMark"]==["second"]
    return Response({"resultList":{"result":[row("PMC"+str(i),"10.1234/"+str(i)) for i in range(102,106)]},"nextCursorMark":"second"})
with tempfile.TemporaryDirectory() as d:
    out=Path(d)/"page.json"
    discover(out,paged,fetch,lambda _:None,excluded=[("PMC101","10.1234/101")])
    r=json.loads(out.read_text())
    assert r["articles"]==4 and len(r["providers"])==2 and all(x["pmcid"]!="PMC101" for x in r["manifest"])
print("Pagination past excluded prior lot PASS (synthetic)")

# A primary provider filling its four-attempt budget cannot starve the secondary.
def reserve(req,timeout):
    if "europepmc" in req.full_url:
        return Response({"resultList":{"result":[row("PMC"+str(i),"10.1234/"+str(i)) for i in range(1,5)]},"nextCursorMark":"next"})
    return opener(req,timeout)
with tempfile.TemporaryDirectory() as d:
    out=Path(d)/"reserve.json"
    discover(out,reserve,lambda p,d:[] if int(p[3:])<100 else fetch(p,d),lambda _:None)
    r=json.loads(out.read_text());assert r["articles"]==4 and r["requestedArticles"]==8 and r["providers"][-1]["provider"]=="NCBI PMC"
print("Reserved secondary acquisition budget PASS")

from corpus_discovery import agricultural_title
assert agricultural_title("Agricultural soil and maize yields")
assert agricultural_title("Vegetable farming pest management")
assert not agricultural_title("Community management of nocturnal polyuria")
assert not agricultural_title("Maize extract in diabetic nephropathy")
print("Conservative agricultural title triage PASS")
