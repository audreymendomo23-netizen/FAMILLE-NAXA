from playwright.sync_api import sync_playwright,expect
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    ctx=browser.new_context(viewport={"width":360,"height":800},reduced_motion="reduce")
    page=ctx.new_page()
    page.goto("http://127.0.0.1:8080/")
    expect(page.get_by_role("link",name="Aujourd’hui")).to_be_visible()
    page.evaluate("navigator.serviceWorker.ready")
    page.reload()
    page.wait_for_function("!!navigator.serviceWorker.controller")
    page.get_by_role("combobox",name="Langue").select_option("en")
    expect(page.get_by_role("link",name="Today")).to_be_visible()
    assert page.locator("html").get_attribute("lang")=="en"
    page.reload()
    expect(page.get_by_role("link",name="Today")).to_be_visible()
    page.get_by_role("combobox",name="Language").select_option("fr")
    page.locator(".skip").focus()
    page.keyboard.press("Enter")
    assert page.evaluate("document.activeElement.id")=="main"
    for width in (360,768,1200):
        page.set_viewport_size({"width":width,"height":800})
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    ctx.set_offline(True)
    page.reload()
    expect(page.get_by_role("link",name="Aujourd’hui")).to_be_visible()
    page.get_by_role("combobox",name="Langue").select_option("en")
    expect(page.get_by_role("link",name="Today")).to_be_visible()
    print("AGRICOLTE CL01 shell language persistence, keyboard skip, 360/768/1200px and offline PASS")
    browser.close()
