"""Bounded read-only provider adapters. Metadata/observations never become approved scientific evidence."""
import argparse,json,os,re,hashlib,time,urllib.parse,urllib.request,urllib.error
from pathlib import Path
from decimal import Decimal, InvalidOperation
from corpus_catalog import atomic
from corpus_sources import doi_value,topic
from corpus_industrial import DOMAINS
from corpus_bulk import recover
from corpus_incremental import load_archive
class Blocked(Exception):pass
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):raise Blocked("redirect requires review")
HOSTS={"api.openalex.org","agrovoc.fao.org","api.unpaywall.org","api.core.ac.uk","faostatservices.fao.org","api.gbif.org","api.inaturalist.org"}
def request(host,path,params=None,token=None,opener=None):
    if host not in HOSTS or not path.startswith("/") or "?" in path or "#" in path:raise ValueError("endpoint")
    url="https://"+host+path+"?"+urllib.parse.urlencode(params or {})
    headers={"Accept":"application/json","User-Agent":"AGRICOLTE-Research/1.0"}
    if token:headers["Authorization"]="Bearer "+token
    req=urllib.request.Request(url,headers=headers)
    try:
        with (opener or urllib.request.build_opener(NoRedirect()).open)(req,timeout=20) as r:raw=r.read(2_000_001)
    except urllib.error.HTTPError as e:raise Blocked("HTTP "+str(e.code)) from None
    except OSError as e:raise Blocked(type(e).__name__) from None
    if len(raw)>2_000_000:raise Blocked("response bound")
    try:return json.loads(raw)
    except ValueError:raise Blocked("invalid JSON") from None
def rows(d,key,limit):
    v=d.get(key)
    if not isinstance(v,list) or len(v)>limit or any(not isinstance(x,dict) for x in v):raise Blocked("unexpected response schema")
    return v
def text(v,n=500):return v[:n] if isinstance(v,str) else None
def openalex_budget(key,opener=None):
    # Do not persist the response: it can contain the API key.
    try:
        b=request("api.openalex.org","/rate-limit",{"api_key":key},opener=opener)["rate_limit"]
        nums={k:Decimal(str(b[k])) for k in ("daily_budget_usd","daily_used_usd","daily_remaining_usd","prepaid_balance_usd")}
        cost=Decimal(str(b["endpoint_costs_usd"]["search"]))
        if any(not n.is_finite() or n<0 for n in [*nums.values(),cost]):raise ValueError("invalid budget")
    except (KeyError,TypeError,ValueError,InvalidOperation):
        raise Blocked("OpenAlex budget contract unavailable") from None
    # Fail closed on paid/unknown plans, prepaid balances and changed prices.
    if nums["daily_budget_usd"]!=Decimal("1") or nums["prepaid_balance_usd"]!=0 or not Decimal("0")<cost<=Decimal("0.001"):
        raise Blocked("OpenAlex free-only policy not satisfied")
    if nums["daily_remaining_usd"]<cost+Decimal("0.01") or nums["daily_used_usd"]+cost>Decimal("0.99"):
        raise Blocked("OpenAlex free budget reserve reached")
    return {"dailyBudgetUsd":str(nums["daily_budget_usd"]),"dailyRemainingUsd":str(nums["daily_remaining_usd"]),"dailyUsedUsd":str(nums["daily_used_usd"]),"searchCostUsd":str(cost),"freeOnly":True}
def openalex(query,opener=None):
    key=os.environ.get("AGRICOLTE_OPENALEX_API_KEY","").strip()
    if not key:raise Blocked("OpenAlex API key required")
    openalex_budget(key,opener)
    d=request("api.openalex.org","/works",{"api_key":key,"search":query,"filter":"is_oa:true,is_retracted:false","per_page":25,"select":"id,doi,title,publication_year,open_access,best_oa_location"},opener=opener)
    result=[]
    for r in rows(d,"results",25):
        doi=doi_value(r.get("doi"));title=text(r.get("title"))
        if doi and title and topic(title):
            loc=r.get("best_oa_location") or {}
            result.append({"doi":doi,"title":title,"year":r.get("publication_year"),"openalexId":text(r.get("id")),"licenseHint":text(loc.get("license")),"status":"metadata_only"})
    return result
def agrovoc(query,lang,opener=None):
    if lang not in ("fr","en"):raise ValueError("language")
    data=request("agrovoc.fao.org","/browse/rest/v1/search/",{"query":query,"lang":lang,"vocab":"agrovoc","maxhits":10},opener=opener)
    result=[]
    for r in rows(data,"results",10):
        uri=r.get("uri","");label=r.get("prefLabel")
        if isinstance(uri,str) and re.fullmatch(r"https?://aims\.fao\.org/aos/agrovoc/c_[A-Za-z0-9]+",uri) and isinstance(label,str):
            result.append({"uri":uri,"label":label[:200],"language":lang,"status":"vocabulary_candidate"})
    return result
def unpaywall(doi,opener=None):
    email=os.environ.get("AGRICOLTE_UNPAYWALL_EMAIL","")
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+",email):raise Blocked("operator email required")
    d=doi_value(doi)
    if not d:raise ValueError("DOI")
    r=request("api.unpaywall.org","/v2/"+urllib.parse.quote(d,safe=""),{"email":email},opener=opener)
    if doi_value(r.get("doi"))!=d:raise Blocked("DOI mismatch")
    loc=r.get("best_oa_location") or {}
    return [{"doi":d,"isOA":r.get("is_oa") is True,"licenseHint":text(loc.get("license")),"hostType":text(loc.get("host_type")),"status":"metadata_only"}]
