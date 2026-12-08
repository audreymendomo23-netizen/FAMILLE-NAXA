#!/usr/bin/env python3
"""Isolated photo acquisition and discovery. No source tree writes, no auto-approval."""
import json, pathlib, runpy, shutil, sys, time, urllib.parse, unicodedata, re
root=pathlib.Path(__file__).resolve().parents[2]
mod=runpy.run_path(str(root/"scripts/zipple/build-dining-reference.py"))
catalog=json.loads((root/"apps/web/zipple/src/business/dining-reference-catalog.json").read_text())
staged=json.loads((root/"docs/apps/zipple/R04_PHOTO_CANDIDATES_20261208.json").read_text())["references"]
out=root/"zipple-photo-review"
out.mkdir(exist_ok=True)
def norm(s):return re.sub(r"[^a-z0-9]+","",unicodedata.normalize("NFD",s).encode("ascii","ignore").decode().lower())
covered={norm(a) for r in catalog["references"] for a in r["aliases"]}
missing=[{"group":group,"label":label} for group,labels in catalog["candidates"].items() for label in labels if norm(label) not in covered]
if sys.argv[1]=="acquire":
    pack=out/"candidate-pack";pack.mkdir(exist_ok=True)
    fetch=mod["fetch"];fetch.__globals__["OUT"]=pack
    records=[];errors=[]
    for entry in staged:
        try:
            records.append(fetch(entry));print("OK",entry["id"],flush=True)
        except Exception as exc:
            errors.append({"id":entry["id"],"error":str(exc)[:180]});print("SKIP",entry["id"],flush=True)
        time.sleep(.7)
    (pack/"index.json").write_text(json.dumps({"version":1,"references":records},ensure_ascii=False,indent=2))
    (pack/"audit.json").write_text(json.dumps({"requested":len(staged),"downloaded":len(records),"errors":errors},ensure_ascii=False,indent=2))
    if errors:sys.exit(1)
elif sys.argv[1]=="discover":
    report=[]
    for item in missing:
        try:
            q=urllib.parse.urlencode({"action":"query","generator":"search","gsrsearch":item["label"],"gsrnamespace":6,"gsrlimit":4,"prop":"imageinfo","iiprop":"url|extmetadata|mime","format":"json","formatversion":2})
            data=json.loads(mod["get"]("https://commons.wikimedia.org/w/api.php?"+q,2000000))
            choices=[]
            for p in data.get("query",{}).get("pages",[]):
                info=p.get("imageinfo",[{}])[0];meta=info.get("extmetadata",{})
                lic=mod["clean"](meta.get("LicenseShortName",{}).get("value","")).upper().replace(" ","-").replace("CC-ZERO","CC0-1.0")
                if lic=="CC0":lic="CC0-1.0"
                author=mod["clean"](meta.get("Artist",{}).get("value",""))
                if info.get("mime") not in ("image/jpeg","image/png","image/webp") or not author:continue
                try:mod["license_url"](lic)
                except ValueError:continue
                choices.append({"file":p["title"],"author":author,"license":lic,"description":mod["clean"](meta.get("ImageDescription",{}).get("value",""))[:400]})
            report.append({**item,"status":"manual-review-required","candidates":choices})
        except Exception as exc:report.append({**item,"status":"search-error","error":str(exc)[:160],"candidates":[]})
        time.sleep(.6)
        (out/"discovery.json").write_text(json.dumps({"missing":len(missing),"results":report},ensure_ascii=False,indent=2))
else:raise ValueError("mode")
