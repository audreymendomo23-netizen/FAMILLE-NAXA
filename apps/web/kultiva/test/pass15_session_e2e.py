from playwright.sync_api import sync_playwright,expect
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    page=browser.new_page()
    page.goto("http://127.0.0.1:8080/#assistant")
    expect(page.get_by_text("Aucun fournisseur d’identité raccordé. Le carnet reste local.")).to_be_visible()
    page.evaluate("""async()=>{
      const {connectCandidateSession}=await import('/app.mjs');
      const id=n=>'81000000-0000-4000-8000-'+String(n).padStart(12,'0'),scope={siteId:id(1),organizationId:id(2)};
      connectCandidateSession({base:location.origin,scope,getToken:async()=> 'fixture',fetcher:async()=>({ok:true,status:200,text:async()=>JSON.stringify({...scope,actorId:id(3),role:'field',roleVersion:1,active:true})})});
    }""")
    page.get_by_role("button",name="Vérifier la session").click()
    expect(page.get_by_text("Session vérifiée · Agent terrain · rapprochement complet réservé à l’administrateur")).to_be_visible()
    expect(page.get_by_role("button",name="Préparer la synchronisation")).to_be_disabled()
    expect(page.get_by_role("button",name="Gérer les accès")).to_be_disabled()
    page.reload()
    expect(page.get_by_text("Aucun fournisseur d’identité raccordé. Le carnet reste local.")).to_be_visible()
    print("AGRICOLTE Web session UI fail-closed and nonpersisted session PASS (mock transport)")
    browser.close()
