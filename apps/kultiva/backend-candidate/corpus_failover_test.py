from corpus_ingest import fetch_article
from corpus_ingest_test import xml
from io import BytesIO
class Response(BytesIO): pass
calls=[]
def opener(req,timeout):
    calls.append(req.full_url)
    if len(calls)==1: raise TimeoutError("fixture")
    return Response(b"<pmc-articleset>"+xml+b"</pmc-articleset>")
rows=fetch_article("PMC1","10.0/test",opener)
assert len(calls)==2 and len(rows)==1 and "efetch" in rows[0]["source"]["retrievalUrl"]
print("Corpus failover fixture PASS")

from corpus_ingest import OAI
def oai(req,timeout):
    if "api/oai" not in req.full_url:raise TimeoutError("fixture")
    return Response(('<OAI-PMH xmlns="'+OAI[1:-1]+'"><GetRecord><record><metadata>').encode()+xml.replace(b"<article ",b'<article xmlns="" ',1)+b"</metadata></record></GetRecord></OAI-PMH>")
assert "api/oai" in fetch_article("PMC1","10.0/test",oai)[0]["source"]["retrievalUrl"]
def wrong(req,timeout):return Response(xml.replace(b"/by/4.0/",b"/by-nc/4.0/"))
try:fetch_article("PMC1","10.0/test",wrong)
except RuntimeError as e:assert "rights unresolved" in str(e) and "pmc.ncbi.nlm.nih.gov" in str(e)
else:raise AssertionError("rights bypass")
print("Third OAI route and per-source rejection diagnosis PASS")
