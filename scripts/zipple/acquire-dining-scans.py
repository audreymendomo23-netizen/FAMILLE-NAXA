#!/usr/bin/env python3
"""Acquire exact CC0 photogrammetry assets into an isolated review pack.
Never promote automatically. No untrusted executable content is extracted or run.
"""
import hashlib,io,json,math,pathlib,struct,time,urllib.parse,urllib.request,zipfile
from PIL import Image,ImageOps
ROOT=pathlib.Path(__file__).resolve().parents[2]
OUT=ROOT/"zipple-scan-review";OUT.mkdir(exist_ok=True)
ASSETS={"3DPastry001":["Croissant"],"3DApple002":["Pomme"],"3DMango001":["Mangue"],"3DLemon001":["Citron"]}
HOSTS={"ambientcg.com","www.ambientcg.com","acg-download.struffelproductions.com","acg-media.struffelproductions.com"}
def fetch(url,limit):
    def check(u):
        p=urllib.parse.urlparse(u)
        if p.scheme!="https" or p.hostname not in HOSTS or p.username or p.password:raise ValueError("unapproved URL")
    check(url)
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"ZIPPLE-ScanReview/1.0 (naxa.cm)"}),timeout=60) as r:
        check(r.geturl());data=r.read(limit+1)
    if len(data)>limit:raise ValueError("download budget")
    return data
def convert_obj(raw):
    pos=[];uv=[];faces=[]
    def idx(s,size):
        i=int(s);i=i-1 if i>0 else size+i
        if not 0<=i<size:raise ValueError("OBJ index")
        return i
    for line in raw.decode("utf-8-sig").splitlines():
        p=line.split()
        if not p:continue
        if p[0]=="v":
            v=tuple(map(float,p[1:4]));assert len(v)==3 and all(math.isfinite(x) for x in v);pos.append(v)
        elif p[0]=="vt":
            v=tuple(map(float,p[1:3]));assert len(v)==2 and all(math.isfinite(x) for x in v);uv.append(v)
        elif p[0]=="f":
            f=[]
            for key in p[1:]:
                x=key.split("/");f.append((idx(x[0],len(pos)),idx(x[1],len(uv))))
            if len(f)<3 or len(f)>8:raise ValueError("unsupported face")
            faces.extend((f[0],f[i],f[i+1]) for i in range(1,len(f)-1))
    if not 100<=len(faces)<=20000 or not pos:raise ValueError("triangle budget")
    lo=[min(p[i] for p in pos) for i in range(3)];hi=[max(p[i] for p in pos) for i in range(3)]
    span=max(hi[i]-lo[i] for i in range(3))
    if not math.isfinite(span) or span<=0:raise ValueError("bounds")
    # Keep source axes (review orientation before promotion), normalize horizontal center and ground.
    center=[(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2]
    data=bytearray()
    for f in faces:
        for pi,ti in f:
            xyz=[(pos[pi][i]-center[i])/span for i in range(3)]
            st=uv[ti]
            if any(x<-.0001 or x>1.0001 for x in st):raise ValueError("UV outside atlas")
            data.extend(struct.pack("<5h",*(round(x*32767) for x in xyz),*(round(max(0,min(1,x))*32767) for x in st)))
    assert len(data)==len(faces)*30
    return bytes(data),len(faces),[round((hi[i]-lo[i])/span,5) for i in range(3)]
def sha(b):return hashlib.sha256(b).hexdigest()
report=[]
for asset,aliases in ASSETS.items():
    rec={"asset":asset,"aliases":aliases,"source":"https://ambientcg.com/view?id="+asset,"author":"ambientCG","license":"CC0-1.0","license_url":"https://creativecommons.org/publicdomain/zero/1.0/","status":"review-only"}
    try:
        url="https://ambientcg.com/get?file="+asset+"_LQ-1K-JPG.zip"
        data=fetch(url,25_000_000);rec["source_archive_sha256"]=sha(data)
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            files=[x for x in z.infolist() if not x.is_dir()]
            if len(files)>100 or sum(x.file_size for x in files)>100_000_000:raise ValueError("archive budget")
            obj=[x for x in files if x.filename.lower().endswith(".obj")]
            col=[x for x in files if x.filename.lower().endswith((".jpg",".jpeg")) and ("color" in pathlib.PurePosixPath(x.filename).stem.lower() or "albedo" in pathlib.PurePosixPath(x.filename).stem.lower())]
            if len(obj)!=1 or len(col)!=1:raise ValueError("unique OBJ and color atlas required")
            mesh,tri,bounds=convert_obj(z.read(obj[0]))
            with Image.open(io.BytesIO(z.read(col[0]))) as image:
                image=ImageOps.exif_transpose(image).convert("RGB");image.thumbnail((768,768),Image.Resampling.LANCZOS)
                b=io.BytesIO();image.save(b,"WEBP",quality=85,method=6);texture=b.getvalue()
            if len(texture)>350000:raise ValueError("texture budget")
        meshname=asset+"-"+sha(mesh)[:16]+".mesh";texname=asset+"-"+sha(texture)[:16]+".webp"
        (OUT/meshname).write_bytes(mesh);(OUT/texname).write_bytes(texture)
        rec.update(mesh=meshname,mesh_sha256=sha(mesh),mesh_bytes=len(mesh),texture=texname,texture_sha256=sha(texture),texture_bytes=len(texture),triangles=tri,bounds=bounds,format="zipple-i16-xyzuv-le-v1",modifications="Normalized OBJ positions, quantized UVs, 768px WebP color atlas; source orientation preserved")
    except Exception as e:rec.update(status="acquisition-error",error=str(e)[:250])
    report.append(rec);(OUT/"review.json").write_text(json.dumps({"published":0,"candidates":report},ensure_ascii=False,indent=2))
    print(asset,rec["status"],rec.get("triangles"),rec.get("error",""),flush=True);time.sleep(1)
if not any(r["status"]=="review-only" for r in report):raise SystemExit("no review assets acquired")
