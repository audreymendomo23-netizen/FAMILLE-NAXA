from pathlib import Path
source=Path(__file__).with_name("browser_e2e.py").read_text()
assert source.count("    browser.close()")==1
exec(compile(source.replace("    browser.close()", '''    page.get_by_role("link",name="Assistant").click()
    def section(title):
        d=page.locator("details").filter(has=page.locator("summary").get_by_text(title,exact=True))
        if not d.evaluate("(el)=>el.open"):
            d.locator("summary").click()
        return d
    def form(title):
        return page.locator("form").filter(has=page.get_by_role("heading",name=title,exact=True))
    def fill(f,fields):
        for label,value in fields.items():
            x=f.get_by_label(label,exact=True)
            if isinstance(value,tuple):
                x.select_option(value[0])
            else:
                x.fill(value)
        f.get_by_role("button",name="Enregistrer").click()
    section("Startup Coach — Mon projet agricole")
    fill(form("Créer mon projet"),{"Objectif":"Projet E2E","Région":"Centre","Budget FCFA":"0","Filière envisagée":"Maïs"})
    expect(page.get_by_text("0/12 étapes déclarées · Orientation")).to_be_visible()
    section("Laboratoire et simulation 360°")
    fill(form("Créer un essai"),{"Nom de l’essai":"Essai E2E","Hypothèse":"Comparer deux hypothèses"})
    expect(page.get_by_role("heading",name="Essai E2E")).to_be_visible()
    fill(form("Définir le protocole"),{"Témoin":"A","Variante":"B"})
    expect(form("Exécuter une simulation")).to_be_visible()
    common={"Récolte hypothétique (g)":"100000","Perte (100 = 1 %)":"2000","Prix FCFA/kg":"500","Coût FCFA":"20000"}
    fill(form("Exécuter une simulation"),common)
    expect(page.get_by_text("control · 80000 g · 20000 FCFA simulés")).to_be_visible()
    fill(form("Exécuter une simulation"),{**common,"Bras":("variant",),"Perte (100 = 1 %)":"1000"})
    expect(page.get_by_text("Écart moyen variante / témoin : 5000 FCFA simulés, sans validation scientifique.")).to_be_visible()
    fill(form("Clôturer l’essai"),{"Conclusion":"Simulation seulement"})
    expect(page.get_by_text("closed · culture · Comparer deux hypothèses")).to_be_visible()
    section("Doctor — Suivi sanitaire")
    fill(form("Ouvrir un dossier sanitaire"),{"Plante ou sujet":"Sujet E2E","Symptômes":"Observation fictive"})
    expect(page.get_by_role("heading",name="Sujet E2E")).to_be_visible()
    fill(form("Consigner le suivi"),{"Type":("followup",),"Intensité 0–5":"4","Note ou action":"Contrôle fictif"})
    expect(page.get_by_text("Aggravation ou intensité élevée déclarée : solliciter un spécialiste qualifié.")).to_be_visible()
    page.reload()
    section("Laboratoire et simulation 360°")
    expect(page.get_by_text("closed · culture · Comparer deux hypothèses")).to_be_visible()
    section("Doctor — Suivi sanitaire")
    expect(page.get_by_role("heading",name="Sujet E2E")).to_be_visible()
    section("Library et documentaire")
    expect(page.get_by_role("link",name="Identification des maladies et ravageurs du manioc — IITA / CGIAR")).to_be_visible()
    section("Doctor — Suivi sanitaire")
    fill(form("Planifier une action de suivi"),{"Référence":"Observation à prévoir"})
    expect(page.get_by_text("observe ·",exact=False)).to_be_visible()
    fill(form("Terminer cette action"),{"Référence":"Contrôle déclaré"})
    expect(page.get_by_text("completed_declared",exact=False)).to_be_visible()
    print("AGRICOLTE Studio advanced offline persistence: PASS")
    browser.close()'''),__file__,"exec"))
