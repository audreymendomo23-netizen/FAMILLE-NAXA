from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    page=browser.new_page()
    page.goto("http://127.0.0.1:8080/")
    page.evaluate("""async()=>{
      const {openCanonicalCheckpointStore,emptyCheckpoint,appendCanonicalReceipt}=await import('/canonical-sync.mjs');
      const id=n=>'81000000-0000-4000-8000-'+String(n).padStart(12,'0'),scope={siteId:id(1),organizationId:id(2)},actor=id(9);
      const s=emptyCheckpoint(scope,actor),cmd={id:id(3),entityId:id(4),farmId:scope.siteId,kind:'plot.create',expectedVersion:0,payload:{name:'fixture',areaM2:1}};
      const r={...scope,eventId:cmd.id,revision:1,state:'acknowledged',paymentVerified:false,externalDeliveryVerified:false};
      const next=appendCanonicalReceipt(s,cmd,r),store=await openCanonicalCheckpointStore(scope,actor);
      if(!await store.save(0,next)||await store.save(0,next))throw Error('checkpoint CAS');
      store.close();
    }""")
    page.reload()
    page.evaluate("""async()=>{
      const {openCanonicalCheckpointStore}=await import('/canonical-sync.mjs');
      const id=n=>'81000000-0000-4000-8000-'+String(n).padStart(12,'0'),scope={siteId:id(1),organizationId:id(2)};
      const store=await openCanonicalCheckpointStore(scope,id(9)),other=await openCanonicalCheckpointStore(scope,id(8));
      const s=await store.load();if(s?.generation!==1||s.receipts.length!==1||await other.load()!==null)throw Error('persist and actor scope');
      store.close();other.close();
    }""")
    print("AGRICOLTE IndexedDB receipt persistence, actor scope and CAS PASS (synthetic receipt fixture)")
    browser.close()
