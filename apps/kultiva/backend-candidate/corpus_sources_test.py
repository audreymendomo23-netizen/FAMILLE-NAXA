import json
from urllib.parse import parse_qs,urlparse
from corpus_sources import crossref,cgspace,acquire,affiliation_ok,doi_value
assert affiliation_ok("IRAD",["Institut de recherche agricole pour le développement, Cameroun"])
assert not affiliation_ok("IRAD",["Irradiation unit"])
assert doi_value("https://doi.org/10.1234/ABC")=="10.1234/abc"
class R:
    def __init__(self,d):self.data=json.dumps(d).encode()
    def __enter__(self):return self
    def __exit__(self,*a):pass
    def read(self,n):return self.data[:n]
def row(i,aff,title):
    return {"DOI":"10.1234/"+str(i),"title":[title],"author":[{"affiliation":[{"name":aff}]}],"license":[{"URL":"https://creativecommons.org/licenses/by/4.0/"}]}
def opener(req,timeout):
    u=req.full_url;q=parse_qs(urlparse(u).query)
    if "api.crossref.org" in u:
        return R({"message":{"items":[row(1,"International Livestock Research Institute","Dairy cattle productivity"),row(2,"Other Institute","Dairy cattle productivity"),row(3,"International Livestock Research Institute","Clinical trial in patients"),row(4,"ILRI","Poultry farming"),row(5,"ILRI","Poultry farming")]}})
    if "dspace7test" in u:
        return R({"_embedded":{"searchResult":{"_embedded":{"objects":[{"_embedded":{"indexableObject":{"metadata":{"dc.title":[{"value":"Cassava crop in Cameroon"}],"cg.identifier.doi":[{"value":"https://doi.org/10.1234/8"}]}}}}]}}}})
    if "esearch" in u:return R({"esearchresult":{"idlist":["1","4","5"]}})
    return R({"result":{str(i):{"articleids":[{"idtype":"doi","value":"10.1234/"+str(i)}]} for i in (1,4,5)}})
rows,raw=crossref("ILRI",opener,lambda _:None)
assert {r["doi"] for r in rows}=={"10.1234/1","10.1234/4","10.1234/5"} and all(r["status"]=="metadata_only" for r in rows)
assert cgspace(opener,lambda _:None)[0][0]["doi"]=="10.1234/8"
def fetch(p,d):
    return [{"source":{"pmcid":p,"doi":d,"title":"Dairy cattle productivity","license":"https://creativecommons.org/licenses/by-nc/4.0/" if p=="PMC4" else "https://creativecommons.org/licenses/by/4.0/"},"scientificValidation":False}]
r=acquire(rows,{"10.1234/1"},opener,lambda _:None,fetch)
assert r["articles"]==1 and r["requestedArticles"]==2 and r["manifest"][0]["pmcid"]=="PMC5" and len(r["failures"])==1
print("Institution evidence, CGSpace snapshot, dedup, DOI mapping and explicit XML license gate PASS (synthetic)")
