// Test-only interactive mount of the real BusinessWorkspace. No production route or credentials.
// The browser transport is simulated; actual backend authorization is separately tested by gateway/SQL CI.
import assert from "node:assert/strict";
import {buildSync} from "esbuild";
import {readFile} from "node:fs/promises";
export async function qualifyDashboards(browser,base){
 const js=buildSync({stdin:{contents:`import React from "react";import {createRoot} from "react-dom/client";import {BusinessWorkspace} from "./apps/web/zipple/src/business/Workspace";const root=createRoot(document.getElementById("root"));window.mountDashboard=(x)=>root.render(<BusinessWorkspace key={x.id+":"+x.site} scopeKey={x.id+":"+x.site} base="/dashboard-test-api" token={"fixture-"+x.id} site={x.site} role={x.role} en={false} online={true} experienceCandidate={true}/>);`,resolveDir:process.cwd(),loader:"tsx"},bundle:true,platform:"browser",format:"iife",target:"es2022",define:{"import.meta.env":"{}"},loader:{".css":"empty"},write:false}).outputFiles[0].text;
 const css=(await readFile("apps/web/zipple/src/zipple.css","utf8"))+(await readFile("apps/web/zipple/src/business/experience-shell.css","utf8"));
 const roles=[
  ["owner","promoteur",[],[],"","Espace promoteur"],["manager","manager",[],[],"","Espace responsable"],["server","staff",["server"],[],"","Espace service"],["cashier","staff",["cashier"],[],"","Espace caisse"],["kitchen","staff",[],[],"kitchen","Espace cuisine"],["bar","staff",[],[],"bar","Espace bar"],["courier","staff",[],[],"","Espace livreur"],["plonge","staff",[],["plonge"],"","Espace plonge"],["security","staff",[],["security"],"","Espace sécurité"],["stock","staff",[],["stock"],"","Gestion des stocks"],["multi-site","promoteur",[],[],"","Espace promoteur"],["accountant","staff",[],["accountant"],"","Espace comptable"],["sales","staff",[],["sales"],"","Espace commercial"],["service-cash","staff",["server","cashier"],[],"","Service et caisse"]
 ];
 const cases=roles.map(([id,role,ops,special,post,title])=>({id,role,ops,special,post,title,space:"restaurant",site:"fixture-r"}));
 for(const c of cases.slice().filter(c=>["owner","manager","server","cashier","bar","security","stock"].includes(c.id)))cases.push({...c,id:c.id+"-snack",space:"snack_bar",site:"fixture-s"});
 cases.push({id:"snack-prep",role:"staff",ops:[],special:[],post:"snack",title:"Préparation Snack-Bar",space:"snack_bar",site:"fixture-s"});
 assert.equal(cases.length,22);
 const byId=new Map(cases.map(c=>["fixture-"+c.id,c]));
 const context=await browser.newContext({viewport:{width:412,height:900},serviceWorkers:"block",reducedMotion:"reduce"});
 let revoked=false;const requests=[],errors=[],violations=[];
 const reply=(route,data,status=200)=>route.fulfill({status,contentType:"application/json",body:JSON.stringify(status===200?{data}:{error:"FIXTURE_DENIED"})});
 try{
  await context.route("**/*",async route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.origin!==base){violations.push("external request");return route.abort()}
   if(u.pathname==="/__dashboard-test"){return route.fulfill({contentType:"text/html",body:'<!doctype html><html lang="fr"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style><body><main><article id="root"></article></main><script src="/__dashboard-test.js"></script></body></html>'})}
   if(u.pathname==="/__dashboard-test.js")return route.fulfill({contentType:"application/javascript",body:js});
   if(!u.pathname.startsWith("/dashboard-test-api/"))return route.continue();
   const action=u.pathname.split("/").pop(),body=req.postDataJSON(),auth=req.headers().authorization??"",c=byId.get(auth.replace(/^Bearer /,""));
   requests.push({action,id:c?.id,site:body.site_id});
   if(!c||auth!=="Bearer fixture-"+c.id||body.site_id!==c.site||body.app_id!=="ZIPPLE"){violations.push("scope");return reply(route,null,403)}
   if(revoked&&c.id==="server")return reply(route,null,403);
   const manage=c.role!=="staff",courier=c.id==="courier";
   if(action==="snapshot"&&(!manage&&!c.ops.length))return reply(route,null,403);
   if(action==="snapshot")return reply(route,{operation_roles:c.ops,mode:{space:c.space,bar_enabled:c.space==="restaurant"},items:[],orders:[],tables:[],cash_session:null});
   if(action==="station_snapshot")return c.post?reply(route,{posts:[c.post],items:[],lines:[]}):reply(route,null,403);
   if(action==="connection_snapshot")return courier?reply(route,{restaurant:true,can_courier:true}):reply(route,null,403);
   if(action==="own_preferences")return reply(route,{photo:null,large_text:false});
   if(action==="specialist_workspace")return reply(route,{space:c.space,roles:c.special,stock:c.special.includes("stock")?[{id:"fixture-item",name:"Stock témoin "+c.id,available_milli:1000,reorder_milli:500,unit:"kg"}]:[],tasks:[],members:[],grants:[],sites:c.id==="multi-site"?[{id:"fixture-r",name:"Restaurant témoin",space:"restaurant"},{id:"fixture-s",name:"Snack témoin",space:"snack_bar"}]:[],can_grant:c.role==="promoteur"});
   if(action==="specialist_count_snapshot"&&(manage||c.special.includes("stock")))return reply(route,{lots:[],observations:[],can_decide:manage});
   if(action==="specialist_receipt_snapshot"&&(manage||c.special.includes("stock")))return reply(route,{orders:[],proposals:[],can_decide:manage});
   if(action==="sales_workspace"&&(manage||c.special.includes("sales")))return reply(route,{manage,customers:[],followups:[],employees:[],assignments:[],objectives:[]});
   return reply(route,null,403);
  });
  const page=await context.newPage();page.on("pageerror",e=>errors.push(e.message));await page.goto(base+"/__dashboard-test");await page.waitForFunction(()=>typeof window.mountDashboard==="function");
  const nav=page.getByRole("navigation",{name:"Navigation métier"});
  for(const c of cases){
   await page.evaluate(x=>window.mountDashboard(x),c);
   await page.waitForFunction(title=>document.querySelector(".zp-experience-heading h2")?.textContent===title,c.title);
   if(c.role!=="staff"||c.ops.length)await page.waitForFunction(()=>document.querySelector(".zipple-home-status")?.textContent?.includes("Établissement configuré"));
   else await page.waitForFunction(()=>{const s=document.querySelector(".zipple-home-status")?.textContent??"";return !s.includes("Vérification")&&s.length>0});
   if(c.special.length)await page.locator(".zp-specialist-card[data-assignment="+c.special[0]+"]").waitFor();
   if(c.id==="multi-site")await page.getByText("Snack témoin",{exact:false}).waitFor();
   // Deliberate optional endpoint denials must not erase independently confirmed service access.
   if(c.id==="server"){
    await page.waitForFunction(()=>document.querySelector(".zp-experience-heading h2")?.textContent==="Espace service");
    assert.ok(requests.some(r=>r.id==="server"&&r.action==="station_snapshot"));
    assert.ok(requests.some(r=>r.id==="server"&&r.action==="connection_snapshot"));
    await nav.getByRole("button",{name:"Commandes",exact:true}).click();
    await page.getByRole("heading",{name:"Nouvelle commande",exact:true}).waitFor();
    await nav.getByRole("button",{name:"Accueil",exact:true}).click();
    await page.waitForFunction(()=>document.querySelector(".zipple-home-status")?.textContent?.includes("Établissement configuré"));
   }
   const labels=await nav.locator("button").allTextContents(),manage=c.role!=="staff";
   const expected={Commandes:manage||c.ops.length>0,Tables:manage||c.ops.includes("server"),Caisse:manage||c.ops.includes("cashier"),Catalogue:manage,"Stocks & finances":manage,"Missions livraison":c.space==="restaurant"&&(manage||c.id==="courier"),"Postes de préparation":manage||!!c.post,"Livraison Restaurant":c.space==="restaurant"&&c.role==="promoteur"};
   for(const [label,allowed] of Object.entries(expected))assert.equal(labels.includes(label),allowed,c.id+" "+label);
   assert.ok(await nav.locator(".zp-priority-nav button").count()<=4);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,c.id+" overflow");
   if(c.special.includes("stock"))assert.equal(await page.getByText("Stock témoin "+c.id,{exact:true}).count(),1);
   assert.equal(await page.getByText("Stock témoin stock",{exact:true}).count(),c.id==="stock"?1:0);
   await page.screenshot({path:"zipple-browser-proof/live-dashboard-"+c.id+".png",fullPage:true});
   console.log("ZIPPLE_INTERACTIVE_DASHBOARD_PASS "+c.id);
  }
  const server=cases.find(c=>c.id==="server");await page.evaluate(x=>window.mountDashboard(x),server);await page.waitForFunction(()=>document.querySelector(".zp-experience-heading h2")?.textContent==="Espace service");
  revoked=true;await page.locator(".zp-experience-actions").getByRole("button",{name:"Actualiser",exact:true}).click();
  await page.waitForFunction(()=>document.querySelector(".zp-experience-heading h2")?.textContent==="Mon espace professionnel");
  assert.equal(await nav.getByRole("button",{name:"Commandes",exact:true}).count(),0);
  assert.equal(await nav.getByRole("button",{name:"Tables",exact:true}).count(),0);
  assert.ok(requests.some(r=>r.id==="server"&&r.action==="snapshot"));
  assert.deepEqual(errors,[]);assert.deepEqual(violations,[]);
  console.log("ZIPPLE_INTERACTIVE_DASHBOARD_REVOCATION_PASS 22 contexts");
 }finally{await context.close()}
}
