"""Research-only bounded download and actual inference on synthetic negatives.
No weight redistribution, field metric or automatic admission."""
import json, hashlib, urllib.request, tempfile
from pathlib import Path
from PIL import Image
from vision_eval import run
ROOT=Path(__file__).parent
C=json.loads((ROOT/"vision-candidate.json").read_text())
BASE="https://huggingface.co/"+C["candidate"]+"/resolve/"+C["revision"]+"/"
def fetch(name,dest,cap):
    req=urllib.request.Request(BASE+name,headers={"User-Agent":"AGRICOLTE-research-smoke/1"})
    with urllib.request.urlopen(req,timeout=30) as r:
        raw=r.read(cap+1)
    if not raw or len(raw)>cap: raise ValueError("download bound")
    dest.write_bytes(raw)
with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp); model=root/"model";model.mkdir()
    for f,cap in [("config.json",100000),("preprocessor_config.json",100000),("model.safetensors",20_000_000)]: fetch(f,model/f,cap)
    if hashlib.sha256((model/"model.safetensors").read_bytes()).hexdigest()!=C["expectedArtifactSha256"]: raise ValueError("model integrity")
    rows=[]
    for i,rgb in enumerate([(0,0,0),(255,255,255),(0,0,255)]):
        p=root/f"negative-{i}.png"; Image.new("RGB",(224,224),rgb).save(p)
        rows.append({"path":p.name,"sha256":hashlib.sha256(p.read_bytes()).hexdigest(),"expected":"unknown","independentHoldout":True,"rightsReference":"synthetic solid color generated for smoke only"})
    manifest=root/"manifest.json";manifest.write_text(json.dumps(rows))
    result=run(model,manifest,C["expectedArtifactSha256"])
    assert result["count"]==3 and result["inferenceEnabled"] is False
    print(json.dumps({**result,"testType":"synthetic negative smoke only","candidate":C["candidate"],"revision":C["revision"],"fieldEvaluation":False,"licenseApproval":False}))
