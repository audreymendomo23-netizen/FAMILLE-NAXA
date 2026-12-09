from playwright.sync_api import sync_playwright,expect
import json
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    ctx=browser.new_context(accept_downloads=True)
    page=ctx.new_page();page.goto("http://127.0.0.1:8080/")
    page.evaluate("navigator.serviceWorker.ready");page.reload()
    page.wait_for_function("!!navigator.serviceWorker.controller")
    ctx.set_offline(True)
    # Seed only synthetic test operations using the actual shared reducers and IndexedDB.
    page.evaluate("""async()=>{
      const {initial}=await import('/farm.mjs');const {reduceLocal,verifyLocalSnapshot}=await import('/local-recovery.mjs');
      let s=initial();const c=(id,kind,entityId,payload)=>({id,kind,farmId:'f',entityId,payload,expectedVersion:0});
      const add=x=>{const r=reduceLocal(s,x);if(!r.ok)throw Error(r.reason);s=r.state};
      add(c('f1','farm.create','f',{name:'Ferme offline 100',structure:'individual'}));add(c('p1','plot.create','p',{name:'P',areaM2:100}));add(c('c1','cycle.create','c',{plotId:'p',crop:'Maïs',start:'2026-12-01'}));
      for(let i=0;i<97;i++)add(c('e'+i,'event.record','e'+i,{cycleId:'c',type:'observation',note:'Observation '+i,date:'2026-12-02'}));
      if(!verifyLocalSnapshot(s)||s.outbox.length!==100)throw Error('replay');
      const db=await new Promise((ok,no)=>{const r=indexedDB.open('kultiva-demo',1);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
      await new Promise((ok,no)=>{const tx=db.transaction('state','readwrite');tx.objectStore('state').put(s,'agriculture');tx.oncomplete=ok;tx.onerror=()=>no(tx.error)});db.close();
    }""")
    page.reload();page.get_by_role("link",name="Assistant").click()
    expect(page.get_by_text("100 événements locaux · synchronisation distante indisponible")).to_be_visible()
    with page.expect_download() as download: page.get_by_role("button",name="Exporter une sauvegarde vérifiée").click()
    with open(download.value.path(),encoding="utf-8") as f: data=json.load(f)
    assert data["format"]=="agricolte-local-backup-v1" and len(data["agriculture"]["outbox"])==100 and data["remoteConfirmed"] is False
    page.close();page=ctx.new_page();page.goto("http://127.0.0.1:8080/#assistant")
    expect(page.get_by_text("100 événements locaux · synchronisation distante indisponible")).to_be_visible()
    print("AGRICOLTE CL01 100 synthetic offline operations, new tab persistence and verified export PASS")
    # A populated notebook refuses restoration; no overwrite.
    page.get_by_label("Fichier de sauvegarde locale").set_input_files(download.value.path())
    page.get_by_role("button",name="Restaurer dans un carnet vide").click()
    expect(page.locator("#status")).to_have_text("Restauration refusée : carnet non vide ou sauvegarde invalide.")
    expect(page.get_by_text("100 événements locaux · synchronisation distante indisponible")).to_be_visible()
    fresh=browser.new_context()
    restored=fresh.new_page();restored.goto("http://127.0.0.1:8080/#assistant")
    restored.get_by_label("Fichier de sauvegarde locale").set_input_files(download.value.path())
    restored.get_by_role("button",name="Restaurer dans un carnet vide").click()
    expect(restored.locator("#status")).to_have_text("Carnet local restauré, aucune confirmation distante.")
    expect(restored.get_by_role("button",name="Exporter une sauvegarde vérifiée")).to_be_enabled()
    expect(restored.get_by_role("button",name="Restaurer dans un carnet vide")).to_be_enabled()
    restored.reload()
    expect(restored.get_by_text("100 événements locaux · synchronisation distante indisponible")).to_be_visible()
    print("AGRICOLTE CL01 verified backup restoration in empty notebook and refusal of overwrite PASS")
    browser.close()
