from pathlib import Path
from html import escape
import json
root=Path(__file__).resolve().parents[1]
dist=root/"build/dist/wasmJs/productionExecutable"
routes=json.loads((root/"build/route-manifest.json").read_text())
shell=(dist/"index.html").read_text()
assert "/naxaPortal.js" in shell
for p in routes:
    url=p["path"]
    path=dist/(url.lstrip("/") if url.endswith(".html") else url.lstrip("/")+"index.html")
    path.parent.mkdir(parents=True,exist_ok=True)
    html=shell.replace('lang="fr"','lang="'+escape(p["lang"],quote=True)+'"'+(' dir="rtl"' if p["lang"]=="ar" else ''))
    html=html.replace("<title>NAXA — Solutions numériques</title>","<title>"+escape(p["title"])+" | NAXA</title>")
    html=html.replace('content="Découvrez les solutions NAXA."','content="'+escape(p["description"],quote=True)+'"')
    path.write_text(html)
(dist/"routes.json").write_text(json.dumps([p["path"] for p in routes]))
(dist/"robots.txt").write_text("User-agent: *\nDisallow: /\n")
(dist/"_headers").write_text("/*\n  X-Robots-Tag: noindex, nofollow\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: DENY\n")
print("Packaged",len(routes),"direct route entry points; preview only")
