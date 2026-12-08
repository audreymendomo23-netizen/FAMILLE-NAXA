#!/usr/bin/env python3
"""Bulk 2 P1: search all missing labels and download review-only candidates, never publish."""
import hashlib,json,pathlib,re,runpy,sys,time,unicodedata,urllib.parse
ROOT=pathlib.Path(__file__).resolve().parents[2]
m=runpy.run_path(str(ROOT/"scripts/zipple/build-dining-reference.py"))
catalog=json.loads((ROOT/"apps/web/zipple/src/business/dining-reference-catalog.json").read_text())
plan=json.loads((ROOT/"docs/apps/zipple/R04_REMAINING_PHOTO_QUERIES_20261208.json").read_text())["queries"]
def norm(x):return re.sub(r"[^a-z0-9]+","",unicodedata.normalize("NFD",x).encode("ascii","ignore").decode().lower())
covered={norm(a) for r in catalog["references"] for a in r["aliases"]}
missing={l:g for g,labels in catalog["candidates"].items() for l in labels if norm(l) not in covered}
assert len(plan)==len({r["label"] for r in plan})==50
assert set(missing)<=set(r["label"] for r in plan)
shard=int(sys.argv[1]);assert 0<=shard<4
out=ROOT/"zipple-photo-bulk2-p1"/str(shard);out.mkdir(parents=True,exist_ok=True)
pack=out/"candidate-pack";pack.mkdir(exist_ok=True)
fetch=m["fetch"];fetch.__globals__["OUT"]=pack
report=[];records=[]
def save():
    (out/"report.json").write_text(json.dumps({"shard":shard,"results":report},ensure_ascii=False,indent=2))
    (pack/"index.json").write_text(json.dumps({"version":1,"references":records},ensure_ascii=False,indent=2))
def search(term):
    q=urllib.parse.urlencode({"action":"query","generator":"search","gsrsearch":term,"gsrnamespace":6,"gsrlimit":6,"prop":"imageinfo","iiprop":"url|extmetadata|mime","format":"json","formatversion":2})
    for attempt in range(2):
        try: return json.loads(m["get"]("https://commons.wikimedia.org/w/api.php?"+q,3000000))
        except Exception:
            if attempt:raise
            time.sleep(3)
for i,row in enumerate(plan):
    if i%4!=shard:continue
    label=row["label"]
    result={**row,"group":missing.get(label),"candidates":[],"downloaded":[],"errors":[]}
    if label not in missing:
        result["status"]="already-covered";report.append(result);save();continue
    seen=set()
    for term in row["terms"]:
        try:
            for page in search(term).get("query",{}).get("pages",[]):
                info=page.get("imageinfo",[{}])[0];meta=info.get("extmetadata",{})
                file=page.get("title","").removeprefix("File:")
                lic=m["clean"](meta.get("LicenseShortName",{}).get("value","")).upper().replace(" ","-").replace("CC-ZERO","CC0-1.0")
                if lic=="CC0":lic="CC0-1.0"
                author=m["clean"](meta.get("Artist",{}).get("value",""))
                if not file or file in seen or not author or info.get("mime") not in ("image/jpeg","image/png","image/webp"):continue
                seen.add(file)
                try:m["license_url"](lic)
                except ValueError:continue
                result["candidates"].append({"file":file,"author":author,"license":lic,"description":m["clean"](meta.get("ImageDescription",{}).get("value",""))[:400],"search":term,"source":"https://commons.wikimedia.org/wiki/File:"+urllib.parse.quote(file.replace(" ","_"),safe="")})
        except Exception as e:result["errors"].append({"search":term,"error":str(e)[:180]})
        time.sleep(.8)
    if row["policy"]=="candidate-only":
        # Metadata rank only for review queue, not a claim of identity or visual quality.
        def score(c):
            title=norm(c["file"])
            return (5 if norm(label) in title else 0)+sum(1 for word in re.findall(r"[a-z]{4,}",c["search"].lower()) if word in title)
        for n,entry in enumerate(sorted(result["candidates"],key=score,reverse=True)[:2]):
            item={"id":"p1-"+str(i).zfill(2)+"-"+str(n+1),"file":entry["file"],"author":entry["author"],"license":entry["license"],"aliases":[label]}
            try:
                record=fetch(item);records.append(record);result["downloaded"].append(record["id"])
            except Exception as e:result["errors"].append({"file":entry["file"],"error":str(e)[:180]})
            time.sleep(.8)
    result["status"]=("rights-review-required" if row["policy"]=="brand-rights-review" else "venue-specific-review" if row["policy"]=="venue-specific-review" else "downloaded-unreviewed" if result["downloaded"] else "no-download")
    report.append(result);save()
    print(label,result["status"],"candidates",len(result["candidates"]),"files",len(result["downloaded"]),flush=True)
assert len(report)==len([r for i,r in enumerate(plan) if i%4==shard])
print("SHARD_COMPLETE",shard,len(report),len(records),flush=True)