def core(query,opener=None):
    key=os.environ.get("AGRICOLTE_CORE_API_KEY")
    if not key or os.environ.get("AGRICOLTE_CORE_AUTHORIZED")!="true":raise Blocked("CORE key and commercial-use authorization required")
    d=request("api.core.ac.uk","/v3/search/works",{"q":query,"limit":10},key,opener)
    return [{"doi":doi_value(r.get("doi")),"title":text(r.get("title")),"status":"metadata_only"} for r in rows(d,"results",10) if doi_value(r.get("doi")) and topic(r.get("title",""))]
def faostat(opener=None):
    key=os.environ.get("AGRICOLTE_FAOSTAT_TOKEN")
    if not key:raise Blocked("FAOSTAT bearer token required by API contract")
    # FAOSTAT area code 32 is Cameroon; use codelist first, never infer country from a numeric ID.
    d=request("faostatservices.fao.org","/api/v1/en/codes/area/QCL",{},key,opener)
    matches=[r for r in rows(d,"data",1000) if r.get("label")=="Cameroon"]
    if len(matches)!=1 or not re.fullmatch(r"\d+",str(matches[0].get("code",""))):raise Blocked("Cameroon area unresolved")
    code=str(matches[0]["code"])
    data=request("faostatservices.fao.org","/api/v1/en/data/QCL",{"area":code,"year":"2023","output_type":"objects"},key,opener)
    return [{"country":"Cameroon","domain":"QCL","year":2023,"rowCount":len(rows(data,"data",10000)),"status":"statistical_source_candidate"}]
def gbif(opener=None):
    d=request("api.gbif.org","/v1/occurrence/search",{"country":"CM","scientificName":"Manihot esculenta","limit":10},opener=opener)
    # No precise coordinates, media, observer identity or source text persisted.
    return [{"occurrenceKey":r.get("key"),"species":text(r.get("species")),"country":text(r.get("countryCode")),"licenseHint":text(r.get("license")),"datasetKey":text(r.get("datasetKey")),"status":"observation_candidate"} for r in rows(d,"results",10) if r.get("countryCode")=="CM" and r.get("key")]
def inaturalist(opener=None):
    d=request("api.inaturalist.org","/v1/observations",{"taxon_name":"Manihot esculenta","quality_grade":"research","license":"cc-by,cc0","per_page":10},opener=opener)
    # Global sample, not Cameroon-specific. Do not download photos or expose locations/users.
    return [{"observationId":r.get("id"),"taxon":text((r.get("taxon") or {}).get("name")),"licenseHint":text(r.get("license_code")),"status":"observation_candidate"} for r in rows(d,"results",10) if r.get("id") and r.get("license_code") in ("cc-by","cc0")]
def main():
    a=argparse.ArgumentParser();a.add_argument("--out",type=Path,required=True);a.add_argument("--archive",type=Path,required=True);x=a.parse_args()
    x.out.mkdir(parents=True,exist_ok=True);archive=load_archive(x.archive);seen=set(archive["records"]);status={};metadata=[]
    def run(name,fn):
        try:
            records=fn();state="sample_received" if records else "empty"
        except (Blocked,ValueError,KeyError,TypeError) as e:records=[];state="blocked:"+type(e).__name__+":"+str(e)[:120]
        atomic(x.out/(name+".json"),{"provider":name,"records":records,"status":state,"scientificValidation":False,"adviceAuthorized":False})
        status[name]={"status":state,"records":len(records)};return records
    # Stop the entire provider batch on first HTTP/rate/budget failure; no blind retry.
    openalex_stopped=False
    for domain,terms in DOMAINS.items():
        name="openalex-"+domain
        if openalex_stopped:
            status[name]={"status":"deferred_after_provider_block","records":0};continue
        metadata.extend(run(name,lambda t=terms:openalex(t[1][0])))
        if status[name]["status"].startswith("blocked:"):openalex_stopped=True
        time.sleep(1)
    for q,lang in (("manioc","fr"),("cassava","en"),("irrigation","fr"),("aquaculture","en")):
        run("agrovoc-"+q+"-"+lang,lambda q=q,l=lang:agrovoc(q,l));time.sleep(1)
    run("unpaywall",lambda:unpaywall("10.1371/journal.pone.0241228"))
    run("core",lambda:core("cassava Cameroon"))
    run("faostat",faostat);run("gbif",gbif);run("inaturalist",inaturalist)
    # Reuse the proven strict XML routes only; discovery URLs are never fetched automatically.
    try:
        r=recover(metadata,seen,4,attempt_cap=8);atomic(x.out/"openalex-recovered.json",r)
        status["openalex-recovered"]={"accepted":r["articles"],"target":4}
    except Exception as e:status["openalex-recovered"]={"accepted":0,"target":4,"status":"blocked:"+type(e).__name__}
    summary={"openalexFreeOnly":True,"openalexSearchRequestCap":6,"archiveArticles":archive["articles"],"archiveFragments":archive["fragments"],"providers":status,"scientificValidation":False,"adviceAuthorized":False,"paidRequestsAuthorized":False}
    atomic(x.out/"summary.json",summary);print(json.dumps(summary,ensure_ascii=False))
if __name__=="__main__":main()
