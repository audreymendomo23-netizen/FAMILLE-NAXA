"""Derive transparent startup PNGs without redrawing the official artwork."""
from pathlib import Path
import hashlib, sys
from PIL import Image
from shutil import copyfile

def blob_sha(path):
    b=path.read_bytes()
    return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()

brand=Path(sys.argv[1])
source=Path("apps/web/zipple/public/zipple-logo.jpg")
assert blob_sha(brand)=="35bcabde901a60c7e92f44e9003fb22a1e722007", "NAXA artwork changed"
assert blob_sha(source)=="77ca18018d39d38030b16610d3d54acfff9c12cf", "ZIPPLE artwork changed"
with Image.open(brand) as img:
    assert img.format=="PNG" and img.mode=="RGBA"
    assert img.getchannel("A").getextrema()==(0,255)
web=Path("apps/web/zipple/public")
native=Path("apps/android/zipple/src/main/res/drawable-nodpi")
# The original ZIPPLE JPEG has a near-white neutral matte. Preserve the
# coloured interior exactly, remove only the near-white matte and soften edges.
im=Image.open(source).convert("RGB")
pixels=[]
for r,g,b in im.getdata():
    lo=min(r,g,b); spread=max(r,g,b)-lo
    if lo>=240 and spread<=18:
        pixels.append((0,0,0,0))
    elif lo>=215 and spread<=30:
        a=max(0,min(255,round(255*(240-lo)/25)))
        pixels.append((r,g,b,a))
    else:
        pixels.append((r,g,b,255))
out=Image.new("RGBA",im.size)
out.putdata(pixels)
bbox=out.getbbox()
assert bbox and 500 <= bbox[2]-bbox[0] <= 1200 and 500 <= bbox[3]-bbox[1] <= 1100, "Unexpected matte bounds"
cropped=out.crop(bbox)
padded=Image.new("RGBA",(cropped.width+24,cropped.height+24))
padded.paste(cropped,(12,12))
assert padded.getchannel("A").getextrema()==(0,255)
copyfile(brand,web/"naxa-startup-brand.png")
copyfile(brand,native/"naxa_startup_brand.png")
padded.save(web/"zipple-startup-logo.png",optimize=True)
copyfile(web/"zipple-startup-logo.png",native/"zipple_startup_logo.png")
for p in [web/"naxa-startup-brand.png",web/"zipple-startup-logo.png",native/"naxa_startup_brand.png",native/"zipple_startup_logo.png"]:
    with Image.open(p) as logo:
        assert logo.format=="PNG" and logo.mode=="RGBA" and logo.getchannel("A").getextrema()==(0,255)
    print(p,hashlib.sha256(p.read_bytes()).hexdigest())
