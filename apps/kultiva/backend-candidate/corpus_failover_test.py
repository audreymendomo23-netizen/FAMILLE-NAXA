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
