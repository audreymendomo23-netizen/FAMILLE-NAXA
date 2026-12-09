from pathlib import Path
source=Path(__file__).with_name("browser_e2e.py").read_text()
assert source.count("    browser.close()")==1
exec(compile(source.replace("    browser.close()", '''    def panel(title):
        d=page.locator("details").filter(has=page.locator("summary").get_by_text(title,exact=True))
        if not d.evaluate("(el)=>el.open"):
            d.locator("summary").click()
        return d
    def form(title):
        return page.locator("form").filter(has=page.get_by_role("heading",name=title,exact=True))
    panel("Production et mesures terrain")
    f=form("Ouvrir une pépinière")
    f.get_by_label("Culture",exact=True).fill("Maïs")
    f.get_by_label("Lot de semences").fill("SEM-E2E")
    f.get_by_label("Plants disponibles").fill("100")
    f.get_by_role("button",name="Enregistrer").click()
    expect(page.get_by_text("Maïs · 100 plants restants")).to_be_visible()
    f=form("Transférer des plants")
    f.get_by_label("Plants transférés").fill("40")
    f.get_by_label("Référence",exact=True).fill("TRANS-E2E")
    f.get_by_role("button",name="Enregistrer").click()
    expect(page.get_by_text("Maïs · 60 plants restants")).to_be_visible()
    f=form("Consigner une irrigation")
    f.get_by_label("Eau apportée (ml)").fill("2500")
    f.get_by_label("Référence",exact=True).fill("EAU-E2E")
    f.get_by_role("button",name="Enregistrer").click()
    expect(page.get_by_text("2500 ml déclarés",exact=False)).to_be_visible()
    page.reload()
    panel("Production et mesures terrain")
    expect(page.get_by_text("Maïs · 60 plants restants")).to_be_visible()
    expect(page.get_by_text("2500 ml déclarés",exact=False)).to_be_visible()
    print("AGRICOLTE field offline: PASS")
    browser.close()'''),__file__,"exec"))
