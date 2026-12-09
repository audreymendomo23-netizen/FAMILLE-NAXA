"""Offline candidate model evaluation. Requires separately reviewed local safetensors and independent image manifest.
No download, no remote code, no clinical/agronomic activation."""
import argparse, hashlib, json, math
from pathlib import Path
def sha(path): return hashlib.sha256(path.read_bytes()).hexdigest()
def evaluate(rows,threshold=.85):
    if not rows or not 0<threshold<1: raise ValueError("evaluation")
    for r in rows:
        if not isinstance(r["expected"],str) or not isinstance(r["predicted"],str) or not math.isfinite(r["confidence"]) or not 0<=r["confidence"]<=1: raise ValueError("row")
    labels=sorted({r["expected"] for r in rows if r["expected"]!="unknown"})
    pred=[r["predicted"] if r["confidence"]>=threshold else "unknown" for r in rows]
    f1=[]
    for label in labels:
        tp=sum(p==label and r["expected"]==label for p,r in zip(pred,rows))
        fp=sum(p==label and r["expected"]!=label for p,r in zip(pred,rows))
        fn=sum(p!=label and r["expected"]==label for p,r in zip(pred,rows))
        f1.append(2*tp/(2*tp+fp+fn) if 2*tp+fp+fn else 0)
    unknown=sum(r["expected"]=="unknown" for r in rows)
    # Top-1 calibration, not post-threshold calibration.
    ece=0
    for i in range(10):
        group=[r for r in rows if min(9,int(r["confidence"]*10))==i]
        if group: ece+=len(group)/len(rows)*abs(sum(r["predicted"]==r["expected"] for r in group)/len(group)-sum(r["confidence"] for r in group)/len(group))
    return {"count":len(rows),"macroF1":sum(f1)/len(f1) if f1 else None,"calibrationError":ece,"abstentionRate":pred.count("unknown")/len(rows),"unknownRecall":sum(p=="unknown" and r["expected"]=="unknown" for p,r in zip(pred,rows))/unknown if unknown else None,"scientificValidation":False,"inferenceEnabled":False}
def run(model,manifest,artifact_sha):
    import torch
    from PIL import Image
    from transformers import AutoImageProcessor, AutoModelForImageClassification
    weights=model/"model.safetensors"
    if sha(weights)!=artifact_sha: raise ValueError("artifact hash")
    records=json.loads(manifest.read_text()); root=manifest.parent.resolve()
    if not isinstance(records,list) or not 1<=len(records)<=10000: raise ValueError("manifest size")
    proc=AutoImageProcessor.from_pretrained(model,local_files_only=True,trust_remote_code=False)
    net=AutoModelForImageClassification.from_pretrained(model,local_files_only=True,trust_remote_code=False,use_safetensors=True).eval()
    labels=set(net.config.id2label.values()); rows=[]; seen=set()
    for r in records:
        img=(root/r["path"]).resolve()
        if not img.is_relative_to(root) or not img.is_file() or img.stat().st_size>8*1024*1024 or r["expected"] not in labels|{"unknown"} or r.get("independentHoldout") is not True or not r.get("rightsReference"): raise ValueError("manifest row")
        digest=sha(img)
        if digest!=r["sha256"] or digest in seen: raise ValueError("image hash")
        seen.add(digest)
        with Image.open(img) as im:
            if im.width*im.height>20_000_000: raise ValueError("image size")
            inputs=proc(images=im.convert("RGB"),return_tensors="pt")
        with torch.inference_mode(): scores=net(**inputs).logits.softmax(-1)[0]; confidence,index=scores.max(0)
        rows.append({"expected":r["expected"],"predicted":net.config.id2label[int(index)],"confidence":float(confidence)})
    return {**evaluate(rows),"artifactSha256":artifact_sha,"manifestSha256":sha(manifest),"independenceDeclaredNotVerified":True}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--model",type=Path,required=True);p.add_argument("--manifest",type=Path,required=True);p.add_argument("--sha256",required=True);a=p.parse_args();print(json.dumps(run(a.model,a.manifest,a.sha256),indent=2))
