from scientific_repair import *
from scientific_tei_test import row,raw
from scientific_tei import parse_tei
assert category({"reason":"document rights absent/conflicting"})=="rights"
assert category({"reason":"document DOI absent or conflicting"})=="identity"
assert category({"reason":"content HTTP 429"})=="rate_limit"
assert safe_reason("https://example.com?api_key=fixture")=="redacted provider diagnostic"
r={**row,"licenseHint":"cc-by"}
assert len(approved_rows([r,r,{**r,"url":"https://example.com"}]))==1
class R:
    def __init__(self,d):self.raw=json.dumps(d).encode()
    def __enter__(self):return self
    def __exit__(self,*a):pass
    def read(self,n):return self.raw[:n]
u="http://aims.fao.org/aos/agrovoc/c_1"
def op(req,timeout):
    if "/search/" in req.full_url:return R({"results":[{"uri":u,"prefLabel":"fertilizers"}]})
    return R({"graph":[{"uri":u,"prefLabel":[{"lang":"en","value":"fertilizers"},{"lang":"fr","value":"engrais"}]}]})
n,proof=resolve("fertilizer",op,lambda _:None)
assert n["uri"]==u and proof["query"]=="fertilizers"
print("Diagnostic classification, candidate bounds, explicit synonym resolution PASS (synthetic)")
