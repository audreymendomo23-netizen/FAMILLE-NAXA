import json,hashlib
from corpus_industrial import matches,discover_domain,enrich
from urllib.parse import parse_qs,urlparse
assert matches("livestock","Feed efficiency in dairy cattle")
assert matches("aquaculture_fisheries","Tilapia aquaculture")
assert not matches("crops","Maize extract in patients with diabetes")
assert not matches("soil_water","Unrelated astrophysical observations")
class Response:
    def __init__(self,d):self.data=json.dumps(d).encode()
    def __enter__(self):return self
    def __exit__(self,*a):pass
    def read(self,n):return self.data[:n]
def opener(req,timeout):
    q=parse_qs(urlparse(req.full_url).query)
    if "esearch" in req.full_url:
        assert '"livestock"[Title]' in q["term"][0]
        return Response({"esearchresult":{"idlist":["1","2","3","4","5","6","7"]}})
    return Response({"result":{str(i):{"title":"Feed efficiency in dairy cattle" if i!=2 else "Clinical trial in patients","articleids":[{"idtype":"doi","value":"10.1234/"+str(i)}]} for i in range(1,8)}})
def fetch(p,d):
    if p=="PMC3":return []
    s={"pmcid":p,"doi":d,"title":"Feed efficiency in dairy cattle","authors":["Synthetic Fixture"],"license":"https://creativecommons.org/licenses/by/4.0/","sourceSha256":"a"*64,"retrievalSha256":"b"*64,"retrievalUrl":"https://example.invalid"}
    return [{"source":s,"text":"Synthetic dairy cattle study in Cameroon: uncertain result for the fixture only.","section":"Results","id":p+"-1","scientificValidation":False}]
r=discover_domain("livestock",[("PMC1","10.1234/1")],opener,lambda _:None,fetch)
assert r["articles"]==4 and r["requestedArticles"]==5 and r["batchStatus"]=="complete"
assert {x["pmcid"] for x in r["manifest"]}=={"PMC4","PMC5","PMC6","PMC7"}
i=enrich([r,r]);assert i["metrics"]["distinctFragments"]==4 and i["metrics"]["duplicateFragmentsExcluded"]==4
assert i["metrics"]["regionMentions"]["cameroon"]==4 and i["metrics"]["sectionKinds"]["results"]==4
for f in i["fragments"]:
    assert f["textSha256"]==hashlib.sha256(f["text"].encode()).hexdigest() and f["adviceAuthorized"] is False and f["scientificValidation"] is False
bad=fetch("PMC4","10.1234/4")[0];bad["source"]["license"]="https://creativecommons.org/licenses/by-nc/4.0/"
try:enrich([{"scienceValidated":False,"chunks":[bad]}])
except ValueError:pass
else:raise AssertionError("license admitted")
assert discover_domain("livestock",[],opener,lambda _:None,lambda p,d:[])["batchStatus"]=="blocked"
print("Thematic selection, bounds, exclusion, refill, provenance, deterministic labels and no scientific promotion PASS (synthetic)")
