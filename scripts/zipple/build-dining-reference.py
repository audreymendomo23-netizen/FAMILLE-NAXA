#!/usr/bin/env python3
"""ZIPPLE reference photographs. Explicit allowlist, metadata audit, offline-sized local pack.
No scraping of restaurant sites; no automatic use of arbitrary search results."""
import json, pathlib, urllib.request, urllib.parse, hashlib, io, time, sys, re, html
from PIL import Image, ImageOps
ROOT=pathlib.Path(__file__).resolve().parents[2]
CAT=ROOT/"apps/web/zipple/src/business/dining-reference-catalog.json"
OUT=ROOT/"apps/web/zipple/public/zipple-dining"
AGENT="ZIPPLE-DiningReference/1.0 (https://naxa.cm; commercial CC media attribution)"
def get(url,limit):
    p=urllib.parse.urlparse(url)
    if p.scheme!="https" or p.hostname not in ("commons.wikimedia.org","upload.wikimedia.org","thumb.wikimedia.org"): raise ValueError("unapproved source")
    req=urllib.request.Request(url,headers={"User-Agent":AGENT,"Accept":"*/*"})
    with urllib.request.urlopen(req,timeout=25) as r:
        final=urllib.parse.urlparse(r.geturl())
        if final.scheme!="https" or final.hostname not in ("commons.wikimedia.org","upload.wikimedia.org","thumb.wikimedia.org"): raise ValueError("unapproved redirect")
        data=r.read(limit+1)
    if len(data)>limit: raise ValueError("response limit")
    return data
def clean(s): return html.unescape(re.sub(r"<[^>]*>","",s)).strip()
def license_url(v):
    if v=="CC0-1.0":return "https://creativecommons.org/publicdomain/zero/1.0/"
    m=re.fullmatch(r"CC-BY(-SA)?-(3.0|4.0|2.0)",v)
    if not m: raise ValueError("license")
    return "https://creativecommons.org/licenses/"+("by-sa" if m.group(1) else "by")+"/"+m.group(2)+"/"
def fetch(entry):
    query=urllib.parse.urlencode({"action":"query","titles":"File:"+entry["file"],"prop":"imageinfo","iiprop":"url|extmetadata|mime|sha1","iiurlwidth":960,"format":"json","formatversion":2})
    page=json.loads(get("https://commons.wikimedia.org/w/api.php?"+query,512000))["query"]["pages"][0]
    info=page["imageinfo"][0]; meta=info["extmetadata"]
    lic=clean(meta.get("LicenseShortName",{}).get("value","")).upper().replace(" ","-"); lic=lic.replace("CC-ZERO","CC0-1.0")
    if lic=="CC0":lic="CC0-1.0"
    author=clean(meta.get("Artist",{}).get("value",""))
    if lic!=entry["license"] or entry["author"].casefold() not in author.casefold(): raise ValueError("license or author changed")
    if info["mime"] not in ("image/jpeg","image/png","image/webp"):raise ValueError("not a photo")
    source=info.get("thumburl") or info["url"];raw=get(source,12_000_000)
    Image.MAX_IMAGE_PIXELS=45_000_000
    with Image.open(io.BytesIO(raw)) as image:
        image=ImageOps.exif_transpose(image).convert("RGB"); image.thumbnail((960,960),Image.Resampling.LANCZOS)
        buf=io.BytesIO(); image.save(buf,format="WEBP",quality=82,method=6); data=buf.getvalue()
    if len(data)>350000:raise ValueError("asset budget")
    name=entry["id"]+"-"+hashlib.sha256(data).hexdigest()[:16]+".webp"
    (OUT/name).write_bytes(data)
    return {**entry,"path":"/zipple-dining/"+name,"source":"https://commons.wikimedia.org/wiki/File:"+urllib.parse.quote(entry["file"].replace(" ","_"),safe=""),"license_url":license_url(lic),"modifications":"Redimensionnement et conversion WebP / resized and converted to WebP","sha256":hashlib.sha256(data).hexdigest(),"bytes":len(data)}
def main():
    OUT.mkdir(parents=True,exist_ok=True)
    catalog=json.loads(CAT.read_text()); records=[]; errors=[]
    for entry in catalog["references"]:
        try: records.append(fetch(entry));print("OK",entry["id"],flush=True)
        except Exception as exc:errors.append({"id":entry["id"],"error":str(exc)[:180]});print("SKIP",entry["id"],str(exc)[:180],flush=True)
        time.sleep(.5)
    (OUT/"index.json").write_text(json.dumps({"version":1,"references":records},ensure_ascii=False))
    (OUT/"audit.json").write_text(json.dumps({"requested":len(catalog["references"]),"downloaded":len(records),"errors":errors},ensure_ascii=False,indent=2))
    if "--strict" in sys.argv and errors:sys.exit(1)
if __name__=="__main__":main()
