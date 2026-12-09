from pathlib import Path
source=Path(__file__).with_name("browser_e2e.py").read_text()
assert source.count("    browser.close()")==1
exec(compile(source.replace("    browser.close()", '''    page.get_by_role("link",name="Assistant").click()
    panel=page.locator("details").filter(has=page.locator("summary").get_by_text("Library et documentaire",exact=True))
    panel.locator("summary").click()
    question=panel.locator("section").filter(has=page.get_by_role("heading",name="Avant de démarrer un cycle, que faut-il consigner ?",exact=True))
    form=question.locator("form").filter(has=page.get_by_role("heading",name="Répondre au quiz",exact=True))
    # Select the innermost section, which owns this specific question.
    form.last.get_by_label("Réponse",exact=True).select_option("0")
    form.last.get_by_role("button",name="Enregistrer").click()
    expect(panel.get_by_text("Dernière réponse correcte.",exact=True)).to_be_visible()
    page.reload()
    panel=page.locator("details").filter(has=page.locator("summary").get_by_text("Library et documentaire",exact=True))
    panel.locator("summary").click()
    expect(panel.get_by_text("Dernière réponse correcte.",exact=True)).to_be_visible()
    print("AGRICOLTE Academy offline PASS")
    browser.close()'''),__file__,"exec"))
