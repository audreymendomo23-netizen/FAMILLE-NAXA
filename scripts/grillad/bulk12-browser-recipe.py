#!/usr/bin/env python3
"""Full-source browser qualification of GrillaD's static design targets.
Never treats browser checks as native, linguistic or independent certification.
Run from repository root: python scripts/grillad/bulk12-browser-recipe.py
Requires playwright and Chromium. No credentials, transactions or external requests.
"""
import argparse, itertools, json, pathlib, re, sys, collections, time
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2]
MOCK=ROOT/"docs/grillad/mockups"
BASE={"bulk12-commercial.html":16,"bulk12-pilotage-secondary.html":34,"bulk12-commercial-complements.html":43,"bulk12-secondary-complements.html":75,"bulk12-transverse-complements.html":40}
SIZES=("normal","compact","landscape")
ROLES=("owner","manager","solo","seller","fine")
SELLER={"G01","G02","G04","G11","G12","G16","G17","G18"}
MANAGER={f"G{i:02}" for i in range(1,19)}
OWNER={f"G{i:02}" for i in range(1,24)}
def allowed(id,role):
    g=id[:3]
    if g.startswith("A"):
        return role in ("owner","solo") if g=="A08" else role!="fine" or g in {"A01","A02","A03","A04","A05","A06"}
    return g in (OWNER if role=="owner" else OWNER-{"G13","G21"} if role=="solo" else MANAGER if role=="manager" else SELLER if role=="seller" else set())
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--out",default="grillad-bulk12-browser-report")
    args=ap.parse_args()
    out=pathlib.Path(args.out); out.mkdir(parents=True,exist_ok=True)
    counts=collections.Counter(); failures=[]; by_rule=collections.Counter(); failure_samples=[]
    def check(ok,rule,case,details=None):
        counts["assertions"]+=1; counts["pass" if ok else "fail"]+=1
        if not ok:
            by_rule[rule]+=1
            failures.append({"rule":rule,"case":case,"details":details})
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--no-sandbox"])
        page=browser.new_page(viewport={"width":1440,"height":1000},device_scale_factor=1)
        page.route(re.compile(r"^https?://"),lambda route:route.abort())
        errors=[];page.on("pageerror",lambda exc:errors.append(str(exc)))
        def load(name):
            errors.clear();page.goto((MOCK/name).as_uri(),wait_until="load")
        def finish(name):
            check(not errors,"javascript",name,list(errors))
        def layout():
            return page.locator(".plate").evaluate_all("""ps=>ps.map(p=>{const ph=p.querySelector('.phone'),body=ph.querySelector('.body'),dock=ph.querySelector('.actiondock,.dock'),nav=ph.querySelector('.nav'),gate=ph.querySelector('.auditgate'),r=ph.getBoundingClientRect();const visible=e=>!!e&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().height>0;const dr=dock?.getBoundingClientRect();const br=body?.getBoundingClientRect();return {id:p.id,gate:ph.dataset.gate||'visible',gateVisible:visible(gate),bodyVisible:visible(body),bodyH:br?.height||0,bodyOverflow:body?body.scrollWidth-body.clientWidth:0,navVisible:visible(nav),navN:nav?.children.length||0,navLast:nav?.lastElementChild?.textContent||'',dock:!!dock,dockVisible:visible(dock),dockH:dock?.firstElementChild?.getBoundingClientRect().height||0,dockInside:!!dr&&dr.top>=r.top-1&&dr.bottom<=r.bottom+1&&dr.left>=r.left-1&&dr.right<=r.right+1,phoneW:r.width,phoneH:r.height}})""")
        def geometry(d,case,expected=True):
            check((d["gate"]=="visible")==expected,"role_gate",case,d)
            if not expected:
                check(d["gateVisible"] and not d["bodyVisible"] and not d["dockVisible"] and not d["navVisible"],"hidden_content",case,d);return
            check(d["bodyVisible"] and d["bodyH"]>0,"body_visible",case,d)
            check(d["bodyOverflow"]<=1,"body_horizontal",case,d)
            if d["dock"]:
                check(d["dockVisible"] and d["dockH"]>=55.5 and d["dockInside"],"action_dock",case,d)
            if d["navVisible"]:
                check(d["navN"]==4,"four_tabs",case,d)
        all_ids=[]
        for name,n in BASE.items():
            load(name); ids=page.locator(".plate").evaluate_all("ps=>ps.map(p=>p.id)")
            all_ids.extend(ids);check(len(ids)==n and len(set(ids))==n,"plate_count",name,ids)
            for size,theme,large,role,motion in itertools.product(SIZES,(False,True),(False,True),ROLES,("normal","reduced")):
                page.evaluate("""a=>{const [size,theme,large,role,motion]=a;document.body.classList.toggle('dark',theme);for(const [id,value] of Object.entries({auditViewport:size,auditText:large?'large':'normal',auditRole:role,auditMotion:motion})){const e=document.getElementById(id);e.value=value;e.dispatchEvent(new Event('change'));}}""",[size,theme,large,role,motion])
                for d in layout():
                    case=f"{name}:{d['id']}:{size}:{theme}:{large}:{role}:{motion}"; counts["base_cases"]+=1
                    exp=allowed(d["id"],role);geometry(d,case,exp)
                    if exp and d["navVisible"] and role=="seller":check("Équipe" in d["navLast"],"seller_tab",case,d)
            finish(name)
        check(len(all_ids)==208 and len(set(all_ids))==208,"base_registry_unique","all")
        # 40 supplemental targets, three explicit states, six viewport/text/theme variants.
        load("bulk12-b11-acceptance.html")
        check(page.locator(".plate").count()==40,"plate_count","B11")
        for size,theme,large,state in itertools.product(SIZES,(False,True),(False,True),("normal","error","recovery")):
            page.evaluate("""a=>{const [size,theme,large,state]=a;document.body.classList.toggle('dark',theme);document.body.classList.toggle('large',large);document.getElementById('size').value=size;document.getElementById('size').dispatchEvent(new Event('change'));document.getElementById('state').value=state;document.getElementById('state').dispatchEvent(new Event('change'));}""",[size,theme,large,state])
            states=page.locator(".plate").evaluate_all("""ps=>ps.map(p=>[p.id,[...p.querySelectorAll('.status.normal,.status.error,.status.recovery')].filter(e=>getComputedStyle(e).display!=='none').map(e=>e.className)])""")
            for d in layout():
                case=f"B11:{d['id']}:{size}:{theme}:{large}:{state}";counts["b11_cases"]+=1;geometry(d,case)
            for id,visible in states:check(len(visible)==1 and state in visible[0].split(),"b11_state",f"{id}:{size}:{theme}:{large}:{state}",visible)
        finish("B11")
        # Five families, three intentions each. Real local WebPs must load.
        load("bulk12-family-studio.html");check(page.locator(".plate").count()==15,"plate_count","families")
        assets=page.locator("img").evaluate_all("es=>es.map(e=>({src:e.getAttribute('src'),ok:e.complete&&e.naturalWidth>0&&e.naturalHeight>0}))")
        for a in assets:check(a["ok"],"photo_load",a["src"],a)
        for size,theme,large,photo,motion in itertools.product(("standard","compact","landscape"),(False,True),(False,True),(False,True),(False,True)):
            page.evaluate("""a=>{const [size,theme,large,photo,motion]=a;for(const [k,v] of Object.entries({dark:theme,large:large,'no-photo':!photo,reduced:motion}))document.body.classList.toggle(k,v);const s=document.getElementById('size');s.value=size;s.dispatchEvent(new Event('change'));}""",[size,theme,large,photo,motion])
            for d in layout():
                counts["family_cases"]+=1;geometry(d,f"family:{d['id']}:{size}:{theme}:{large}:{photo}:{motion}")
            visible=page.locator("img").evaluate_all("es=>es.map(e=>getComputedStyle(e).display!=='none')")
            check(all(v==photo for v in visible),"photo_toggle",f"{size}:{theme}:{large}:{photo}:{motion}",visible)
        finish("family")
        # Nine commercial profile previews, three languages, two modes/themes/text sizes.
        load("bulk12-profile-language-studio.html")
        for profile,lang,mode,theme,large in itertools.product(range(9),("fr","en","ff"),("normal","solo"),(False,True),(False,True)):
            page.evaluate("""a=>{const [p,l,m,t,g]=a;document.body.classList.toggle('dark',t);document.body.classList.toggle('large',g);for(const [id,value] of Object.entries({profile:String(p),lang:l,mode:m})){const e=document.getElementById(id);e.value=value;e.dispatchEvent(new Event('change'));}}""",[profile,lang,mode,theme,large])
            case=f"profile:{profile}:{lang}:{mode}:{theme}:{large}";counts["profile_cases"]+=1
            actual=page.locator("#preview").evaluate("""e=>({n:e.querySelectorAll('.nav>div').length,menu:e.querySelectorAll('.menu>div').length,overflow:e.scrollWidth-e.clientWidth,text:e.textContent})""")
            unqualified=profile in (4,5,7,8)
            check(actual["n"]==(0 if unqualified else 4),"profile_gate",case,actual)
            check(actual["overflow"]<=1,"profile_horizontal",case,actual)
            if unqualified:check(actual["menu"]==0,"profile_no_drawer",case,actual)
        finish("profiles")
        # Storyboards: use actual buttons, check step state and reduced-motion setting.
        load("bulk12-motion-storyboards.html");check(page.locator(".card").count()==6,"storyboard_count","motion")
        for reduced in (False,True):
            if reduced:page.locator("#reduced").click()
            for i in range(6):
                card=page.locator(".card").nth(i)
                for button,step in (("Rejouer","0"),("Suivant","1"),("Suivant","2"),("Suivant","2"),("Précédent","1"),("Rejouer","0")):
                    card.get_by_role("button",name=button,exact=True).click()
                    counts["motion_cases"]+=1;check(card.locator(".stage").get_attribute("data-step")==step,"motion_step",f"{i}:{reduced}:{button}:{step}")
                if reduced:check(page.locator("#reduced").get_attribute("aria-pressed")=="true","motion_reduced",str(i))
        finish("motion")
        # 32 historical SVG files, actual browser parsing and non-empty geometry.
        svgs=sorted((MOCK/"liquid-access").glob("*.svg"))+sorted((MOCK/"critical-states").glob("*.svg"))
        check(len(svgs)==32,"historical_count","historical",len(svgs))
        for svg in svgs:
            errors.clear();page.goto(svg.as_uri(),wait_until="load");counts["svg_cases"]+=1
            m=page.locator("svg").first.evaluate("e=>({w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height,n:e.querySelectorAll('*').length})")
            check(m["w"]>0 and m["h"]>0 and m["n"]>0,"historical_svg",svg.name,m);finish(svg.name)
        browser.close()
    report={"counts":dict(counts),"failure_by_rule":dict(by_rule),"failures":failures,"scope":"Browser geometry and interaction only; no native, linguistic, photographic-commercial or independent approval."}
    (out/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2))
    print(json.dumps({k:v for k,v in report.items() if k!="failures"},ensure_ascii=False,indent=2))
    for f in failures[:20]:print(json.dumps(f,ensure_ascii=False))
    return 1 if failures else 0
if __name__=="__main__":sys.exit(main())
