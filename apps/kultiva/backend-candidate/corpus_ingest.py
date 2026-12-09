"""Bounded Europe PMC OA XML ingestion for research, no automatic agronomic advice.
Allow only explicit CC BY/CC0 article licenses, skip figures/tables/references.
Output contains attributed paragraphs, not a product recommendation."""
import argparse, hashlib, json, re, urllib.request, urllib.error, time, xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
SEEDS={"PMC5032846":"10.3389/fpls.2016.01419","PMC7775399":"10.3389/fpls.2020.590889"}
LICENSE=re.compile(r"^https?://creativecommons\.org/(?:licenses/by/(?:[234]\.0)|publicdomain/zero/1\.0)/?$")
XLINK="{http://www.w3.org/1999/xlink}href"
def extract(raw,pmcid,doi):
    if len(raw)>4_000_000 or b"<!ENTITY" in raw.upper(): raise ValueError("XML bound")
    root=ET.fromstring(raw); meta=root.find("./front/article-meta")
    if meta is None: raise ValueError("metadata")
    actual=[(x.text or "").strip() for x in meta.findall("article-id") if x.get("pub-id-type")=="doi"]
    if doi not in actual: raise ValueError("doi mismatch")
    ids=[(x.text or "").strip() for x in meta.findall("article-id") if x.get("pub-id-type") in ("pmc","pmcid")]
    if not any(v in (pmcid,pmcid[3:]) for v in ids): raise ValueError("pmc mismatch")
    licenses=meta.findall("./permissions/license")
    hrefs=[l.get(XLINK,"") for l in licenses]
    if not hrefs or not all(LICENSE.fullmatch(h) for h in hrefs): raise ValueError("rights unresolved")
    authors=[]
    for person in meta.findall("./contrib-group/contrib"):
        if person.get("contrib-type")=="author":
            name=" ".join("".join(person.findtext("name/"+n,"")).strip() for n in ("given-names","surname")).strip()
            if name: authors.append(name)
    title=" ".join("".join(meta.find("title-group/article-title").itertext()).split())
    if not title or not authors: raise ValueError("attribution")
    source={"pmcid":pmcid,"doi":doi,"url":"https://doi.org/"+doi,"title":title,"authors":authors,"license":hrefs[0],"sourceSha256":hashlib.sha256(raw).hexdigest()}
    chunks=[]
    def visit(section,heading):
        for child in section:
            tag=child.tag
            if tag=="title": heading=" ".join("".join(child.itertext()).split())
            elif tag=="sec": visit(child,heading)
            elif tag=="p":
                # Exclude inline figures/tables and externally attributed quotes.
                if any(x.tag in ("fig","table-wrap","disp-quote","boxed-text","supplementary-material","media") for x in child.iter()): continue
                text=" ".join("".join(child.itertext()).split())
                if 40<=len(text)<=8000:
                    for start in range(0,len(text),1200):
                        part=text[start:start+1200]
                        if len(part)>=40: chunks.append({"id":pmcid+"-"+str(len(chunks)+1),"section":heading,"text":part,"source":source,"scientificValidation":False})
    body=root.find("body")
    if body is None: raise ValueError("body")
    visit(body,"Body")
    if not chunks or len(chunks)>1000: raise ValueError("chunks")
    return chunks
def fetch_article(pmcid,doi,opener=urllib.request.urlopen):
    urls=[
      "https://www.ebi.ac.uk/europepmc/webservices/rest/"+pmcid+"/fullTextXML",
      "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pmc&id="+pmcid[3:]+"&retmode=xml"
    ]
    errors=[]
    for url in urls:
        try:
            req=urllib.request.Request(url,headers={"User-Agent":"AGRICOLTE-research-corpus/1","Accept":"application/xml,text/xml"})
            with opener(req,timeout=45) as r: raw=r.read(4_000_001)
            # NCBI efetch may wrap the single article in pmc-articleset.
            if len(raw)>4_000_000 or b"<!ENTITY" in raw.upper(): raise ValueError("XML bound")
            root=ET.fromstring(raw)
            if root.tag in ("pmc-articleset","article-set"):
                articles=root.findall("article")
                if len(articles)!=1: raise ValueError("article count")
                data=ET.tostring(articles[0],encoding="utf-8")
            else: data=raw
            chunks=extract(data,pmcid,doi)
            for chunk in chunks:
                chunk["source"]["retrievalUrl"]=url
                chunk["source"]["retrievalSha256"]=hashlib.sha256(raw).hexdigest()
            return chunks
        except (OSError,ValueError,ET.ParseError,AttributeError) as exc:
            errors.append(type(exc).__name__)
    raise RuntimeError(pmcid+" retrieval rejected: "+",".join(errors))
def build(out):
    result=[]; failures=[]
    with ThreadPoolExecutor(max_workers=2) as pool:
        futures={pmcid:pool.submit(fetch_article,pmcid,doi) for pmcid,doi in SEEDS.items()}
        for pmcid,future in futures.items():
            try: result.extend(future.result())
            except Exception as exc: failures.append({"pmcid":pmcid,"reason":str(exc)})
    count=len({x["source"]["pmcid"] for x in result})
    out.write_text(json.dumps({"schema":1,"articles":count,"requestedArticles":len(SEEDS),"failures":failures,"chunks":result},ensure_ascii=False),encoding="utf8")
    print(json.dumps({"articles":count,"requestedArticles":len(SEEDS),"chunks":len(result),"failures":failures,"sha256":hashlib.sha256(out.read_bytes()).hexdigest(),"scienceValidated":False}))
    if failures: raise RuntimeError("Incomplete corpus; no false green")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--out",type=Path,required=True);build(p.parse_args().out)
