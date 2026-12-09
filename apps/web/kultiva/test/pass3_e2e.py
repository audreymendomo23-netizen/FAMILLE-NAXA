from pathlib import Path
source=Path(__file__).with_name("browser_e2e.py").read_text()
assert source.count("    browser.close()")==1
exec(compile(source.replace("    browser.close()", '''    import json
    page.get_by_role("link",name="Assistant").click()
    panel=page.locator("details").filter(has=page.locator("summary").get_by_text("Library et documentaire",exact=True))
    panel.locator("summary").click()
    form=panel.locator("form").filter(has=page.get_by_role("heading",name="Importer un lot de tutoriels",exact=True))
    refs=[{"url":"https://youtu.be/abcdefghijk","title":"Tutoriel E2E A","topic":"Maïs","publisher":"Fixture"},{"url":"https://youtu.be/12345678901","title":"Tutoriel E2E B","topic":"Maïs","publisher":"Fixture"}]
    form.get_by_label("JSON de références (200 maximum)").fill(json.dumps(refs))
    form.get_by_label("Confirmer les liens proposés").select_option("yes")
    form.get_by_role("button",name="Enregistrer").click()
    expect(panel.get_by_role("heading",name="Tutoriel E2E A",exact=True)).to_be_visible()
    expect(panel.get_by_role("heading",name="Tutoriel E2E B",exact=True)).to_be_visible()
    page.reload()
    panel=page.locator("details").filter(has=page.locator("summary").get_by_text("Library et documentaire",exact=True))
    panel.locator("summary").click()
    expect(panel.get_by_role("heading",name="Tutoriel E2E A",exact=True)).to_be_visible()
    expect(panel.get_by_role("heading",name="Tutoriel E2E B",exact=True)).to_be_visible()
    print("AGRICOLTE bulk library offline PASS")
    browser.close()'''),__file__,"exec"))
