"""Transform verified legacy content into typed data; never run or embed legacy HTML/JS."""
from html.parser import HTMLParser
from pathlib import Path
import json, re, shutil
root=Path(__file__).resolve().parents[1]
source=root.parent/"naxa-portal"/"dist"
routes=json.loads((source/"routes.json").read_text())
assert len(routes)==len(set(routes)) and len(routes)>=198, "baseline route loss"
def k(s): return json.dumps(s,ensure_ascii=False).replace("$",r"\$")
class Parser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.main=False; self.title=False; self.title_text=""; self.description=""
        self.lang="fr"; self.capture=None; self.buf=[]; self.blocks=[]; self.links=[]; self.href=None; self.label=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=="html": self.lang=a.get("lang","fr")
        if tag=="title": self.title=True
        if tag=="meta" and a.get("name")=="description": self.description=a.get("content","")
        if tag=="main": self.main=True
        if not self.main: return
        if tag in ("h1","h2","h3","h4","p","li","dt","dd","summary") and self.capture is None:
            self.capture=tag; self.buf=[]
        if tag=="a": self.href=a.get("href",""); self.label=[]
    def handle_data(self,data):
        if self.title: self.title_text+=data
        if self.main and self.capture: self.buf.append(data)
        if self.main and self.href is not None: self.label.append(data)
    def handle_endtag(self,tag):
        if tag=="title": self.title=False
        if self.main and tag==self.capture:
            t=" ".join(" ".join(self.buf).split())
            if t: self.blocks.append((tag,t))
            self.capture=None
        if self.main and tag=="a" and self.href is not None:
            label=" ".join(" ".join(self.label).split())
            if label and self.href.startswith("/") and not self.href.startswith("//") and self.href in route_set: self.links.append((label,self.href))
            self.href=None
        if tag=="main": self.main=False
route_set=set(routes)
pages=[]
for url in routes:
    f=source/(url.lstrip("/") if url.endswith(".html") else url.lstrip("/")+"index.html")
    parser=Parser(); parser.feed(f.read_text())
    assert parser.title_text and parser.blocks, f"missing content {url}"
    pages.append(dict(path=url,lang=parser.lang,title=parser.title_text.removesuffix(" | NAXA"),description=parser.description,blocks=list(dict.fromkeys(parser.blocks)),links=list(dict.fromkeys(parser.links))))
# Native product route plus Academy route for each supported language.
for lang,prefix,title,desc,guide in [
    ("fr","","AGRICOLTE","Accompagnement numérique des activités agricoles, diagnostic, connaissances scientifiques et expertise.","Guide AGRICOLTE"),
    ("en","/en","AGRICOLTE","Digital support for agriculture, diagnostics, scientific knowledge and expert advice.","AGRICOLTE guide"),
    ("ar","/ar","AGRICOLTE","دعم رقمي للأنشطة الزراعية والتشخيص والمعرفة العلمية والاستشارات المتخصصة.","دليل AGRICOLTE")]:
    pages.append(dict(path=prefix+"/solutions/agricolte/",lang=lang,title=title,description=desc,blocks=[("p",desc)],links=[(guide,prefix+"/academy/agricolte/")]))
    pages.append(dict(path=prefix+"/academy/agricolte/",lang=lang,title=guide,description=desc,blocks=[("p",desc)],links=[(title,prefix+"/solutions/agricolte/")]))
def page(p):
    blocks=", ".join("Block("+k(t)+", "+k(v)+")" for t,v in p["blocks"])
    links=", ".join("PageLink("+k(t)+", "+k(v)+")" for t,v in p["links"])
    return "PageData("+", ".join(k(p[x]) for x in ("path","lang","title","description"))+", listOf("+blocks+"), listOf("+links+"))"
out=["package portal","// Generated from the qualified baseline; do not edit."]
for i,p in enumerate(pages): out.append("private fun page"+str(i)+"() = "+page(p))
out.append("val pages: Map<String, PageData> by lazy { listOf("+", ".join("page"+str(i)+"()" for i in range(len(pages)))+").associateBy { it.path } }")
(root/"src/commonMain/kotlin/portal/GeneratedPages.kt").write_text("\n".join(out)+"\n")
(root/"build").mkdir(exist_ok=True)
(root/"build/route-manifest.json").write_text(json.dumps([{key:p[key] for key in ("path","lang","title","description")} for p in pages],ensure_ascii=False))
draw=root/"src/commonMain/composeResources/drawable"
draw.mkdir(parents=True,exist_ok=True)
for f in draw.iterdir():
    if f.is_file(): f.unlink()
for f in (source/"media/orbit").glob("*.webp"):
    shutil.copyfile(f,draw/("logo_"+f.stem.replace("-","_")+".webp"))
assets=json.loads((root.parent/"naxa-portal/media.json").read_text())["assets"]
for a in assets:
    if a["kind"]!="visual": continue
    src=source/a["file"]
    light=source/"media/light"/(a["id"]+".webp")
    if light.exists(): src=light
    shutil.copyfile(src,draw/("photo_"+a["id"].replace("-","_")+src.suffix))
display=json.loads((source/"media/display-manifest.json").read_text())["images"]
hero=source/display["institutional-hero"]["file"]
assert hero.is_file(), "Missing verified hero"
shutil.copyfile(hero,draw/("hero"+hero.suffix))
corporate=source/"media/naxa-logo.png"
assert corporate.is_file(), "Missing corporate mark"
shutil.copyfile(corporate,draw/"corporate.png")
capture_manifest=json.loads((source/"media/interface-capture-manifest.json").read_text())["images"]
import hashlib
for slug,cap in capture_manifest.items():
    src=source/cap["file"]
    assert cap["approved"] and hashlib.sha256(src.read_bytes()).hexdigest()==cap["sha256"], "Capture not verified"
    shutil.copyfile(src,draw/("capture_"+slug.replace("-","_")+".webp"))
assert len(list(draw.glob("logo_*.webp")))==15, "missing baseline logos"
print(f"Imported {len(routes)} baseline routes + 6 AGRICOLTE routes and {len(list(draw.iterdir()))} authentic assets.")
