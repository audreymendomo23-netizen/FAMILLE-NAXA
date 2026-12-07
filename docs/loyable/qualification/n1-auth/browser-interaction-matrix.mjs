// LOYABLE: actual Chromium, actual local HTTPS gateway and GoTrue/PostgreSQL.
// Negative requests must not reach production; navigation is not a proof of business mutation.
import assert from "node:assert/strict";
import {readFile,readdir,mkdir,appendFile,writeFile} from "node:fs/promises";
import {resolve,join} from "node:path";
import {authCopy} from "../../../../apps/web/loyable/src/auth-copy.mjs";
import {operations} from "./interaction-matrix.mjs";
const root=resolve("apps/web/loyable/src"),q=resolve("docs/loyable/qualification");
const roles=["public","owner","manager","associate","concierge","tenant","publisher","support"];
const locales=["fr","en","ff-CM","ar"],sizes=[{width:390,height:844},{width:768,height:1024},{width:1440,height:900}],themes=["light","dark"];
const titles={fr:["Espace propriétaire","Espace responsable","Espace associé","Espace concierge","Espace locataire","Publication immobilière","Assistance"],en:["Landlord workspace","Manager workspace","Associate workspace","Caretaker workspace","Tenant workspace","Property listings","Support"],"ff-CM":["Nokkuure joom suudu","Nokkuure hooreejo","Nokkuure renndiiɗo","Nokkuure reenooɗo","Nokkuure jooɗiiɗo","Hollude suudu","Ballal"],ar:["مساحة المؤجر","مساحة المسؤول","مساحة الشريك","مساحة المشرف","مساحة المستأجر","الإعلانات العقارية","الدعم"]};
const quoteList=s=>[...s.matchAll(/["']([a-z][a-z0-9_]*)["']/g)].map(x=>x[1]);
const unique=a=>[...new Set(a)].sort();
async function inventory(){
 const bridge=await readFile(join(root,"session-bridge.mjs"),"utf8"),adapter=await readFile(join(q,"n1-auth/adapter.mjs"),"utf8");
 const scopedMatch=bridge.match(/const scoped=\[([^\]]+)\]\.includes\(action\)/);
 const allMatch=bridge.match(/!\[([^\]]+)\]\.includes\(action\)/);
 assert.ok(scopedMatch&&allMatch,"Cannot enumerate gateway contracts");
 const scoped=unique(quoteList(scopedMatch[1])),actions=unique(quoteList(allMatch[1]));
 const ops=new Set([...operations,"n5_maintenance_create","n5_maintenance_list","n5_maintenance_similar","n5_dossiers","contract_put","proof_put","expense_proof_put","unit_photo_put","architecture_entitlement_set"]);
 for(const level of ["n4","n5","n6"]){
  const sql=await readFile(join(q,level,"schema.sql"),"utf8");
  for(const m of sql.matchAll(/\b(?:p_op|p_operation)\s*(?:=|<>|!=|in\s*\()\s*('(?:[a-z][a-z0-9_]+)'(?:\s*,\s*'[a-z][a-z0-9_]+')*)/gi))
   for(const value of quoteList(m[1]))ops.add(level==="n5"&&!value.startsWith("n5_")?"n5_"+value:value);
 }
 for(const value of quoteList(adapter))if(/^n[56]_[a-z0-9_]+$/.test(value)&&!actions.includes(value))ops.add(value);
 const source=[];
 for(const file of (await readdir(root)).sort()){
  if(!/\.(tsx|mjs|js)$/.test(file))continue;
  const body=await readFile(join(root,file),"utf8");
  const controls=[...body.matchAll(/<(?:button|input|select|textarea|form|a|summary)\b/g)].map(m=>({line:body.slice(0,m.index).split("\n").length,tag:m[0].slice(1)}));
  const calls=unique(quoteList(body).filter(v=>ops.has(v)||actions.includes(v)));
  source.push({file,controls,contractReferences:calls});
 }
 for(const row of source)for(const v of row.contractReferences)if(!actions.includes(v))ops.add(v);
 const property=unique([...ops].filter(v=>!actions.includes(v)));
 assert.ok(scoped.includes("property_workspace")&&property.length>=150&&actions.length>=35,"Truncated operation inventory");
 return {actions,scoped,property,source,controls:source.reduce((n,x)=>n+x.controls.length,0)};
}
export async function qualifyBrowserInteractionMatrix({browser,origin,accounts}){
 const shard=Number(process.env.LOYABLE_INTERACTION_SHARD),total=Number(process.env.LOYABLE_INTERACTION_SHARDS);
 assert.ok(Number.isInteger(shard)&&Number.isInteger(total)&&total===4&&shard>=0&&shard<total);
 assert.equal(origin,"https://127.0.0.1:4443");
 const out=process.env.LOYABLE_INTERACTION_EVIDENCE;assert.ok(out);await mkdir(out,{recursive:true});
 const inv=await inventory();await writeFile(join(out,"inventory.json"),JSON.stringify(inv,null,2));
 const assigned=roles.filter((_,i)=>i%total===shard);
 const totals={shard,roles:assigned,planned:0,passed:0,failed:0,byKind:{}};
 const evidence=join(out,"cases.jsonl");await writeFile(evidence,"");
 const seen=new Set();
 async function record(id,kind,fn){
  assert.ok(!seen.has(id),"Duplicate scenario "+id);seen.add(id);totals.planned++;
  const bucket=totals.byKind[kind]??={planned:0,passed:0,failed:0};bucket.planned++;
  let result;try{await fn();totals.passed++;bucket.passed++;result={id,kind,status:"PASS"}}catch(e){totals.failed++;bucket.failed++;result={id,kind,status:"FAIL",error:String(e.message).slice(0,500)};console.error("LOYABLE_INTERACTION_FAIL",id,result.error)}
  await appendFile(evidence,JSON.stringify(result)+"\n");
 }
 async function newContext(cookies=[]){const cx=await browser.newContext({ignoreHTTPSErrors:true,serviceWorkers:"block",viewport:sizes[0]});if(cookies.length)await cx.addCookies(cookies);return cx}
 async function neutral(cx){const p=await cx.newPage();await p.goto(origin+"/__matrix");return p}
 async function browserRequest(p,target,variant){
  return p.evaluate(async ({target,variant})=>{
   const body={action:target.action,app_code:"loyable",...(target.operation?{operation:target.operation,input:{}}:{})};
   if(variant==="foreign-app")body.app_code="naxa-services";
   if(variant==="wrong-action")body.action="not_the_route";
   if(variant==="array-input")body.input=[];
   const r=await fetch("/session/"+target.action,{method:variant==="get"?"GET":"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},...(variant==="get"?{}:{body:variant==="invalid-json"?"{":JSON.stringify(body)}),signal:AbortSignal.timeout(15000)});
   return {status:r.status,cache:r.headers.get("cache-control")};
  },{target,variant});
 }
 const property=inv.property.map(operation=>({action:"property_workspace",operation}));
 const targets=[...inv.actions.filter(a=>a!=="property_workspace").map(action=>({action})),...property];
 const protectedTargets=[...inv.scoped.filter(a=>a!=="property_workspace").map(action=>({action})),...property];
 async function guards(p,role,targets,variants,kind){
  const cases=targets.flatMap(target=>variants.map(([variant,status])=>({target,variant,status})));
  for(let i=0;i<cases.length;i+=12)await Promise.all(cases.slice(i,i+12).map(c=>record(role+"/"+c.target.action+"/"+(c.target.operation??"-")+"/"+c.variant,kind,async()=>{const got=await browserRequest(p,c.target,c.variant);assert.equal(got.status,c.status,"HTTP boundary");assert.equal(got.cache,"no-store")})));
 }
 async function configure(p,locale,size,theme,market=false){
  await p.setViewportSize(size);const owner=await p.locator(".vp-owner-languages").count()>0;if(market||owner){await p.locator(`.market-languages button[lang="${locale}"]`).click()}else{await p.getByLabel("FR / EN / FF / AR",{exact:true}).selectOption(locale)}
  const toggle=market?p.locator(".market-header > button"):p.getByRole("button",{name:"Light / dark",exact:true});
  await p.waitForFunction(l=>document.documentElement.lang===l,locale);
  if(await p.locator("html").getAttribute("data-theme")!==theme)await toggle.click();
  await p.waitForFunction(({locale,theme})=>document.documentElement.lang===locale&&document.documentElement.dir===(locale==="ar"?"rtl":"ltr")&&document.documentElement.dataset.theme===theme,{locale,theme});
  if(market||owner)assert.equal(await p.locator(`.market-languages button[lang="${locale}"]`).getAttribute("aria-pressed"),"true");else assert.equal(await p.getByLabel("FR / EN / FF / AR",{exact:true}).inputValue(),locale);
  assert.equal(await p.evaluate(()=>innerWidth),size.width);
 }
 async function tabs(p,role){
  if(role==="owner"){
   const nav=p.locator(".ok-nav"),links=nav.locator(":scope > a");
   assert.equal(await nav.count(),1);assert.equal(await links.count(),10,"Owner business routes");assert.equal(await p.locator(".vp-profile-trigger").count(),1);
   return [...Array.from({length:10},(_,i)=>({group:"owner",selector:".ok-nav",i})),{group:"owner-profile",selector:".vp-profile-menu",i:0}];
  }
  const groups=[["transverse","main section[dir][lang] > nav"],["business",".b5-hub[aria-label] > nav"]];
  const result=[];
  for(const [group,selector] of groups){
   const nav=p.locator(selector);const count=await nav.count();
   if(group==="transverse")assert.equal(count,1,"Missing/duplicate transverse navigation");
   else assert.ok(count<=1,"Duplicate business navigation");
   if(!count)continue;
   const buttons=nav.locator(":scope > button");const n=await buttons.count();
   if(group==="transverse")assert.equal(n,3+(role==="owner"?2:0)+(["owner","manager","concierge"].includes(role)?1:0)+(["owner","manager","concierge","publisher","tenant","support"].includes(role)?1:0),"Role menu surface");
   for(let i=0;i<n;i++)result.push({group,selector,i});
  }
  return result;
 }
 async function activate(p,t){
  if(t.group==="owner-profile"){await p.locator(".vp-profile-trigger").click();const link=p.locator(".vp-profile-popover a");await link.click();await p.locator('.ok-content[data-owner-route="loyable-profile"]').waitFor();await p.waitForFunction(()=>document.querySelector(".vp-profile-popover a")?.getAttribute("aria-current")==="page");assert.equal(await p.locator("#vp-owner-title").innerText(),await link.getAttribute("aria-label"));return;}
  if(t.group==="owner"){
   const nav=p.locator(t.selector),link=nav.locator(":scope > a").nth(t.i);await link.waitFor({state:"attached"});const href=await link.getAttribute("href");assert.ok(href?.startsWith("#loyable-"));
   const more=nav.locator(".vp-mobile-more");const opened=!await link.isVisible();if(opened){await more.waitFor({state:"visible"});assert.equal(await more.getAttribute("aria-expanded"),"false","Hidden owner route must be reachable through the closed mobile menu");await more.click();assert.equal(await more.getAttribute("aria-expanded"),"true");}
   await link.waitFor({state:"visible"});await link.click();if(await more.isVisible())assert.equal(await more.getAttribute("aria-expanded"),"false","Mobile menu must close after navigation");
   await p.waitForFunction(h=>location.hash===h,href);assert.equal(await link.getAttribute("aria-current"),"page");
   await p.locator("#vp-owner-title").waitFor();assert.equal(await p.locator("#vp-owner-title").innerText(),await link.getAttribute("aria-label"));
   return;
  }
  const b=p.locator(t.selector).locator(":scope > button").nth(t.i);
  await b.waitFor({state:"visible"});const selected=()=>t.group==="business"?b.getAttribute("aria-pressed").then(v=>v==="true"):b.evaluate(x=>!x.classList.contains("quiet"));
  if(!await selected())await b.click();
  await p.waitForFunction(t=>{const b=document.querySelector(t.selector)?.querySelectorAll(":scope > button")[t.i];return !!b&&(t.group==="business"?b.getAttribute("aria-pressed")==="true":!b.classList.contains("quiet"))},t);
  assert.ok(await selected(),"Menu selection not reflected");
 }
 for(const role of assigned){
  const cx=await newContext();try{
   const p=await cx.newPage();p.setDefaultTimeout(8000);const errors=[];p.on("pageerror",()=>errors.push("uncaught browser error"));
   if(role==="public"){
    const n=await neutral(cx);
    await guards(n,role,targets,[["get",403],["foreign-app",400],["wrong-action",400],["invalid-json",400]],"gateway-guard");
    await guards(n,role,protectedTargets,[["anonymous",401]],"anonymous-denial");
    await n.close();
    for(const route of ["/","/locataire","/parrainage","/marketplace"]){
     const market=route==="/marketplace";
     await p.goto(origin+route);
     for(const locale of locales)for(const size of sizes)for(const theme of themes)await record("public/"+route+"/"+locale+"/"+size.width+"/"+theme,"public-context",async()=>{
      const before=errors.length;await configure(p,locale,size,theme,market);
      if(market)await p.locator("main.market-root").waitFor();else await p.getByLabel(authCopy[locale].login_identifier,{exact:true}).waitFor();
      assert.equal(errors.length,before,"Uncaught browser error");
     });
    }
    continue;
   }
   const fixture=accounts[role];assert.ok(fixture,"Missing real role fixture "+role);
   let logged=false;
   await record(role+"/login","real-auth",async()=>{
    await p.goto(origin+"/");await p.getByLabel(authCopy.fr.login_identifier,{exact:true}).fill(fixture.login);await p.getByLabel(authCopy.fr.password,{exact:true}).fill(fixture.password);
    await p.getByRole("button",{name:authCopy.fr.sign_in,exact:true}).click();
    await p.locator(role==="owner"?".ok-nav":"main section[dir][lang] > nav").waitFor();
    assert.ok((await cx.cookies()).some(c=>c.name==="__Host-ly-access"&&c.httpOnly&&c.secure),"No protected session cookie");logged=true;
   });
   if(!logged)continue;
   const n=await neutral(cx);
   await guards(n,role,property,[["array-input",401]],"real-adapter-invalid-input");
   const cookies=await cx.cookies();const wrong=await newContext(cookies.map(c=>c.name==="__Host-ly-device"?{...c,value:crypto.randomUUID()}:c));
   try{const wp=await neutral(wrong);await guards(wp,role,protectedTargets.filter(t=>t.action!=="logout"),[["wrong-device",401]],"real-adapter-device-denial");await guards(wp,role,[{action:"logout"}],[["wrong-device",401]],"real-adapter-device-denial")}finally{await wrong.close()}
   await n.close();
   for(const locale of locales)for(const size of sizes)for(const theme of themes){
    const prefix=role+"/"+locale+"/"+size.width+"/"+theme;
    let menu=[];
    await record(prefix+"/context","role-context",async()=>{
     const before=errors.length;await configure(p,locale,size,theme);if(role==="owner")await activate(p,{group:"owner",selector:".ok-nav",i:0});await p.getByRole("heading",{name:titles[locale][roles.indexOf(role)-1],exact:true}).first().waitFor();menu=await tabs(p,role);assert.ok(menu.length);assert.equal(errors.length,before);
    });
    for(const t of menu)await record(prefix+"/"+t.group+"/"+t.i,"menu-navigation",async()=>{const before=errors.length;await activate(p,t);assert.equal(errors.length,before)});
    // All ordered pairs once per language, plus all individual menus for each responsive/theme context.
    if(size.width===390&&theme==="light")for(const from of menu)for(const to of menu){
     if(from.group===to.group&&from.i===to.i)continue;
     await record(prefix+"/pair/"+from.group+from.i+"/"+to.group+to.i,"menu-transition",async()=>{const before=errors.length;await activate(p,from);await activate(p,to);assert.equal(errors.length,before)});
    }
   }
   await record(role+"/logout","real-auth",async()=>{if(role==="owner")await p.locator(".vp-profile-trigger").click();if(role==="tenant"){const trigger=p.locator(".tenant-profile-trigger");await trigger.waitFor();if(await trigger.getAttribute("aria-expanded")!=="true")await trigger.click();await p.locator("#tenant-profile-popover").waitFor();}await p.getByRole("button",{name:authCopy.ar.sign_out,exact:true}).click();await p.getByLabel(authCopy.ar.login_identifier,{exact:true}).waitFor();assert.ok(!(await cx.cookies()).some(c=>c.name==="__Host-ly-access"))});
   await record(role+"/page-errors","runtime",()=>assert.deepEqual(errors,[]));
  }finally{await cx.close()}
 }
 await writeFile(join(out,"summary.json"),JSON.stringify({...totals,operationCount:inv.property.length,actionCount:inv.actions.length,sourceControls:inv.controls},null,2));
 console.log("LOYABLE_CHROMIUM_INTERACTION_MATRIX",JSON.stringify(totals));
 assert.equal(totals.failed,0,"Interaction matrix has failures; see individual evidence");
 assert.equal(totals.planned,totals.passed);
}
