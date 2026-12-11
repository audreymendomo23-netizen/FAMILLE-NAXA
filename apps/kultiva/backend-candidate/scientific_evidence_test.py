from scientific_evidence import *
from corpus_bulk import fragment
u="http://aims.fao.org/aos/agrovoc/c_1"
def make(d,t):
    return fragment({"id":"fixture","section":"Results","text":t,"source":{"pmcid":None,"doi":d,"url":"https://doi.org/"+d,"title":"Cassava crop drought","authors":["Synthetic Fixture"],"license":"https://creativecommons.org/licenses/by/4.0/","sourceSha256":"a"*64,"retrievalSha256":"b"*64},"scientificValidation":False})
a=make("10.1234/a","Cassava crop yield increased in this synthetic experimental drought fixture.")
b=make("10.1234/b","Cassava crop yield decreased in this synthetic experimental drought fixture.")
s={"origin":{"fixture":True},"records":{f["source"]["doi"]:{"fragments":[f],"source":f["source"]} for f in (a,b)},"articles":2,"fragments":2,"scienceValidated":False,"adviceAuthorized":False}
g={"nodes":[{"uri":u,"labels":[{"lang":"fr","label":"manioc"},{"lang":"en","label":"cassava"}],"edges":[]}],"links":[{"fragmentId":f["id"],"textSha256":f["textSha256"],"concepts":[u]} for f in (a,b)],"processedFragments":2,"mappedFragments":2,"scienceValidated":False,"adviceAuthorized":False}
idx=EvidenceIndex(s,g)
assert len(idx.query("manioc","doctor_ia")["evidence"])==2
assert idx.query("zzzzxxx","library")["status"]=="insufficient_evidence"
assert idx.query("manioc","coach_ia")["generationEnabled"] is False
assert len(review_candidates(idx,"manioc")["candidatePairs"])==1
assert review_candidates(idx,"manioc")["confirmedContradictions"]==0
assert make_review_packet(idx,a["id"])["reviewerId"] is None
for bad in ({**g,"mappedFragments":1},{**g,"links":[{**g["links"][0],"textSha256":"x"},g["links"][1]]}):
    try:EvidenceIndex(s,bad)
    except ValueError:pass
    else:raise AssertionError("tampered graph accepted")
try:idx.query("manioc","admin")
except ValueError:pass
else:raise AssertionError("unknown consumer accepted")
print("Index integrity, FR/EN search, abstention, candidate-only review, consumer contracts PASS (synthetic)")
