# Browser fixture: no live data claimed. Real IndexedDB shortlist persists offline.
from pathlib import Path
source=Path(__file__).with_name("browser_e2e.py").read_text()
assert source.count("    browser.close()")==1
exec(compile(source.replace("    browser.close()", '''    ctx.set_offline(False)
    calls=[]
    listing_id="12345678-1234-1234-1234-123456789012"
    def relay(route):
        calls.append(route.request.post_data_json)
        route.fulfill(json={"rows":[{"id":listing_id,"title":"Terrain fixture","city":"Douala","rent":20000,"revision":1,"property_type":"terrain"}],"has_more":False,"next_offset":None,"source":"loyable","status":"public_search","agriculturalSuitabilityVerified":False})
    page.route("**/land-search",relay)
    section=page.locator("details").filter(has=page.locator("summary").get_by_text("Pilotage des huit parcours et recherche LOYABLE",exact=True))
    section.locator("summary").click()
    section.get_by_label("Ville de recherche LOYABLE",exact=True).fill("Douala")
    section.get_by_role("button",name="Rechercher terrains LOYABLE · Ferme E2E",exact=True).click()
    expect(section.get_by_text("Recherche non disponible ou non autorisée. Vous pouvez ouvrir LOYABLE directement.",exact=True)).to_be_visible()
    assert not calls
    section.get_by_label("Autoriser cette recherche publique (ville et budget uniquement)",exact=True).check()
    section.get_by_role("button",name="Rechercher terrains LOYABLE · Ferme E2E",exact=True).click()
    expect(section.get_by_text("Terrain fixture · Douala · loyer déclaré 20000 FCFA",exact=True)).to_be_visible()
    assert len(calls)==1 and calls[0]=={"city":"Douala","maxRent":None,"offset":0,"consent":True}
    section.get_by_role("button",name="Retenir ce terrain · Ferme E2E",exact=True).click()
    section.get_by_label("Date de pilotage",exact=True).fill("2026-12-11")
    section.get_by_label("Référence de pilotage",exact=True).fill("LAND-SOURCE-E2E")
    section.get_by_label("Confirmer le pilotage",exact=True).check()
    section.get_by_role("button",name="Retenir une annonce LOYABLE · Ferme E2E",exact=True).click()
    expect(section.get_by_role("link",name="Douala · "+listing_id+" · non vérifiée")).to_be_visible()
    ctx.set_offline(True)
    page.reload()
    section=page.locator("details").filter(has=page.locator("summary").get_by_text("Pilotage des huit parcours et recherche LOYABLE",exact=True))
    if not section.evaluate("(el)=>el.open"):section.locator("summary").click()
    expect(section.get_by_role("link",name="Douala · "+listing_id+" · non vérifiée")).to_be_visible()
    assert len(calls)==1
    print("AGRICOLTE consented land search browser fixture and offline import PASS")
    browser.close()'''),__file__,"exec"))
