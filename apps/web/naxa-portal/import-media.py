"""One-time verified Wikimedia photo import. Never used at runtime or normal build."""
from pathlib import Path
import hashlib, json, urllib.request, io
from PIL import Image, ImageOps
root=Path(__file__).resolve().parent
source="https://commons.wikimedia.org/wiki/File:BONABERI_NEW_BRIDGE.jpg"
url="https://upload.wikimedia.org/wikipedia/commons/b/b8/BONABERI_NEW_BRIDGE.jpg"
expected="2ced21a8e152012e95075f38f96a1ec05bc10d25"
req=urllib.request.Request(url,headers={"User-Agent":"NAXA-Portal-Media-Import/1.0 (https://github.com/audreymendomo23-netizen/FAMILLE-NAXA)"})
with urllib.request.urlopen(req,timeout=45) as r:
    if not r.geturl().startswith("https://upload.wikimedia.org/"): raise RuntimeError("Unexpected source")
    raw=r.read(10_000_001)
assert hashlib.sha1(raw).hexdigest()==expected, "Original differs from published checksum"
im=Image.open(io.BytesIO(raw))
assert im.size==(4000,2250) and im.format=="JPEG"
im=ImageOps.exif_transpose(im).convert("RGB")
master=root/"media-masters"; master.mkdir(exist_ok=True)
# Keep a local high resolution master without camera metadata; no generated or retouched content.
im.save(master/"wouri-4000.jpg",quality=96,subsampling=0)
out=root/"media";out.mkdir(exist_ok=True)
variants=[]
for w in (480,768,1280,1920,2560,3840):
    resized=im.resize((w,round(im.height*w/im.width)),Image.Resampling.LANCZOS)
    for ext,fmt,q in (("webp","WEBP",82),("jpg","JPEG",84)):
        if ext=="jpg" and w!=1280: continue
        name=f"wouri-{w}.{ext}"; p=out/name
        resized.save(p,format=fmt,quality=q)
        variants.append({"file":"media/"+name,"width":resized.width,"height":resized.height,"sha256":hashlib.sha256(p.read_bytes()).hexdigest()})
manifest=json.loads((root/"media.json").read_text())
asset={"id":"hero","source":source,"credit":"Pont du Wouri, Douala — Blaizo 237 (2021). Redimensionnement et compression.","alt":"Le pont du Wouri à Douala, éclairé de nuit","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","rightsVerified":True,"originalSha1":expected,"master":"media-masters/wouri-4000.jpg","variants":variants}
manifest["assets"]=[a for a in manifest["assets"] if a["id"]!="hero"]+[asset]
(root/"media.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n")
print("Verified original SHA-1; 4000 x 2250; local derivatives:",len(variants))
