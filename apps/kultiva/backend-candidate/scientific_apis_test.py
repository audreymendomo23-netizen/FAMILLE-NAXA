import json,os
from scientific_apis import *
class R:
    def __init__(self,d):self.raw=json.dumps(d).encode()
    def __enter__(self):return self
    def __exit__(self,*a):pass
    def read(self,n):return self.raw[:n]
def opener(req,timeout):
    u=req.full_url
    if "openalex" in u and "/rate-limit" in u:return R({"api_key":"synthetic-key","rate_limit":{"daily_budget_usd":1,"daily_used_usd":0.01,"daily_remaining_usd":0.99,"prepaid_balance_usd":0,"endpoint_costs_usd":{"search":0.001}}})
    if "openalex" in u:
        assert "api_key=synthetic-key" in u
        return R({"results":[{"doi":"https://doi.org/10.1371/journal.pone.1234567","title":"Cassava crop yield","best_oa_location":{"license":"cc-by"}}]})
    if "agrovoc" in u:return R({"results":[{"uri":"http://aims.fao.org/aos/agrovoc/c_123","prefLabel":"manioc"}]})
    if "gbif" in u:return R({"results":[{"key":1,"countryCode":"CM","species":"Manihot esculenta","decimalLatitude":4,"recordedBy":"private fixture"}]})
    if "inaturalist" in u:return R({"results":[{"id":2,"taxon":{"name":"Manihot esculenta"},"license_code":"cc-by","location":"fixture"},{"id":3,"license_code":"cc-by-nc"}]})
    raise AssertionError("unexpected request")
os.environ["AGRICOLTE_OPENALEX_API_KEY"]="synthetic-key"
assert openalex("cassava",opener)[0]["status"]=="metadata_only"
def paid(req,timeout):return R({"rate_limit":{"daily_budget_usd":1,"daily_used_usd":0,"daily_remaining_usd":1,"prepaid_balance_usd":5,"endpoint_costs_usd":{"search":0.001}}})
def exhausted(req,timeout):return R({"rate_limit":{"daily_budget_usd":1,"daily_used_usd":0.995,"daily_remaining_usd":0.005,"prepaid_balance_usd":0,"endpoint_costs_usd":{"search":0.001}}})
for fixture in (paid,exhausted):
    try:openalex("cassava",fixture)
    except Blocked:pass
    else:raise AssertionError("unsafe budget accepted")
os.environ.pop("AGRICOLTE_OPENALEX_API_KEY",None)
try:openalex("cassava",opener)
except Blocked:pass
else:raise AssertionError("missing key allowed")
assert agrovoc("manioc","fr",opener)[0]["label"]=="manioc"
assert "decimalLatitude" not in gbif(opener)[0]
assert len(inaturalist(opener))==1 and "location" not in inaturalist(opener)[0]
for key in ("AGRICOLTE_CORE_API_KEY","AGRICOLTE_UNPAYWALL_EMAIL","AGRICOLTE_FAOSTAT_TOKEN"):os.environ.pop(key,None)
for f in (lambda:core("cassava"),lambda:unpaywall("10.1234/test"),faostat):
    try:f()
    except Blocked:pass
    else:raise AssertionError("missing configuration allowed")
try:request("example.com","/secret",opener=opener)
except ValueError:pass
else:raise AssertionError("arbitrary host")
print("Seven adapter contracts, privacy minimization, metadata-only rights and credential gates PASS (synthetic)")
