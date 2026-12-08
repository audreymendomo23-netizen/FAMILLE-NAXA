// Real Chromium, isolated in-memory demo only. No hosted API or actual financial operation.
import assert from "node:assert/strict";
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {chromium} from "playwright";
import {qualifyDashboards} from "./refonte-dashboard-interactive.test.mjs";
const base="http://127.0.0.1:4173";
const browser=await chromium.launch({headless:true,args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
await mkdir("zipple-browser-proof",{recursive:true});
const perf=[];
async function qualifyScene(page,view,label){
 if(label==="chef"||label==="salad"){
  const other=page.locator(".zp-dining-display").getByRole("region",{name:"Vue immersive"});
  await other.getByRole("button",{name:"Explorer en 3D",exact:true}).click();
  await other.locator("canvas[data-render-ready=true]").waitFor();
  await view.getByRole("button",{name:"Explorer en 3D",exact:true}).click();
  assert.equal(await other.locator("canvas").count(),0,"previous scene must release its context");
 }else await view.getByRole("button",{name:"Explorer en 3D",exact:true}).click();
 const canvas=view.locator("canvas[data-render-ready=true]");await canvas.waitFor();await page.waitForFunction(()=>!!document.querySelector("canvas[data-frame-count]"));
 const sample=()=>canvas.evaluate(c=>({width:c.width,height:c.height,frame:Number(c.dataset.frameCount),cacheBytes:Number(c.dataset.gpuGeometryBytes),uploads:Number(c.dataset.gpuUploads),drawCalls:Number(c.dataset.drawCalls),cpuMs:Number(c.dataset.cpuRenderMs)}));
 let prev=await sample();const samples=[];
 for(let i=0;i<5;i++){await view.getByRole("button",{name:"Tourner à droite"}).click();await page.waitForFunction(frame=>Number(document.querySelector("canvas[data-frame-count]")?.dataset.frameCount)>frame,prev.frame);prev=await sample();samples.push(prev)}
 assert.ok(samples.every(s=>s.width<=720&&s.height<=475&&s.cacheBytes<=16*1024*1024&&s.drawCalls>0&&Number.isFinite(s.cpuMs)));assert.equal(samples.at(-1).uploads,0,label+" steady-state rotation geometry uploads");assert.equal(await page.locator("canvas.zp-scene-canvas").count(),1);
 perf.push({label,viewport:412,backend:"Chromium SwiftShader",samples});await page.screenshot({path:"zipple-browser-proof/perf-"+label+".png",fullPage:true});
 await view.getByRole("button",{name:"Vue photo",exact:true}).click();assert.equal(await view.locator("canvas").count(),0);
}
try{
 for(const width of [320,360,412,768,1024,1440]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:"reduce",serviceWorkers:"block"});
  try{
   const external=[];
   await context.route("**/*",route=>{
    if(new URL(route.request().url()).origin===base)return route.continue();
    external.push(route.request().url());return route.abort();
   });
   const page=await context.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
   await page.goto(base+"/#demo=table");
   await page.getByRole("button",{name:"Voir la carte",exact:true}).click();
   if(width===412){const download=page.waitForEvent("download");await page.getByRole("button",{name:"Télécharger la carte PDF",exact:true}).click();const file=await download;const p=await file.path();assert.equal((await readFile(p)).subarray(0,5).toString(),"%PDF-");assert.match(file.suggestedFilename(),/\.pdf$/);await file.saveAs("zipple-browser-proof/carte-demo.pdf");}
   const experiences=page.getByRole("group",{name:"Expériences de la carte"});
   if(width===412){const pack=await page.request.get(base+"/assets/dining-reference/index.json");assert.equal(pack.status(),200);const index=await pack.json();const approved=JSON.parse(await readFile("apps/web/zipple/src/business/dining-reference-catalog.json","utf8"));assert.equal(index.references.length,approved.references.length,"photo pack missing approved references");assert.ok(index.references.length>=83);assert.equal(new Set(index.references.map(r=>r.id)).size,index.references.length);assert.deepEqual(index.references.map(r=>r.id).sort(),approved.references.map(r=>r.id).sort());for(const row of index.references){const photo=await page.request.get(base+row.path);assert.equal(photo.status(),200);const data=await photo.body();assert.equal(data.subarray(0,4).toString(),"RIFF");assert.equal(data.subarray(8,12).toString(),"WEBP");assert.equal(data.length,row.bytes);assert.equal(createHash("sha256").update(data).digest("hex"),row.sha256);assert.ok(row.bytes>0&&row.bytes<=350000);assert.ok(row.author&&row.source?.startsWith("https://commons.wikimedia.org/wiki/File:")&&row.license_url?.startsWith("https://creativecommons.org/"));const original=approved.references.find(r=>r.id===row.id);assert.deepEqual(row.aliases,original.aliases);const dimensions=await page.evaluate(async path=>{const response=await fetch(path);const image=await createImageBitmap(await response.blob());const size=[image.width,image.height];image.close();return size},row.path);assert.ok(dimensions.every(n=>n>0&&n<=960),row.id+" image dimensions");}const norm=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"");const mapped=new Map();for(const row of index.references)for(const a of row.aliases){const key=norm(a);assert.ok(!mapped.has(key)||mapped.get(key)===row.id,"ambiguous label "+a);mapped.set(key,row.id)}const coverage=Object.entries(approved.candidates).map(([group,labels])=>({group,total:labels.length,covered:labels.filter(l=>mapped.has(norm(l))).length,missing:labels.filter(l=>!mapped.has(norm(l)))}));assert.equal(coverage.reduce((n,r)=>n+r.total,0),115);assert.ok(coverage.reduce((n,r)=>n+r.covered,0)>=86);await writeFile("zipple-browser-proof/photo-coverage.json",JSON.stringify({photos:index.references.length,bytes:index.references.reduce((n,r)=>n+r.bytes,0),coverage},null,2));}
   await experiences.getByRole("button",{name:/Comptoir virtuel/}).click();
   const drink=page.getByRole("spinbutton",{name:/Jus de gingembre/});
   await drink.fill("1");
   await page.getByRole("group",{name:"Espaces boissons"}).getByRole("button",{name:"Bar à jus",exact:true}).click();assert.equal(await drink.inputValue(),"1");await page.screenshot({path:"zipple-browser-proof/juice-"+width+".png",fullPage:true});if(width===412)await qualifyScene(page,page.locator(".zp-dining-display").getByRole("region",{name:"Vue immersive"}),"bar-jus");
   await experiences.getByRole("button",{name:/Snack Builder · Grillades/}).click();assert.equal(await page.getByRole("spinbutton",{name:/Poisson braisé/}).count(),1);assert.equal(await page.getByRole("spinbutton",{name:/Ndolé/}).count(),0);await page.screenshot({path:"zipple-browser-proof/grill-"+width+".png",fullPage:true});if(width===412)await qualifyScene(page,page.locator(".zp-dining-display").getByRole("region",{name:"Vue immersive"}),"grill");
   await experiences.getByRole("button",{name:/Salad Builder/}).click();
   const saladCounter=page.locator('[data-counter="salad"]');
   assert.equal(await saladCounter.getByRole("button",{name:"Augmenter la quantité : Salade de fruits",exact:true}).isDisabled(),true);
   await saladCounter.getByRole("button",{name:"Augmenter la quantité : Salade à composer",exact:true}).click();
   const saladStudio=page.getByRole("region",{name:"Composer Salade à composer",exact:true});
   const saladOptions=saladStudio.locator(".zp-studio-options");
   assert.equal(await saladOptions.getByRole("button",{name:/Avocat/}).isDisabled(),true);
   await saladOptions.getByRole("button",{name:/Laitue/}).click();
   await saladOptions.getByRole("button",{name:/Tomate/}).click();
   await saladOptions.getByRole("button",{name:/Œuf/}).click();
   await saladOptions.getByRole("button",{name:/Vinaigrette/}).click();
   assert.match((await page.locator(".zp-guest-total").innerText()).replace(/\s/g,""),/3400FCFA/);
   await saladStudio.getByRole("button",{name:"Retirer Tomate",exact:true}).click();
   assert.match((await page.locator(".zp-guest-total").innerText()).replace(/\s/g,""),/3200FCFA/);
   if(width===412)await qualifyScene(page,saladStudio.getByRole("region",{name:"Vue immersive"}),"salad");
   if(width===412){const view=saladStudio.getByRole("region",{name:"Vue immersive"});await view.getByRole("button",{name:"Explorer en 3D",exact:true}).click();await view.locator("canvas[data-render-ready=true]").waitFor();const before=await view.locator("canvas").screenshot();await view.getByRole("button",{name:"Tourner à droite"}).click();await page.waitForTimeout(100);assert.notDeepEqual(before,await view.locator("canvas").screenshot());await page.screenshot({path:"zipple-browser-proof/salad-bowl-412.png",fullPage:true});}
   await saladCounter.getByRole("button",{name:"Diminuer la quantité : Salade à composer",exact:true}).click();
   await experiences.getByRole("button",{name:/Atelier du chef/}).click();
   const meal=page.getByRole("spinbutton",{name:/Assiette à composer/});
   await meal.fill("2");
   const studio=page.getByRole("region",{name:"Composer Assiette à composer"});
   await studio.getByRole("button",{name:/Plantains/}).click();
   await studio.getByRole("button",{name:/Sauce maison/}).click();
   assert.equal(await studio.getByRole("button",{name:/Frites/}).isDisabled(),true);
   const workbench=studio.getByLabel("Dressage de l’assiette",{exact:true});
   assert.equal(await workbench.locator("progress").getAttribute("value"),"1");
   await workbench.getByRole("button",{name:"Retirer Sauce maison",exact:true}).click();
   assert.match((await page.locator(".zp-guest-total").innerText()).replace(/\s/g,""),/9000FCFA/);
   await studio.locator(".zp-studio-options").getByRole("button",{name:/Sauce maison/}).click();
   await workbench.getByRole("button",{name:"Inspecter",exact:true}).click();assert.equal(await workbench.locator(".zp-chef-plate-grid").count(),0);
   await workbench.getByRole("button",{name:"Composer",exact:true}).click();assert.equal(await workbench.locator(".zp-chef-plate-grid").count(),1);

   if(width===412)await qualifyScene(page,studio.getByRole("region",{name:"Vue immersive"}),"chef");
   if(width===412){const immersive=studio.getByRole("region",{name:"Vue immersive"});await immersive.getByRole("button",{name:"Explorer en 3D",exact:true}).click();await immersive.locator("canvas[data-render-ready=true]").waitFor();const canvas=immersive.locator("canvas");const scanManifest=await page.request.get(base+"/assets/dining-scans/index.json");assert.ok(scanManifest.ok(),"approved scan pack required");{const pack=await scanManifest.json();assert.equal(pack.scans.length,4);await studio.locator(".zp-studio-options").getByRole("button",{name:/Croissant/}).click();await canvas.locator("xpath=..").locator('canvas[data-scan-count="1"]').waitFor();await immersive.getByText("Sources des scans 3D réels",{exact:true}).waitFor();await page.screenshot({path:"zipple-browser-proof/studio-photogrammetry-412.png",fullPage:true});await workbench.getByRole("button",{name:"Retirer Croissant",exact:true}).click();await immersive.locator('canvas[data-scan-count="0"][data-render-ready=true]').waitFor();}const initial=await canvas.screenshot();await immersive.getByRole("button",{name:"Tourner à droite"}).click();await page.waitForTimeout(100);const rotated=await canvas.screenshot();assert.notDeepEqual(initial,rotated,"rotation must change rendered pixels");assert.ok(await canvas.evaluate(c=>c.width<=720));await page.screenshot({path:"zipple-browser-proof/studio-webgl-412.png",fullPage:true});await canvas.evaluate(c=>{const gl=c.getContext("webgl");const ext=gl?.getExtension("WEBGL_lose_context");if(!ext)throw Error("NO_LOSS_EXTENSION");ext.loseContext()});await immersive.getByText("Vue 3D indisponible sur cet appareil.",{exact:false}).waitFor();assert.equal(await immersive.getByRole("button",{name:"Vue photo",exact:true}).getAttribute("aria-pressed"),"true");await page.screenshot({path:"zipple-browser-proof/studio-photo-fallback-412.png",fullPage:true});}
   const total=page.locator(".zp-guest-total");
   assert.match((await total.innerText()).replace(/\s/g,""),/9400FCFA/);
   await experiences.getByRole("button",{name:/Toute la carte/}).click();
   assert.equal(await drink.inputValue(),"1");assert.equal(await meal.inputValue(),"2");
   const appearance=page.getByRole("group",{name:"Présentation de la carte"});for(const title of ["Carte visuelle","Carte express","Carte classique"]){await appearance.getByRole("button",{name:title,exact:true}).click();assert.equal(await drink.inputValue(),"1");assert.equal(await meal.inputValue(),"2");assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await page.screenshot({path:"zipple-browser-proof/"+title.replaceAll(" ","-")+"-"+width+".png",fullPage:true});}
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
   assert.equal(overflow,false,"horizontal overflow "+width);
   await page.screenshot({path:"zipple-browser-proof/menu-"+width+".png",fullPage:true});
   await context.setOffline(true);
   const confirm=page.getByRole("button",{name:"Confirmer ma commande",exact:true});
   await page.waitForFunction(()=>[...document.querySelectorAll("button")].some(b=>b.textContent==="Confirmer ma commande"&&b.disabled));
   assert.equal(await confirm.isDisabled(),true);
   assert.equal(await drink.inputValue(),"1");
   await context.setOffline(false);
   await confirm.click();
   await page.getByRole("heading",{name:"Commande confirmée",exact:true}).waitFor();
   assert.match((await page.locator("article").innerText()).replace(/\s/g,""),/9400FCFA/);
   assert.equal(await page.getByRole("button",{name:/Télécharger.*reçu/i}).count(),0);
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   await page.screenshot({path:"zipple-browser-proof/confirmation-"+width+".png",fullPage:true});
   console.log("ZIPPLE_QR_DEMO_BROWSER_PASS width="+width);
  }finally{await context.close()}
 }
 // Snack-Bar public QR demo: isolated transport, no restaurant-only universe or real mutation.
 for(const width of [320,360,412,768,1024,1440]){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:"reduce",serviceWorkers:"block"});
  try{
   await context.route("**/*",route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
   const page=await context.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
   await page.goto(base+"/#demo=snack");await page.getByRole("button",{name:"Voir la carte",exact:true}).click();
   assert.equal(await page.locator("main").getAttribute("data-activity"),"snack_bar");
   assert.equal(await page.getByRole("button",{name:/Atelier du chef/}).count(),0);
   assert.equal(await page.getByRole("spinbutton",{name:/Ndolé/}).count(),0);
   const universe=page.getByRole("group",{name:"Expériences de la carte"});
   await universe.getByRole("button",{name:/Salad Builder/}).click();assert.equal(await page.locator('[data-counter="salad"] [data-item="demo-9"]').count(),1);
   await universe.getByRole("button",{name:/Snack Builder · Comptoir/}).click();
   const counter=page.locator('[data-counter="snack"]');
   if(width===412)await qualifyScene(page,page.locator(".zp-dining-display").getByRole("region",{name:"Vue immersive"}),"snack");
   await counter.getByRole("button",{name:"Augmenter la quantité : Plantains frits",exact:true}).click();
   assert.equal(await page.getByRole("spinbutton",{name:/Plantains frits/}).inputValue(),"1");
   await counter.getByRole("button",{name:"Diminuer la quantité : Plantains frits",exact:true}).click();
   assert.equal(await page.getByRole("spinbutton",{name:/Plantains frits/}).inputValue(),"0");
   await universe.getByRole("button",{name:/Snack Builder · Grillades/}).click();
   const grill=page.locator('[data-counter="grill"]');
   await grill.getByRole("button",{name:"Augmenter la quantité : Poulet braisé",exact:true}).click();
   const food=page.getByRole("spinbutton",{name:/Poulet braisé/});assert.equal(await food.inputValue(),"1");
   assert.equal(await page.locator('[data-workbench="grill"]').count(),1);
   await universe.getByRole("button",{name:/Comptoir virtuel/}).click();
   const drinks=page.locator('[data-counter="bar"]');
   await drinks.getByRole("button",{name:"Augmenter la quantité : Eau minérale",exact:true}).click();
   assert.equal(await page.getByRole("spinbutton",{name:/Eau minérale/}).inputValue(),"1");
   await drinks.getByRole("button",{name:"Diminuer la quantité : Eau minérale",exact:true}).click();
   await universe.getByRole("button",{name:/Snack Builder · Grillades/}).click();
   assert.equal(await food.inputValue(),"1");
   await page.screenshot({path:"zipple-browser-proof/snack-counter-grill-"+width+".png",fullPage:true});
   assert.match((await page.locator(".zp-guest-total").innerText()).replace(/\s/g,""),/3500FCFA/);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
   await context.setOffline(true);await page.waitForFunction(()=>[...document.querySelectorAll("button")].some(b=>b.textContent==="Confirmer ma commande"&&b.disabled));assert.equal(await food.inputValue(),"1");await context.setOffline(false);
   await page.getByRole("button",{name:"Confirmer ma commande",exact:true}).click();await page.getByRole("heading",{name:"Commande confirmée",exact:true}).waitFor();
   assert.deepEqual(errors,[]);await page.screenshot({path:"zipple-browser-proof/snack-qr-"+width+".png",fullPage:true});
  }finally{await context.close()}
 }
 // Static professional visual shells (not authenticated workflows); real CSS, local image and actual components.
 for(const id of ["owner","cashier","kitchen","manager","server","snack-server","bar","snack-prep","courier","service-cash","owner-snack","manager-snack","cashier-restaurant","bar-snack","multi-site","plonge","security-restaurant","security-snack","stock-restaurant","stock-snack","accountant","sales"]){
  const html=await readFile("zipple-browser-proof/fixtures/"+id+".html","utf8");
  for(const width of [320,412,768,1440]){
   const context=await browser.newContext({viewport:{width,height:900},reducedMotion:"reduce",serviceWorkers:"block"});
   try{
    await context.route("**/*",route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
    const page=await context.newPage();await page.setContent(html,{waitUntil:"load"});
    assert.equal(await page.locator(".zp-bento-grid button").count(),3);
    const expectedTone=id.startsWith("stock")?"stock":id.startsWith("security")?"security":id==="plonge"?"plonge":id==="accountant"?"accountant":id==="sales"?"sales":id.startsWith("owner")||id==="multi-site"?"owner":id.startsWith("manager")?"manager":id.startsWith("cashier")?"cash":id==="courier"?"courier":["kitchen","bar","bar-snack","snack-prep"].includes(id)?"station":"service";
    assert.equal(await page.locator(".zp-experience-heading").getAttribute("data-dashboard"),expectedTone);
    const expectedHeading=expectedTone==="stock"?"Gestion des stocks":expectedTone==="security"?"Espace sécurité":expectedTone==="plonge"?"Espace plonge":expectedTone==="accountant"?"Espace comptable":expectedTone==="sales"?"Espace commercial":null;
    if(expectedHeading)assert.equal(await page.locator(".zp-experience-heading h2").innerText(),expectedHeading);
    if(id==="multi-site")assert.match(await page.locator(".zp-experience-copy p").innerText(),/établissements autorisés/);
    const priorities=await page.locator(".zp-priority-nav button").allTextContents();
    assert.ok(priorities.length>=1&&priorities[0]==="Accueil");
    const cards=await page.locator(".zp-bento-grid button").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("data-action")));
    assert.equal(new Set(cards).size,cards.length);
    assert.ok(await page.locator(".zp-priority-nav button").count()<=4);
    assert.equal(await page.locator(".zp-experience-nav [aria-current=page]").count(),1);
    assert.equal(await page.getByRole("button",{name:"Mon profil",exact:true}).count(),1);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,"professional horizontal overflow "+id+" "+width);
    assert.equal(await page.locator(".zp-experience-photo").evaluate(img=>img.complete&&img.naturalWidth>0),true,"local illustration missing");
    await page.screenshot({path:"zipple-browser-proof/pro-"+id+"-"+width+".png",fullPage:true});
   }finally{await context.close()}
  }
 }
 // Separate real service-worker rehearsal: cached shell only, no false claim of durable business state.
 const pwa=await browser.newContext({viewport:{width:360,height:800},serviceWorkers:"allow",reducedMotion:"reduce"});
 try{
  const page=await pwa.newPage();
  await page.goto(base+"/#demo=table");
  await page.getByRole("button",{name:"Voir la carte",exact:true}).waitFor();
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  assert.match(await (await page.request.get(base+"/sw.js")).text(),/zipple-shell-[a-f0-9]{20}/);
  const cached=await page.evaluate(async()=>{const keys=await caches.keys();return (await Promise.all(keys.filter(k=>k.startsWith("zipple-shell-")).map(async k=>(await (await caches.open(k)).keys()).map(r=>new URL(r.url).pathname)))).flat()});
  assert.ok(cached.includes("/"));assert.ok(cached.some(p=>p.startsWith("/assets/")));const localPack=JSON.parse(await readFile("apps/web/zipple/public/zipple-dining/index.json","utf8"));assert.ok(cached.includes("/assets/dining-reference/index.json"));for(const row of localPack.references){assert.ok(cached.includes(row.path.replace("/zipple-dining/","/assets/dining-reference/")),"missing offline photo "+row.id);}
  assert.ok(cached.every(p=>!/^\/(api|session|gateway|zipple-business)(\/|$)/.test(p)));
  await pwa.setOffline(true);
  await page.reload();
  await page.getByRole("button",{name:"Voir la carte",exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>navigator.onLine),false);
  const cachedPhotos=await page.evaluate(async()=>{const r=await fetch("/assets/dining-reference/index.json");if(!r.ok)throw Error("offline index missing");const data=await r.json();return Promise.all(data.references.map(async row=>{const img=await fetch(row.path);const bytes=await img.arrayBuffer();const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");return img.ok&&bytes.byteLength===row.bytes&&digest===row.sha256;}));});assert.equal(cachedPhotos.length,localPack.references.length);assert.ok(cachedPhotos.every(Boolean));
  assert.ok(cached.includes("/assets/dining-scans/index.json"),"approved scan index must be precached");{
   const scanProof=await page.evaluate(async()=>{const pack=await (await fetch("/assets/dining-scans/index.json")).json();const assets=await Promise.all(pack.scans.flatMap(row=>["mesh","texture"].map(async kind=>{const response=await fetch("/assets/dining-scans/"+row[kind]);const bytes=await response.arrayBuffer();const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");return response.ok&&bytes.byteLength===row[kind+"_bytes"]&&hash===row[kind+"_sha256"]})));return {count:pack.scans.length,assets}});
   assert.equal(scanProof.count,4);assert.equal(scanProof.assets.length,8);assert.ok(scanProof.assets.every(Boolean));
  }

  await page.screenshot({path:"zipple-browser-proof/offline-pwa-shell.png",fullPage:true});
  console.log("ZIPPLE_PWA_CACHED_SHELL_OFFLINE_PASS");
 }finally{await pwa.close()}
 assert.equal(perf.length,5);await writeFile("zipple-browser-proof/immersive-performance.json",JSON.stringify(perf,null,2));
 await qualifyDashboards(browser,base);
}finally{await browser.close()}
