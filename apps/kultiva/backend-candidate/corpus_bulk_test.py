from corpus_bulk import *
from corpus_ingest_test import xml
from corpus_ingest import extract
assert extract(xml,None,"10.0/test")[0]["source"]["pmcid"] is None
try:extract(xml,None,"10.0/wrong")
except ValueError:pass
else:raise AssertionError("wrong DOI")
try:extract(xml.replace(b"/by/4.0/",b"/by-nc/4.0/"),None,"10.0/test")
except ValueError:pass
else:raise AssertionError("license")
assert "journals.plos.org/plosone/" in plos_url("10.1371/journal.pone.1234567")
try:plos_url("10.1234/example")
except ValueError:pass
else:raise AssertionError("unsupported publisher")
from urllib.parse import urlparse
class R:
    def __init__(self,d):self.data=json.dumps(d).encode()
    def __enter__(self):return self
    def __exit__(self,*a):pass
    def read(self,n):return self.data[:n]
def opener(req,timeout):return R({"esearchresult":{"idlist":[]}})
def fake(d):
    return [{"id":"fixture","section":"Methods","text":"Cassava crop production during drought in Cameroon, a synthetic experiment only.","source":{"pmcid":None,"doi":d,"title":"Cassava crop and drought","authors":["Synthetic Fixture"],"license":"https://creativecommons.org/licenses/by/4.0/","sourceSha256":"a"*64,"retrievalSha256":"b"*64},"scientificValidation":False}]
d="10.1371/journal.pone.1234567"
r=recover([{"doi":d},{"doi":"10.1234/unknown"}],set(),2,opener,lambda _:None,plos_fetch=fake)
assert r["articles"]==1 and any(x["reason"]=="no_supported_fulltext_route" for x in r["diagnostics"])
s=build_snapshot({"records":[]},r["chunks"]*2,{"test":True})
assert s["articles"]==1 and s["fragments"]==1 and s["adviceAuthorized"] is False
hit=search(s,"manioc sécheresse Cameroun")[0]
assert hit["conceptScore"]>0 and hit["fragment"]["scientificValidation"] is False
print("DOI-only identity, explicit rights, bounded publisher fallback, deduplication and bilingual concept retrieval PASS (synthetic)")
