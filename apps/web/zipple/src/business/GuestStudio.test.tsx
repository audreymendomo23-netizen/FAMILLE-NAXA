import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {test} from "node:test";
import assert from "node:assert/strict";
import {GuestStudio} from "./GuestStudio";
import {createGuestDemo} from "./GuestDemo";
import {choicesValid,choiceDelta,serializeChoices} from "./OrderChoices";

test("studio uses only catalogue choices, prices and stock",async()=>{
 const api=createGuestDemo();
 const menu=(await api("guest_open",{qr:"demo"})).menu!;
 const item=menu.menu.find(i=>i.id==="demo-8")!;
 const groups=item.groups!;
 const selected={"demo-side":"demo-plantain","demo-sauce":"demo-house"};
 assert.equal(choicesValid(groups,{}),false);
 assert.equal(choicesValid(groups,{"demo-side":"demo-fries"}),false);
 assert.equal(choicesValid(groups,selected),true);
 assert.equal(choiceDelta(groups,selected),700);
 const html=renderToStaticMarkup(<GuestStudio itemName={item.name} groups={groups} selected={selected} onChange={()=>{}} en={false} disabled={false} snack={false} price={item.price_xaf}/>);
 assert.match(html,/Atelier du chef/);
 assert.match(html,/Plantains/);
 assert.match(html,/Épuisé/);
 assert.match(html,/Composition prête/);
 assert.match(html,/aria-pressed="true"/);
 assert.match(html,/Aperçu des choix/);
 const snack=renderToStaticMarkup(<GuestStudio itemName={item.name} groups={groups} selected={{}} onChange={()=>{}} en={false} disabled={true} snack={true} price={item.price_xaf}/>);
 assert.match(snack,/Votre grillade/);
 assert.match(snack,/Choix requis restants/);
 const body={request_id:"studio-test",lines:[{item_id:item.id,qty:2,choices:serializeChoices(groups,selected)}]};
 const result=await api("guest_order_create",body);
 assert.equal(result.data.total_xaf,8400);
 const retry=await api("guest_order_create",body);
 assert.equal(retry.data.id,result.data.id);
});
test("demo rejects unavailable and omitted required choices",async()=>{
 for(const choices of [[],[{group_id:"demo-side",component_id:"demo-fries"}],[{group_id:"demo-side",component_id:"demo-rice"},{group_id:"unknown",component_id:"wrong"}]]){
  const api=createGuestDemo();
  await assert.rejects(()=>api("guest_order_create",{request_id:"invalid",lines:[{item_id:"demo-8",qty:1,choices}]}),/DEMO_INVALID_CHOICES/);
 }
});
test("original demo order remains usable",async()=>{
 const api=createGuestDemo();
 const result=await api("guest_order_create",{request_id:"legacy",lines:[{item_id:"demo-1",qty:1}]});
 assert.equal(result.data.total_xaf,3500);
});

import {ExperienceHeading,ExperienceNavigation,experienceProfile,experienceAccess,emptyCapabilities,courierEvidence,homeDestinations,experienceFocuses} from "./ExperienceShell";
test("professional navigation prioritizes only existing destinations",()=>{
 const profile=experienceProfile("staff",["cashier"],false);
 const html=renderToStaticMarkup(<ExperienceNavigation profile={profile} destinations={[{id:"orders",label:"Commandes"},{id:"cash",label:"Caisse"},{id:"profile",label:"Profil"},{id:"attendance",label:"Pointage"},{id:"station",label:"Préparation"}]} groups={[{title:"Service",ids:["orders","cash","station"]}]} active="cash" onNavigate={()=>{}} en={false}/>);
 assert.match(html,/Vos essentiels/);
 assert.match(html,/Caisse/);
 assert.match(html,/aria-pressed="true"/);
 assert.match(html,/Préparation/);
 assert.doesNotMatch(html,/Abonnement|Stocks|Livraison/);
 assert.equal((html.match(/>Caisse<\/button>/g)??[]).length,1);
 assert.equal(experienceProfile("staff",["server","cashier"],false).title,"Service et caisse");
 assert.equal(experienceProfile("staff",[],true).title,"My workspace");
});
test("professional heading reflects authorized role and offline state",()=>{
 const html=renderToStaticMarkup(<ExperienceHeading profile={experienceProfile("manager",[],false)} mode="Snack-Bar" online={false} en={false} busy={false} onRefresh={()=>{}}/>);
 assert.match(html,/Espace responsable/);assert.match(html,/Snack-Bar/);assert.match(html,/Hors connexion/);assert.match(html,/disabled/);
});

test("role navigation excludes unassigned tasks and snack delivery",()=>{
 const access=(roles:string[],space:string,cap:typeof emptyCapabilities,id:string)=>experienceAccess("staff",roles,space,cap,id,false,false);
 assert.equal(access([],"restaurant",emptyCapabilities,"home"),true);
 assert.equal(access([],"restaurant",emptyCapabilities,"attendance"),true);
 for(const id of ["orders","cash","station","missions","catalog","erp","billing","unknown"])assert.equal(access([],"restaurant",emptyCapabilities,id),false,id);
 assert.equal(access(["cashier"],"restaurant",emptyCapabilities,"cash"),true);
 assert.equal(access(["cashier"],"restaurant",emptyCapabilities,"tables"),false);
 assert.equal(access(["server"],"restaurant",emptyCapabilities,"cash"),false);
 assert.equal(access(["server"],"restaurant",emptyCapabilities,"tables"),true);
 assert.equal(access(["floor"],"restaurant",emptyCapabilities,"floor"),true);
 const bar={station:true,courier:false,posts:["bar"]};
 assert.equal(access([],"restaurant",bar,"station"),true);
 assert.equal(experienceProfile("staff",[],false,bar).title,"Espace bar");
 const courier={station:false,courier:true,posts:[]};
 assert.equal(access([],"restaurant",courier,"missions"),true);
 assert.equal(access([],"snack_bar",courier,"missions"),false);
 assert.equal(experienceAccess("manager",[],"snack_bar",courier,"delivery",false,true),false);
 assert.equal(experienceProfile("staff",[],false,courier).title,"Espace livreur");
 assert.equal(experienceAccess("staff",[],"restaurant",emptyCapabilities,"team",false,false),false);
 assert.equal(experienceAccess("staff",[],"restaurant",emptyCapabilities,"profile",true,false),true);
});

import {PersonalActions,SupportWidget} from "./AccountExperience";
test("all professional sessions retain independent profile entry and support without claiming live connection",()=>{
 for(const role of ["promoteur","manager","staff"]){
  assert.equal(experienceAccess(role,[],"snack_bar",emptyCapabilities,"profile",true,false),true);
  const html=renderToStaticMarkup(<ExperienceHeading profile={experienceProfile(role,[],false)} mode="Snack-Bar" online={true} en={false} busy={false} onRefresh={()=>{}} onProfile={()=>{}}/>);
  assert.match(html,/Mon profil/);
 }
 const nav=renderToStaticMarkup(<ExperienceNavigation profile={experienceProfile("staff",[],false)} destinations={[{id:"home",label:"Accueil"},{id:"profile",label:"Profil"}]} groups={[{title:"Personnel",ids:["profile"]}]} active="home" onNavigate={()=>{}} en={false}/>);
 assert.doesNotMatch(nav,/>Profil<\/button>/);
 const personal=renderToStaticMarkup(<PersonalActions en={false} largeText={true} onLargeText={()=>{}} onNavigate={()=>{}} onLogout={()=>{}}/>);
 assert.match(personal,/Agrandir le texte/);assert.match(personal,/FAQ et historique/);assert.match(personal,/Déconnexion/);
 const widget=renderToStaticMarkup(<SupportWidget en={false} onOpen={()=>{}}/>);
 assert.match(widget,/Assistance NAXA/);assert.match(widget,/aria-expanded="false"/);
});

import {supportDraft,submitSupportDraft} from "./central-support-request.mjs";
test("support widget requires explicit consent and reuses ticket on uncertain forwarding",async()=>{
 const ids=["10000000-0000-0000-0000-000000000001","10000000-0000-0000-0000-000000000002"];
 assert.throws(()=>supportDraft({subject:"Help",description:"Issue",category:"account",consent:false}));
 const d=supportDraft({subject:" Help ",description:" Issue ",category:"account",consent:true},()=>ids.shift());
 const calls:any[]=[];let fail=true;const ticket="20000000-0000-0000-0000-000000000001",outbox="20000000-0000-0000-0000-000000000002";
 const call=async(action:string,body:any)=>{calls.push({action,body});if(body.operation==="work_create")return {confirmed:true,id:ticket};if(fail)throw Error("network");return {confirmed:true,id:outbox}};
 await assert.rejects(submitSupportDraft(call,d));assert.equal(d.ticket,ticket);
 fail=false;assert.deepEqual(await submitSupportDraft(call,d),{ticket,queued:true});
 assert.equal(calls.filter(x=>x.body.operation==="work_create").length,1);
 assert.deepEqual(calls[1],calls[2]);
 assert.equal(calls[1].body.payload.consent,true);
});
test("support creation uncertain response preserves idempotency and does not forward prematurely",async()=>{
 const d=supportDraft({subject:"Help",description:"Issue",category:"other",consent:true},()=>"10000000-0000-0000-0000-000000000003");
 const calls:any[]=[];const call=async(a:string,b:any)=>{calls.push(b);return {confirmed:false}};
 await assert.rejects(submitSupportDraft(call,d));await assert.rejects(submitSupportDraft(call,d));
 assert.equal(d.ticket,null);assert.equal(calls.length,2);assert.deepEqual(calls[0],calls[1]);assert.equal(calls[0].operation,"work_create");
});

test("courier without order grants retains own mission access from independent server evidence",()=>{
 const cap={station:false,courier:courierEvidence(undefined,{restaurant:true,can_courier:true}),posts:[]};
 assert.equal(cap.courier,true);
 assert.equal(experienceAccess("staff",[],undefined,cap,"missions",false,false),true);
 assert.equal(experienceAccess("staff",[],undefined,cap,"orders",false,false),false);
 assert.equal(experienceAccess("staff",[],undefined,cap,"cash",false,false),false);
 assert.equal(experienceAccess("staff",[],"snack_bar",cap,"missions",false,false),false);
 for(const value of [null,{}, {restaurant:false,can_courier:true},{restaurant:true,can_courier:false}])assert.equal(courierEvidence(undefined,value),false);
 assert.equal(courierEvidence("snack_bar",{restaurant:true,can_courier:true}),false);
 assert.equal(experienceAccess("manager",[],"restaurant",emptyCapabilities,"delivery",false,true),false);
 assert.equal(experienceAccess("promoteur",[],"restaurant",emptyCapabilities,"delivery",false,true),true);
});
test("home shortcuts are limited to three authorized role priorities and exclude account settings",()=>{
 const available=["home","orders","tables","cash","erp","station","missions","attendance","notifications","profile","support","team","pilotage","planning"];
 assert.deepEqual(homeDestinations(experienceProfile("staff",["server"],false),available),["orders","tables","support"]);
 assert.deepEqual(homeDestinations(experienceProfile("staff",["cashier"],false),available),["cash","orders","attendance"]);
 assert.deepEqual(homeDestinations(experienceProfile("staff",[],false,{station:true,courier:false,posts:["kitchen"]}),available),["station","attendance","notifications"]);
 assert.deepEqual(homeDestinations(experienceProfile("staff",[],false,{station:false,courier:true,posts:[]}),available),["missions","attendance","notifications"]);
 assert.deepEqual(homeDestinations({priority:["home","profile","cash","cash","erp","orders","station"]},["home","profile","orders","station"]),["orders","station"]);
});

import {menuCategories,visibleMenuItems,diningUniverses,diningUniverseItems,beverageFamily,beverageFamilies,isGrillItem} from "./guest-menu-view.mjs";
import {readFileSync as readRegressionSource} from "node:fs";
test("table bill capability stays available without granting floor management",()=>{
 for(const role of ["server","cashier"]){
  assert.equal(experienceAccess("staff",[role],"restaurant",emptyCapabilities,"floor",false,false),true);
  assert.equal(experienceAccess("staff",[role],"snack_bar",emptyCapabilities,"floor",false,false),true);
  assert.equal(experienceAccess("staff",[role],"restaurant",emptyCapabilities,"erp",false,false),false);
 }
 assert.equal(experienceAccess("staff",[],"restaurant",emptyCapabilities,"floor",false,false),false);
});
test("station and attendance routes cannot be swallowed by the sales snapshot prerequisite",()=>{
 const source=readRegressionSource("apps/web/zipple/src/business/Workspace.tsx","utf8");
 const gate=source.indexOf(":!data?<p>");
 for(const module of ["station","attendance"]){
  const needle=':tab==="'+module+'"?<';
  assert.ok(gate>0&&source.indexOf(needle)>0&&source.indexOf(needle)<gate,module);
  assert.equal(source.split(needle).length,2,module);
 }
});
test("native role controls use scoped cashier/order grants without relaxing manager operations",()=>{
 const source=readRegressionSource("apps/android/zipple/src/main/java/cm/naxa/zipple/ZippleBusinessWorkspace.kt","utf8");
 assert.match(source,/val canCashWrite=canCash&&snapshot/);
 // Offline draft editing and remote submission have different rights/freshness gates.
 assert.match(source,/val canOrderDraft=\(canServe\|\|canCash\)&&snapshot\?\.optJSONObject\("mode"\)!=null&&!busy&&session\.permits\(site\)&&ZippleSyncSession\.current===session&&draftReady&&!draftUncertain/);
 assert.match(source,/val canOrderWrite=canOrderDraft&&online&&snapshotVerified/);
 const cash=source.slice(source.indexOf('"cash"->{'),source.indexOf('"billing"->{'));
 assert.match(cash,/enabled=canCashWrite/);assert.doesNotMatch(cash,/enabled=canWrite/);
 const orders=source.slice(source.indexOf("val current=snapshot"));
 const controls=readRegressionSource("apps/android/zipple/src/main/java/cm/naxa/zipple/ZippleDiningTheme.kt","utf8");
 assert.match(orders,/DiningQuantity\([^]*?minOf\(1000,i.optInt\("available_qty"\)\),canOrderDraft,en\)\{next->persistCart/);
 assert.match(controls,/enabled=enabled&&\(if\(delta<0\)count>0 else count<limit\)/);
 assert.match(controls,/step\(-1,minus\)/);
 assert.match(controls,/step\(1,plus\)/);
 assert.match(orders,/Button\(enabled=canOrderWrite&&selected\.isNotEmpty\(\)/);
 assert.match(source,/val canWrite=canManage/);
});
test("public menu filtering preserves every catalog item including sold-out and uncategorized items",()=>{
 const items=[{id:"a",name:"Poulet",category:"Plats"},{id:"b",name:"Jus",category:"Boissons",available:false},{id:"c",name:"Eau"},{id:"d",name:"Riz",category:"Plats",variant:"Grande portion"}];
 assert.deepEqual(menuCategories(items),["Boissons","Plats"]);
 assert.deepEqual(visibleMenuItems(items,"",""),items);
 assert.deepEqual(visibleMenuItems(items,"","Boissons").map(i=>i.id),["b"]);
 assert.deepEqual(visibleMenuItems(items,"grande","Plats").map(i=>i.id),["d"]);
 assert.equal(items.length,4);
});

test("multiple assignments offer independent focus without granting new permissions",()=>{
 const cap={station:true,courier:true,posts:["kitchen"]};
 const roles=["server","cashier"];
 const f=experienceFocuses("staff",roles,cap,false);
 assert.deepEqual(f.map(x=>x.id),["service","cash","station","courier"]);
 assert.equal(f.find(x=>x.id==="station")?.profile.title,"Espace cuisine");
 assert.deepEqual(homeDestinations(f.find(x=>x.id==="cash")!.profile,["home","orders","cash","attendance","station","missions"]),["cash","orders","attendance"]);
 assert.equal(experienceAccess("staff",roles,"restaurant",cap,"station",false,false),true);
 assert.equal(experienceAccess("staff",roles,"restaurant",cap,"erp",false,false),false);
 assert.deepEqual(experienceFocuses("staff",[],emptyCapabilities,false),[]);
 assert.deepEqual(experienceFocuses("manager",roles,cap,false),[]);
 assert.deepEqual(experienceFocuses("staff",["cashier"],emptyCapabilities,false).map(x=>x.id),["cash"]);
});

import {CollaborationAdmission,collaborationModes} from "./CollaborationAdmission";
test("candidate QR explicitly preserves historical path and waits for server admission",()=>{
 assert.deepEqual(collaborationModes.map(m=>m.id),["M1","M2","M3"]);
 const html=renderToStaticMarkup(<CollaborationAdmission call={async()=>{throw Error("no network in render")}} online={true} en={false} onOrderAllowed={()=>{}}/>);
 assert.match(html,/Vérification de la table/);
 assert.doesNotMatch(html,/Commander pour tout le groupe/);
 const source=readRegressionSource("apps/web/zipple/src/business/GuestWorkspace.tsx","utf8");
 assert.match(source,/collaborationCandidate=false/);
 assert.match(source,/const collaboration=collaborationCandidate&&!demo&&!!guest&&menu\?\.channel==="table"/);
 assert.match(source,/!pending&&!menuVerified/);
 assert.match(source,/collaboration&&!admittedOrder&&!pending/);
});

import {CollaborativeTableStaff,validAdmissionChallenge} from "./CollaborativeTableStaff";
test("staff admission candidate waits for explicit activation, preserves historical table operations",()=>{
 assert.equal(validAdmissionChallenge("10000000-0000-0000-0000-000000000001"),true);
 for(const bad of ["", "123456","https://example.test","10000000-0000-0000-0000-00000000000Z"])assert.equal(validAdmissionChallenge(bad),false);
 const html=renderToStaticMarkup(<CollaborativeTableStaff sessionId="10000000-0000-0000-0000-000000000001" call={async()=>{throw Error("no network in render")}} en={false} disabled={false}/>);
 assert.match(html,/Activer ou retrouver la session collaborative/);
 assert.match(html,/disabled=""/);
 assert.doesNotMatch(html,/Participant validé/);
 const source=readRegressionSource("apps/web/zipple/src/business/Workspace.tsx","utf8");
 assert.match(source,/collaborationCandidate=false/);
 assert.match(source,/collaborationCandidate&&canTables&&x.session_id&&x.kind==="table"/);
 assert.match(source,/x.session_id\?"table_close":"table_open"/);
 const native=readRegressionSource("apps/android/zipple/src/main/java/cm/naxa/zipple/ZippleBusinessWorkspace.kt","utf8");
 assert.match(native,/collaborationCandidate:Boolean=false/);
 assert.match(native,/collaborationCandidate&&canTable&&active!=null&&x.optString\("kind"\)=="table"/);
});

import {CollaborativeCash,validGroupQuote} from "./CollaborativeCash";
test("cash candidate requires server quote, exact order identity and preserves historical controls",()=>{
 const id="10000000-0000-0000-0000-000000000001";
 const q={mode:"M1",group_ready:true,can_collect:true,review_required:false,group_due_xaf:15000,group_order_ids:[id],bill:{orders:[]}};
 assert.equal(validGroupQuote(q),true);
 for(const bad of [{...q,mode:"M2"},{...q,group_due_xaf:0},{...q,review_required:true},{...q,group_order_ids:[id,id]},{...q,group_order_ids:[]}])assert.equal(validGroupQuote(bad),false);
 const html=renderToStaticMarkup(<CollaborativeCash tables={[]} cash={id} call={async()=>{throw Error("no network in render")}} en={false} disabled={false} onRefresh={async()=>{}}/>);
 assert.match(html,/Additions collaboratives/);assert.doesNotMatch(html,/Règlement commun confirmé/);
 const source=readRegressionSource("apps/web/zipple/src/business/Workspace.tsx","utf8");
 assert.match(source,/collaborationCandidate&&canCash&&<CollaborativeCash/);
 assert.match(source,/<SplitBillWorkspace/);assert.match(source,/<CashDeskWorkspace/);assert.match(source,/call\("cash_record"/);
});

import {CollaborativeGuestBill,validGuestBill} from "./CollaborativeGuestBill";
test("guest bill has no invented payment state and retains individual receipt flow",()=>{
 const q={enabled:true,mode:"M3",order_count:2,paid_count:2,ordered_total_xaf:null,own_orders:[],groups:[]};
 assert.equal(validGuestBill(q),true);
 for(const bad of [{...q,paid_count:3},{...q,mode:"M4"},{...q,ordered_total_xaf:-1},{...q,groups:null}])assert.equal(validGuestBill(bad),false);
 const html=renderToStaticMarkup(<CollaborativeGuestBill call={async()=>{throw Error("no network in render")}} en={false} online={true}/>);
 assert.doesNotMatch(html,/Règlement commun confirmé/);
 const source=readRegressionSource("apps/web/zipple/src/business/GuestWorkspace.tsx","utf8");
 assert.match(source,/guest&&collaboration&&<CollaborativeGuestBill/);
 assert.match(source,/downloadGuestReceipt\(r.data,en\)/);
});

import {CollaborativeCashHistory} from "./CollaborativeCashHistory";
test("committed history does not represent absence as failed collection",()=>{
 const html=renderToStaticMarkup(<CollaborativeCashHistory call={async()=>{throw Error("no network in render")}} en={false} disabled={false}/>);
 assert.match(html,/Une opération absente ne prouve pas un échec/);
 assert.doesNotMatch(html,/Aucun règlement confirmé dans cet historique/);
 const web=readRegressionSource("apps/web/zipple/src/business/Workspace.tsx","utf8");
 assert.match(web,/collaborationCandidate&&canCash&&<CollaborativeCashHistory/);
 const native=readRegressionSource("apps/android/zipple/src/main/java/cm/naxa/zipple/ZippleBusinessWorkspace.kt","utf8");
 assert.match(native,/ZippleCollaborativeCashHistory\(api,session,site,en,online/);
});

test("organizer recovery is restricted to management and retains the normal admission flow",()=>{
 const args={sessionId:"10000000-0000-0000-0000-000000000001",call:async()=>{throw Error("no network in render")},en:false,disabled:false};
 const ordinary=renderToStaticMarkup(<CollaborativeTableStaff {...args}/>);
 assert.match(ordinary,/Activer ou retrouver la session collaborative/);
 assert.doesNotMatch(ordinary,/Remplacer l’organisateur/);
 const web=readRegressionSource("apps/web/zipple/src/business/CollaborativeTableStaff.tsx","utf8");
 assert.match(web,/canRecover=false/);
 assert.match(web,/if\(!canRecover\|\|disabled/);
 assert.match(web,/recovery\.current=\{table_session_id:sessionId,challenge:challenge\.trim\(\),request_id:crypto\.randomUUID\(\),reason:reason\.trim\(\)\}/);
 assert.doesNotMatch(web,/await call\("collaboration_approve",\{table_session_id:sessionId,challenge:body.challenge\}\)/);
 assert.match(web,/await call\("collaboration_recover",body\)/);
 assert.match(web,/Avant toute commande uniquement/);
 const parent=readRegressionSource("apps/web/zipple/src/business/Workspace.tsx","utf8");
 assert.match(parent,/canRecover=\{canManage\}/);
 const native=readRegressionSource("apps/android/zipple/src/main/java/cm/naxa/zipple/ZippleCollaborativeTableStaff.kt","utf8");
 assert.match(native,/val canRecover=session.role in setOf\("promoteur","manager"\)/);
 assert.match(native,/pendingRecovery\?:JSONObject/);
 assert.match(native,/api.call\(session,site,"collaboration_recover",body\)==true/);
});

test("Android keeps institutional colors in both themes and a role-scoped responsive home",()=>{
 const root=readRegressionSource("apps/android/zipple/src/main/java/cm/naxa/zipple/MainActivity.kt","utf8");
 const theme=readRegressionSource("apps/android/zipple/src/main/java/cm/naxa/zipple/ZippleDiningTheme.kt","utf8");
 assert.match(root,/MaterialTheme\(colorScheme=DiningInk.scheme\(dark\),typography=diningType\)/);
 assert.match(theme,/val night = Color\(0xFF0E224D\)/);
 assert.match(theme,/val sale = Color\(0xFFF56202\)/);
 assert.match(theme,/if \(dark\) darkColorScheme\(/);
 assert.match(theme,/lightColorScheme\(\s*primary=night,onPrimary=white/);
 assert.doesNotMatch(theme,/dynamic(Light|Dark)ColorScheme\(/);
 const native=readRegressionSource("apps/android/zipple/src/main/java/cm/naxa/zipple/ZippleBusinessWorkspace.kt","utf8");
 const policy=readRegressionSource("apps/android/zipple/src/main/java/cm/naxa/zipple/ZippleNavigationPolicy.kt","utf8");
 assert.match(native,/val projection=zippleNavigationProjection\(destinations.map\{it.id\},priority\)/);
 assert.match(policy,/distinct\(\)\.filter \{ it in allowed && it != ZippleRoute.PROFILE \}\.take\(4\)/);
 assert.match(native,/val primary=projection.primary.mapNotNull/);
 assert.match(native,/val essentials=primary\.filter/);
 assert.match(native,/FlowRow\(Modifier.fillMaxWidth\(\),horizontalArrangement=Arrangement.spacedBy\(12.dp\)\)\{\s*essentials.filter/);
 assert.match(native,/val quick=essentials.firstOrNull/);
 assert.match(native,/when\(zippleSafeRoute\(renderRoute,projection.allowed\).id\)/);
 assert.match(policy,/requested.takeIf \{ it in allowed \} \?: ZippleRoute.HOME/);
 const drawer=readRegressionSource("apps/android/zipple/src/main/java/cm/naxa/zipple/ZippleServiceNavigation.kt","utf8");
 assert.match(native,/ServiceDirectory\(secondary\.mapNotNull/);
 assert.match(native,/if\(key in currentAllowed\)secondary.firstOrNull/);
 assert.match(drawer,/links.distinctBy\{it.first\}.filter/);
 assert.match(drawer,/items\(entries,key=/);
 assert.match(drawer,/onClick=\{open\(key\)\}/);
});

test("dining universes use published posts or explicit category and preserve all items",()=>{
 const items=[{id:"a",post:"kitchen"},{id:"b",post:"bar"},{id:"c"},{id:"d",post:"bar",available:false}];
 assert.deepEqual(diningUniverses(items,"restaurant"),["all","kitchen","bar"]);
 assert.deepEqual(diningUniverseItems(items,"restaurant","bar").map(i=>i.id),["b","d"]);
 assert.deepEqual(diningUniverseItems(items,"restaurant","all"),items);
 assert.deepEqual(diningUniverses(items,"snack_bar"),["all","bar"]);
 assert.deepEqual(diningUniverseItems(items,"snack_bar","bar").map(i=>i.id),["b","d"]);
 assert.deepEqual(diningUniverses([{id:"b",category:"Boissons"}],"restaurant"),["all","bar"]);
});
test("Android bounded drawer and bottom navigation preserve site and account controls",()=>{
 const root=readRegressionSource("apps/android/zipple/src/main/java/cm/naxa/zipple/MainActivity.kt","utf8");
 assert.match(root,/enableEdgeToEdge\(\)/);
 assert.match(root,/if\(current!=null&&unlocked\)\{\s*Column\(Modifier.fillMaxSize\(\).safeDrawingPadding\(\)/);
 assert.match(root,/Box\(Modifier.weight\(1f\).fillMaxWidth\(\)\)/);
 assert.match(root,/accountControls=accountControls,onHelp=\{supportOpen=true\}/);
 for(const control of ["Synchroniser","Verrouiller","Déconnexion","Établissement autorisé"])assert.ok(root.includes(control));
 const native=readRegressionSource("apps/android/zipple/src/main/java/cm/naxa/zipple/ZippleBusinessWorkspace.kt","utf8");
 assert.match(native,/ModalNavigationDrawer\(drawerState=drawerState/);
 const bar=readRegressionSource("apps/android/zipple/src/main/java/cm/naxa/zipple/ZippleServiceNavigation.kt","utf8");
 assert.match(native,/ProfessionalBar\(primary.mapNotNull/);
 assert.match(native,/if\(key in currentAllowed\)\{[\s\S]*primary.firstOrNull\{it.id==key.id\}/);
 assert.match(bar,/val active=current==key/);
 assert.match(bar,/NavigationBarItem\(selected=active,onClick=\{open\(key\)\}/);
 assert.match(native,/accountControls\(\)/);
 assert.match(native,/PredictiveBackHandler\(enabled=!ZIPPLE_NAV3_HOST&&zippleShouldHandleBack\(route,drawerState.isOpen\)\)/);
 const policy=readRegressionSource("apps/android/zipple/src/main/java/cm/naxa/zipple/ZippleNavigationPolicy.kt","utf8");
 assert.match(policy,/!drawerOpen && route != ZippleRoute.HOME/);
});

import {ActivityChoice,ActivityGate,localExperienceCandidate,verifiedActivity,personalContextAction} from "./ActivityGate";
test("activity preference never creates a role or activates hosted candidate",()=>{
 const restaurant={configured:true,space:"restaurant",role:"staff",business_access:true};
 assert.equal(verifiedActivity(restaurant,"staff"),"restaurant");
 assert.equal(verifiedActivity({...restaurant,space:"snack_bar"},"staff"),"snack_bar");
 assert.equal(verifiedActivity(restaurant,"manager"),null);
 assert.equal(verifiedActivity({...restaurant,space:"bar"},"staff"),null);
 assert.equal(verifiedActivity({configured:false,space:null,role:"staff"},"staff"),null);
 assert.equal(verifiedActivity({configured:false,space:null,role:"promoteur"},"promoteur"),"unconfigured");
 assert.equal(localExperienceCandidate("https://localhost:54321/zipple-business",true,"true"),true);
 for(const base of ["https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/zipple-business","https://localhost.evil.test:54321/zipple-business"])assert.equal(localExperienceCandidate(base,true,"true"),false);
 assert.equal(localExperienceCandidate("https://localhost:54321/zipple-business",false,"true"),false);
 const html=renderToStaticMarkup(<ActivityChoice value={null} onChange={()=>{}} en={false}/>);
 assert.match(html,/Restaurant-Bar/);assert.match(html,/Snack-Bar/);
 const args={base:"",token:"test",site:"test",role:"staff",online:true,activity:null,onActivity:()=>{},en:false};
 assert.doesNotMatch(renderToStaticMarkup(<ActivityGate {...args} enabled={true}><p>PROTECTED_WORKSPACE</p></ActivityGate>),/PROTECTED_WORKSPACE/);
 assert.match(renderToStaticMarkup(<ActivityGate {...args} enabled={false}><p>PROTECTED_WORKSPACE</p></ActivityGate>),/PROTECTED_WORKSPACE/);
});

test("unverified business context does not hide independent profile or authorize business routes",()=>{
 const args={base:"",token:"test",site:"test",role:"staff",online:true,activity:null,onActivity:()=>{},en:false};
 const html=renderToStaticMarkup(<ActivityGate {...args} enabled><p>PROTECTED_WORKSPACE</p></ActivityGate>);
 assert.match(html,/Mon profil/);assert.doesNotMatch(html,/PROTECTED_WORKSPACE/);
 assert.equal(personalContextAction("workspace_snapshot",{page:"profile"}),true);
 assert.equal(personalContextAction("workspace_write",{operation:"profile_save"}),true);
 assert.equal(personalContextAction("own_preferences",{}),true);
 assert.equal(personalContextAction("own_history",{}),true);
 for(const action of ["snapshot","erp_snapshot","cash_record","order_create","experience_context"])assert.equal(personalContextAction(action,{}),false);
 assert.equal(personalContextAction("workspace_snapshot",{page:"team"}),false);
 assert.equal(personalContextAction("workspace_write",{operation:"team_save"}),false);
});

import {specialistRoles,SpecialistWorkspace} from "./SpecialistWorkspace";
test("specialist home is a separate server-evidenced projection",()=>{
 assert.deepEqual(specialistRoles({space:"restaurant",roles:["stock","security","plonge","manager"]}),["stock","plonge","security"]);
 assert.deepEqual(specialistRoles({space:"snack_bar",roles:["plonge","stock"]}),["stock"]);
 assert.deepEqual(specialistRoles({roles:["manager"]}),[]);
 assert.equal(renderToStaticMarkup(<SpecialistWorkspace base="" token="" site="" role="staff" online={false} en={false}/>),"");
});

test("candidate collection writes intention before settlement and exposes manual recovery",()=>{
 const web=readRegressionSource("apps/web/zipple/src/business/CollaborativeCash.tsx","utf8");
 const native=readRegressionSource("apps/android/zipple/src/main/java/cm/naxa/zipple/ZippleCollaborativeCash.kt","utf8");
 for(const source of [web,native]){assert.ok(source.indexOf('"collaboration_intent_prepare"')<source.indexOf('"collaboration_intent_resume"'));assert.doesNotMatch(source,/"collaboration_collect",/)}
 const history=renderToStaticMarkup(<CollaborativeCashHistory call={async()=>{throw Error("no network on render")}} en={false} disabled={false}/>);
 assert.match(history,/Retrouver mes opérations en attente/);
 assert.doesNotMatch(history,/Reprendre la même confirmation/);
});

import {countMilli,SpecialistCounts,SpecialistTask} from "./SpecialistOperations";
test("physical count conversion and supervised controls are explicit",()=>{
 for(const [s,n] of [["0",0],["1,25",1250],["0.001",1],["1000000",1000000000]] as const)assert.equal(countMilli(s),n);
 for(const s of ["","-1","1e3","0.0001","1000000.001","1.2.3"])assert.equal(countMilli(s),null);
 const call=async()=>{throw Error("no call during render")};
 assert.match(renderToStaticMarkup(<SpecialistCounts call={call} en={false} manage={false}/>),/Mes comptages physiques/);
 assert.match(renderToStaticMarkup(<SpecialistCounts call={call} en={false} manage/>),/Inventaires à contrôler/);
 assert.match(renderToStaticMarkup(<SpecialistTask task={{id:"task",state:"open",title:"Ronde",detail:"Fixture"}} role="security" call={call} en={false} onChange={()=>{}}/>),/Commencer/);
});

import {FinanceRead,SalesRead} from "./SpecialistOffice";
test("accountant and commercial candidate cards are distinct",()=>{
 assert.deepEqual(specialistRoles({space:"snack_bar",roles:["accountant","sales","plonge"]}),["accountant"]);
 assert.deepEqual(specialistRoles({space:"restaurant",roles:["accountant","sales","plonge"]}),["plonge","accountant","sales"]);
 assert.deepEqual(specialistRoles({space:null,roles:["sales"]}),[]);
 const call=async()=>{throw Error("no call during render")};
 assert.match(renderToStaticMarkup(<FinanceRead call={call} en={false}/>),/Journaux et balance/);
 assert.match(renderToStaticMarkup(<SalesRead call={call} en={false} manage={false}/>),/Mon portefeuille commercial/);
});

import {CollaborativeReview} from "./CollaborativeReview";
test("supervised cash review requires explicit action, no automatic refund or receipt",()=>{
 const v=renderToStaticMarkup(<CollaborativeReview call={async()=>{throw Error("no call during render")}} en={false} disabled={false}/>);
 assert.match(v,/Contrôle des règlements en attente/);assert.match(v,/ne rembourse pas/);assert.doesNotMatch(v,/Libérer sans encaissement/);
});

import {ExperienceHome} from "./ExperienceShell";
test("polished home presents at most three authorized actions and accessible empty state",()=>{const actions=[{id:"cash",title:"Caisse",desc:"Encaisser"},{id:"orders",title:"Commandes",desc:"Servir"},{id:"attendance",title:"Pointage",desc:"Présence"},{id:"other",title:"Ne pas afficher",desc:"Other"}];const v=renderToStaticMarkup(<ExperienceHome actions={actions} en={false} onNavigate={()=>{}}/>);assert.match(v,/À portée de main/);assert.match(v,/Caisse/);assert.match(v,/Commandes/);assert.doesNotMatch(v,/Ne pas afficher/);assert.match(renderToStaticMarkup(<ExperienceHome actions={[]} en={false} onNavigate={()=>{}}/>),/espaces attribués/)});

test("Cameroon dining: grill-only snack builder and published beverage families",()=>{const items=[{id:"fish",category:"Grillades",post:"snack"},{id:"burger",category:"Sandwichs",post:"snack"},{id:"beer",category:"Boissons",subcategory:"Bières",post:"snack"},{id:"juice",category:"Jus naturels",post:"snack"},{id:"wine",category:"Champagnes",post:"snack"},{id:"whisky",category:"Spiritueux",post:"snack"},{id:"unknown",name:"Whisky surprise",category:"Plats",post:"snack"}];assert.deepEqual(diningUniverses(items,"snack_bar"),["all","grill","snack","bar"]);assert.deepEqual(diningUniverseItems(items,"snack_bar","grill").map(i=>i.id),["fish"]);assert.deepEqual(beverageFamilies(items),["cold","juice","wine","spirits"]);assert.equal(beverageFamily(items[6]),null);assert.equal(isGrillItem(items[1]),false);assert.deepEqual(diningUniverseItems(items,"snack_bar","all"),items);assert.deepEqual(diningUniverses([items[1]],"snack_bar"),["all","snack"]);});

import {DiningDisplay,MenuAppearance} from "./DiningDisplay";
test("grill universe works for restaurants and snack bars only when published",()=>{const items=[{id:"a",category:"Grillades",post:"kitchen"},{id:"b",category:"Plats",post:"kitchen"}];assert.deepEqual(diningUniverses(items,"restaurant"),["all","kitchen","grill"]);assert.deepEqual(diningUniverseItems(items,"restaurant","grill").map(x=>x.id),["a"]);assert.deepEqual(diningUniverses([items[1]],"restaurant"),["all","kitchen"]);assert.deepEqual(diningUniverseItems(items,"restaurant","all"),items);assert.match(renderToStaticMarkup(<MenuAppearance value="classic" onChange={()=>{}} en={false}/>),/Carte classique/);assert.match(renderToStaticMarkup(<DiningDisplay universe="bar" family="wine" en={false}/>),/Cave/);assert.match(renderToStaticMarkup(<DiningDisplay universe="grill" family="" en={false}/>),/Grillades/);});

import {parseDesign,ink,menuQrLink} from "./VenueDesign";
test("venue branding validates colors and QR never embeds private access token",()=>{const d=parseDesign({site_name:"Fixture",revision:1,primary_color:"#FFFFFF",accent_color:"#000000",style:"express",logo:null,cover:null});assert.equal(ink(d.primary_color),"#111111");assert.equal(ink("#000000"),"#ffffff");assert.throws(()=>parseDesign({...d,primary_color:"url(x)"}));assert.equal(menuQrLink("guest-secret","https://zipple.pages.dev"),null);assert.equal(menuQrLink("a".repeat(64),"https://zipple.pages.dev"),"https://zipple.pages.dev/#table="+"a".repeat(64));});

import {ImmersivePreview,sceneItems} from "./ImmersivePreview";
import {sceneSlots,fitScenePhoto,localReferenceTexture,sceneRasterSize,SCENE_GPU_GEOMETRY_BUDGET,SCENE_GPU_TEXTURE_EDGE} from "./DiningScene";
test("immersive stage uses only supplied ids and bounded geometry; missing images remain explicit",()=>{assert.equal(sceneItems(Array.from({length:12},(_,i)=>({id:String(i),name:"Item "+i}))).length,6);assert.equal(sceneItems([{id:"a",name:"A"},{id:"a",name:"duplicate"}]).length,1);assert.equal(sceneSlots(20,"chef").length,6);const html=renderToStaticMarkup(<ImmersivePreview mode="grill" items={[{id:"x",name:"Poisson braisé",available:true}]} en={false}/>);assert.match(html,/Photo non disponible/);assert.match(html,/Explorer en 3D/);assert.doesNotMatch(html,/data:image/)});

import {illustrativeModel,makeModel} from "./DiningModels";
test("original procedural models are bounded, finite and never guess a branded reference",()=>{assert.equal(illustrativeModel("Ndolé"),"ndole");assert.equal(illustrativeModel("Poisson braisé"),"fish");assert.equal(illustrativeModel("Whisky"),"whisky");assert.equal(illustrativeModel("Whisky marque inconnue"),null);for(const k of ["ndole","eru","mbongo","koki","kondre","poulet-dg","fish","chicken","pork","soya","beef","shrimp","plantain","rice","miondo","manioc","fries","sauce","wine","champagne","whisky","beer","juice","water","soda"] as const){const meshes=makeModel(k);assert.ok(meshes.length>0);assert.ok(meshes.reduce((s,m)=>s+m.v.length/5,0)<60000);assert.ok(meshes.every(m=>m.v.length%15===0&&m.v.every(Number.isFinite)));}});

import {pngCutout} from "./VenueDesign";
test("cutout media rejects opaque JPEG and arbitrary input; explicit PNG signature only",()=>{assert.equal(pngCutout("/9j/abcd"),false);assert.equal(pngCutout("data:image/png;base64,abc"),false);assert.equal(pngCutout(null),false);});

test("real transparent PNG fixture passes the frontend signature check",()=>assert.equal(pngCutout("iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAYAAABccqhmAAABPklEQVR42u3UMQ0AAAjAMKQhDedggI+LpE1mYdGVfSmAvwwADMAAwAAMAAzAAMAADAAMwADAAAwADMAAwAAMAAzAAMAAAAMADAAwAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADYDFNQvh9e5MnvAAAAAElFTkSuQmCC"),true));

import {referenceId,approvedReferences,referenceCandidates,createReferenceLoader} from "./DiningReferences";
test("reference catalog is distinct from commerce; exact matching and provenance enforced",()=>{assert.equal(referenceId("Ndolé"),"ndole");assert.equal(referenceId("Ndolé royal de la maison"),null);assert.equal(referenceId("Whisky marque"),null);assert.ok(referenceCandidates.length>=90);assert.deepEqual(approvedReferences({references:[{id:"ndole",path:"https://untrusted.test/a.jpg"}]}),[]);});

test("reference packs never substitute branded beverages with generic glasses",()=>{assert.equal(referenceId("Whisky"),"whisky-glass");assert.equal(referenceId("Johnnie Walker Black Label"),null);assert.equal(referenceId("Castel Beer"),null);assert.equal(referenceId("Champagne"),"champagne-glass");});

test("reference manifest retries transient errors and caches only a validated pack",async()=>{
 const good={id:"ndole",file:"Plat de ndolè au poulet dans un restaurant camerounais.jpg",author:"Mbiappa William",license:"CC0-1.0",path:"/assets/dining-reference/ndole-51979e71bbe46a6b.webp",source:"https://commons.wikimedia.org/wiki/File:Plat_de_ndol%C3%A8_au_poulet_dans_un_restaurant_camerounais.jpg",license_url:"https://creativecommons.org/publicdomain/zero/1.0/",modifications:"WebP"};
 let calls=0;
 const load=createReferenceLoader(async()=>{calls++;if(calls===1)return new Response(null,{status:503});if(calls===2)return new Response(JSON.stringify({references:[]}));return new Response(JSON.stringify({references:[good]}));});
 assert.deepEqual(await load(),[]);assert.deepEqual(await load(),[]);
 const p=load();assert.equal(load(),p);
 assert.equal((await p)[0].id,"ndole");assert.equal((await load())[0].id,"ndole");assert.equal(calls,3);
});

test("ALPHA navigation deduplicates authorized destinations across priority and secondary groups",()=>{
 const profile=experienceProfile("staff",["server"],false);
 const html=renderToStaticMarkup(<ExperienceNavigation profile={profile} destinations={[{id:"home",label:"Accueil"},{id:"orders",label:"Commandes"},{id:"orders",label:"Commandes"},{id:"planning",label:"Planning"},{id:"profile",label:"Mon profil"}]} groups={[{title:"Équipe",ids:["planning"]},{title:"Autres",ids:["planning"]}]} active="orders" onNavigate={()=>{}} en={false}/>);
 assert.equal((html.match(/>Commandes<\/button>/g)??[]).length,1);
 assert.equal((html.match(/>Planning<\/button>/g)??[]).length,1);
 assert.equal((html.match(/aria-current="page"/g)??[]).length,1);
 assert.doesNotMatch(html,/Mon profil|Autres destinations/);
});

import {dashboardPresentation} from "./ExperienceShell";
test("dashboard presentation distinguishes confirmed specialist roles without changing access or priority",()=>{
 const base=experienceProfile("staff",[],false);const ctx={space:"restaurant",roles:["stock"],siteCount:0};
 const stock=dashboardPresentation(base,"staff","restaurant",ctx,false);assert.equal(stock.title,"Gestion des stocks");assert.equal(stock.tone,"stock");assert.deepEqual(stock.priority,base.priority);
 assert.equal(dashboardPresentation(base,"staff","snack_bar",{...ctx,roles:["plonge"]},false).title,base.title);
 assert.equal(dashboardPresentation(base,"staff","restaurant",null,false).title,base.title);
 assert.equal(dashboardPresentation(base,"staff","restaurant",{...ctx,roles:["security","stock"]},false).title,"Mes métiers");
 assert.equal(dashboardPresentation(base,"staff","restaurant",{...ctx,roles:["unknown","__proto__"]},false).title,base.title);
 assert.equal(dashboardPresentation(base,"staff","snack_bar",{...ctx,space:"snack_bar",roles:["security"]},true).title,"Security workspace");
 assert.equal(dashboardPresentation(base,"staff","snack_bar",{...ctx,roles:["security"]},false).title,base.title);
 assert.equal(dashboardPresentation(experienceProfile("staff",["cashier"],false),"staff","restaurant",ctx,false).tone,"cash");
 assert.equal(dashboardPresentation(experienceProfile("promoteur",[],false),"promoteur","restaurant",{...ctx,siteCount:2},false).intro,"Pilotez vos établissements autorisés.");
 assert.equal(experienceAccess("staff",[],"restaurant",emptyCapabilities,"cash",false,false),false);
});

// P2 pin acceptance: exact new references and existing alias; brand gap remains intentionally unresolved.
test("reviewed Bulk 2 photos map exact labels, not an unknown dish or drink brand",()=>{
 const expected:Record<string,string>={"Sauce arachide":"p1-03-2","Bâton de manioc":"p1-14-1","Water fufu":"p1-15-2","Macabo":"p1-16-1","Ignames":"p1-17-1","Hamburger":"p1-21-1","Spaghetti":"p1-22-1","Glace":"p1-24-1","Eau minérale":"p1-25-1","Thé":"p1-29-2","Vin blanc":"p1-41-1","Vin rosé":"p1-42-2","Cognac":"p1-43-2","Rhum":"p1-44-1","Liqueur":"p1-47-1","Salade":"mixed-salad"};
 for(const [label,id] of Object.entries(expected))assert.equal(referenceId(label),id,label);
 assert.ok(referenceCandidates.filter(x=>referenceId(x)!==null).length>=81);
 for(const label of ["33 Export","Castel Beer","Beaufort","Mützig","Guinness","Isenbeck","Doppel Munich","TOP","D'jino","Malta Guinness","Vimto","Sauce maison"])assert.equal(referenceId(label),null,label);
});

test("Android Nav3 candidate uses the real workspace host and avoids duplicate back handlers",()=>{
 const native=readRegressionSource("apps/android/zipple/src/main/java/cm/naxa/zipple/ZippleBusinessWorkspace.kt","utf8");
 const host=readRegressionSource("docs/apps/zipple/n2-n5/ZippleRouteHostNav3.kt","utf8");
 assert.match(native,/ZippleRouteHost\(effectiveRoute,projection.allowed,drawerState.isOpen/);
 assert.match(host,/NavDisplay\(/);
 assert.match(host,/key==latestRoute && key in latestAllowed/);
 assert.match(host,/zippleCanCommitBack\(safe,latestRoute,latestAllowed,latestDrawer\)/);
 assert.match(host,/safe==ZippleRoute.HOME\|\|drawerOpen/);
});

 test("immersive reference textures keep proportions, reject remote URLs and obey GPU size bounds",()=>{
 assert.deepEqual(fitScenePhoto(1920,1080,960,960),[960,540]);assert.deepEqual(fitScenePhoto(600,1200,960,960),[480,960]);assert.deepEqual(fitScenePhoto(0,100,1,1),[0,0]);assert.deepEqual(fitScenePhoto(Infinity,100,1,1),[0,0]);
 const landscape=fitScenePhoto(1600,900,1.02,.61);assert.ok(Math.abs(landscape[0]/landscape[1]-1600/900)<1e-9);assert.ok(landscape[0]<=1.02&&landscape[1]<=.61);
 assert.equal(localReferenceTexture("/assets/dining-reference/ndole-51979e71bbe46a6b.webp"),true);for(const path of ["https://evil.test/a.webp","//evil.test/a.webp","/assets/dining-reference/../a.webp","/assets/dining-reference/ndole-51979e71bbe46a6b.webp?x=1"])assert.equal(localReferenceTexture(path),false,path);
 });

import {decodeDiningScan,scanSourceFor,approvedDiningScans} from "./DiningScanMesh";
test("scan review decoder is bounded and never maps an ingredient to a prepared dish",()=>{
 const bytes=new ArrayBuffer(3000),view=new DataView(bytes);view.setInt16(0,16383,true);view.setInt16(2,32767,true);view.setInt16(6,16383,true);
 const v=decodeDiningScan(bytes,100);assert.equal(v.length,1500);assert.equal(v[1],1);assert.ok(v[0]>.49&&v[0]<.51);
 assert.throws(()=>decodeDiningScan(bytes,99));assert.throws(()=>decodeDiningScan(bytes,20001));view.setInt16(0,32767,true);assert.throws(()=>decodeDiningScan(bytes,100));
 assert.equal(scanSourceFor("Croissant"),"3DPastry001");assert.equal(scanSourceFor("Mangue"),"3DMango001");assert.equal(scanSourceFor("Jus de mangue"),null);assert.equal(scanSourceFor("Ndolé"),null);assert.equal(scanSourceFor("Croissant au chocolat"),null);
});

test("approved scan manifest rejects unapproved, forged and duplicate records",()=>{
 const asset="3DPastry001",sha="a".repeat(64),tex="b".repeat(64);const row={asset,aliases:["Croissant"],mesh:asset+"-"+sha.slice(0,16)+".mesh",texture:asset+"-"+tex.slice(0,16)+".webp",mesh_sha256:sha,texture_sha256:tex,mesh_bytes:3000,texture_bytes:1000,triangles:100,author:"ambientCG",source:"https://ambientcg.com/view?id="+asset,license:"CC0-1.0",license_url:"https://creativecommons.org/publicdomain/zero/1.0/",status:"approved"};
 assert.deepEqual(approvedDiningScans({scans:[row,row]}),[row]);
 for(const bad of [{...row,status:"review-only"},{...row,aliases:["Ndolé"]},{...row,mesh:"https://evil.test/x"},{...row,asset:"__proto__"},{...row,triangles:20001},{...row,license:"unknown"}])assert.deepEqual(approvedDiningScans({scans:[bad]}),[]);
 assert.deepEqual(sceneSlots(4,"chef")[0],[0,.49,0]);
});

import {CounterBuilder,counterQuantity} from "./CounterBuilder";
import {isSnackItem,isSaladItem} from "./guest-menu-view.mjs";
test("counter quantities are bounded, respect availability and pending order lock",()=>{
 assert.equal(counterQuantity(0,1,true,false),1);assert.equal(counterQuantity(1,-1,true,false),0);assert.equal(counterQuantity(0,-1,true,false),0);assert.equal(counterQuantity(1000,1,true,false),1000);
 assert.equal(counterQuantity(3,1,false,false),3);assert.equal(counterQuantity(3,-1,false,false),2);
 assert.equal(counterQuantity(2,1,true,true),2);assert.equal(counterQuantity(2,-1,true,true),2);assert.equal(counterQuantity(2,50,true,false),2);
 const html=renderToStaticMarkup(<CounterBuilder universe="grill" items={[{id:"a",name:"Poulet",price_xaf:3500,available:true},{id:"b",name:"Frites",price_xaf:500,available:false}]} cart={{a:1}} priceFor={i=>i.price_xaf} locked={false} en={false} onStep={()=>{}} onConfigure={()=>{}}/>);
 assert.match(html,/Votre sélection de grillades/);assert.match(html,/Augmenter la quantité : Poulet/);assert.match(html,/Épuisé/);assert.match(html.replace(/\s/g,""),/3500/);
});
test("snack universe contains only explicit snack posts outside grill and beverages",()=>{
 const snack={id:"s",post:"snack",category:"Sandwichs"},grill={id:"g",post:"snack",category:"Grillades"},drink={id:"b",post:"snack",category:"Boissons"},meal={id:"m",post:"kitchen",category:"Plats"};
 assert.equal(isSnackItem(snack),true);assert.equal(isSnackItem(grill),false);assert.equal(isSnackItem(drink),false);assert.equal(isSnackItem(meal),false);
 const items=[snack,grill,drink,meal];assert.deepEqual(diningUniverses(items,"snack_bar"),["all","grill","snack","bar"]);assert.deepEqual(diningUniverseItems(items,"snack_bar","snack"),[snack]);assert.ok(!diningUniverses(items,"restaurant").includes("snack"));
 const html=renderToStaticMarkup(<GuestStudio itemName="Sandwich" groups={[]} selected={{}} onChange={()=>{}} en={false} disabled={false} snack={true} grill={false} price={1500}/>);assert.match(html,/Votre snack/);assert.match(html,/data-workbench="snack"/);assert.match(html,/data-scene="snack"/);
});

test("Salad Builder is catalogue-scoped and never invents ingredients or prices",async()=>{
 const salad={id:"s",post:"kitchen",category:"Salades"},fruit={id:"f",post:"snack",category:"Desserts",subcategory:"Salades de fruits"},drink={id:"b",post:"bar",category:"Boissons",subcategory:"Salades"},unknown={id:"x",post:"kitchen",category:"Plats",name:"Salade mystère"};
 assert.equal(isSaladItem(salad),true);assert.equal(isSaladItem(fruit),true);assert.equal(isSnackItem(fruit),false);assert.equal(isSaladItem(drink),false);assert.equal(isSaladItem(unknown),false);
 assert.deepEqual(diningUniverseItems([salad,fruit,drink,unknown],"restaurant","salad"),[salad,fruit]);assert.ok(diningUniverses([fruit],"snack_bar").includes("salad"));assert.ok(!diningUniverses([salad],"unknown").includes("salad"));
 for(const space of ["restaurant","snack_bar"] as const){
  const api=createGuestDemo(space),menu=(await api("guest_open",{qr:"demo"})).menu!,item=menu.menu.find(i=>i.id==="demo-9")!,groups=item.groups!;
  const selected={"salad-base":"salad-lettuce","salad-vegetables":"salad-tomato","salad-protein":"salad-egg","salad-sauce":"salad-dressing"};
  assert.equal(choicesValid(groups,{}),false);assert.equal(choicesValid(groups,{...selected,"salad-vegetables":"salad-avocado"}),false);assert.equal(choiceDelta(groups,selected),600);
  const html=renderToStaticMarkup(<GuestStudio itemId={item.id} itemName={item.name} groups={groups} selected={selected} onChange={()=>{}} en={false} disabled={false} snack={false} salad price={item.price_xaf}/>);
  assert.match(html,/data-studio="salad"/);assert.match(html,/data-scene="salad"/);assert.match(html,/Composition de la salade/);assert.match(html,/Retirer Tomate/);assert.match(html,/Épuisé/);assert.match(html,/Composition prête/);
  const body={request_id:"salad-"+space,lines:[{item_id:item.id,qty:2,choices:serializeChoices(groups,selected)}]};
  assert.equal((await api("guest_order_create",body)).data.total_xaf,4800);
 }
 for(const name of ["Laitue","Chou","Tomate","Concombre","Carotte","Avocat","Œuf","Maïs","Fromage","Olives","Thon","Vinaigrette"]){const model=illustrativeModel(name);assert.ok(model,name);assert.ok(makeModel(model!).every(m=>m.v.length%15===0&&m.v.every(Number.isFinite)));}
 assert.equal(illustrativeModel("Salade mystère"),null);assert.deepEqual(sceneSlots(6,"salad")[0],[0,.49,0]);
});

test("immersive raster and geometry budgets are finite and bounded across displays",()=>{
 assert.deepEqual(sceneRasterSize(0),[480,317]);assert.deepEqual(sceneRasterSize(NaN),[480,317]);assert.deepEqual(sceneRasterSize(100),[240,158]);assert.deepEqual(sceneRasterSize(412),[412,272]);assert.deepEqual(sceneRasterSize(4000),[720,475]);
 assert.equal(SCENE_GPU_GEOMETRY_BUDGET,16*1024*1024);assert.equal(SCENE_GPU_TEXTURE_EDGE,768);
 const source=readRegressionSource("apps/web/zipple/src/business/DiningScene.ts","utf8");
 assert.match(source,/gl\.STATIC_DRAW/);assert.match(source,/cachedBytes\+data.byteLength<=SCENE_GPU_GEOMETRY_BUDGET/);assert.match(source,/for\(const m of stage\)draw/);assert.match(source,/scanLight/);assert.match(source,/resizeObserver\?\.disconnect/);
 const preview=readRegressionSource("apps/web/zipple/src/business/ImmersivePreview.tsx","utf8");assert.match(preview,/zipple:immersive-owner/);assert.match(preview,/renderer.current\?\.dispose/);
});

import {ERP_OFFLINE_ACTIONS,validateOfflineErpIntent,canQueueOfflineErp,canReadOfflineSnapshot} from "../offline-policy";
test("offline policy accepts exactly five existing ERP intent schemas and no credentials or confirmations",()=>{
 const expense={category:"rent",label:"Test",method:"cash",amount_xaf:1500,reference:"R1",expense_date:"2026-12-08"};
 const fixtures:Record<string,Record<string,unknown>>={produce:{item_id:"item",servings:5,expected_version:2},lot_receive:{ingredient_id:"i",label:"L1",supplier:"Supplier",qty_milli:1000,cost_xaf:500,expires_on:null},count_lot:{lot_id:"l",expected_milli:1000,counted_milli:900,reason:"Counted stock"},expense_record:expense,expense_submit:expense};
 assert.deepEqual([...ERP_OFFLINE_ACTIONS].sort(),Object.keys(fixtures).sort());
 for(const [action,payload] of Object.entries(fixtures)){assert.doesNotThrow(()=>validateOfflineErpIntent(action,payload));assert.throws(()=>validateOfflineErpIntent(action,{...payload,access_token:"not-a-real-token"}));assert.throws(()=>validateOfflineErpIntent(action,{}));}
 for(const action of ["guest_order_create","payment_confirm","cash_close","login","erp_review_discard","__proto__"])assert.throws(()=>validateOfflineErpIntent(action,{}));
 assert.throws(()=>validateOfflineErpIntent("produce",{...fixtures.produce,servings:10001}));
 assert.throws(()=>validateOfflineErpIntent("count_lot",{...fixtures.count_lot,counted_milli:1001}));
 assert.throws(()=>validateOfflineErpIntent("expense_record",{...expense,expense_date:"2026-02-30"}));
 assert.throws(()=>validateOfflineErpIntent("expense_submit",{...expense,amount_xaf:"1500"}));
 for(const role of ["promoteur","manager","staff","unknown"])for(const permitted of [true,false])for(const current of [true,false])for(const blocked of [true,false])assert.equal(canQueueOfflineErp(role,permitted,current,blocked),["promoteur","manager"].includes(role)&&permitted&&current&&!blocked);
 assert.equal(canReadOfflineSnapshot("manager","erp_snapshot",{}),true);assert.equal(canReadOfflineSnapshot("staff","snapshot",{}),false);assert.equal(canReadOfflineSnapshot("unknown","snapshot",{}),false);assert.equal(canReadOfflineSnapshot("manager","snapshot",{site_id:"other"}),false);
});

import {galleryPage,TableReview} from "./DiningDisplay";
test("Every menu entry is reachable across trays and the input is untouched",()=>{
 const items=Array.from({length:14},(_,i)=>Object.freeze({id:String(i),name:"Article "+i,available:i!==8}))
 const before=JSON.stringify(items)
 assert.deepEqual([0,1,2].flatMap(n=>galleryPage(items,n).visible),items)
 assert.equal(galleryPage(items,1).visible[2].available,false)
 assert.equal(galleryPage(items.slice(0,2),2).current,0)
 assert.equal(renderToStaticMarkup(<TableReview items={[]} en={false}/>),"")
 assert.match(renderToStaticMarkup(<TableReview items={items} en={false}/>),/Voir ma table/)
 assert.equal(JSON.stringify(items),before)
})
test("Each of the six settings keeps bounded, distinct 3D positions",()=>{
 for(const mode of ["chef","snack","grill","salad","bar","table"]){
  for(let n=1;n<=6;n++){
   const slots=sceneSlots(n,mode)
   assert.equal(new Set(slots.map(p=>p.join(","))).size,n)
   assert.ok(slots.flat().every(Number.isFinite))
  }
 }
 assert.deepEqual(sceneSlots(1,"table"),[[0,.39,0]])
})
import {tableContents} from "./DiningDisplay";
test("The table shows only chosen available components and never changes the basket",()=>{
 const chosen={id:"c",name:"Plantains",available:true}
 const items=[{id:"a",name:"Assiette",quantity:2,options:[chosen,{id:"z",name:"Frites",available:false}]},{id:"b",name:"Plat",quantity:1,options:[chosen]}]
 const initial=JSON.stringify(items)
 assert.deepEqual(tableContents(items).map(i=>i.id),["a","c","b"])
 assert.equal(JSON.stringify(items),initial)
})
import {sceneIllustration} from "./DiningScene";
test("Library photographs do not replace a 3D illustration and venue photography takes precedence",()=>{
 const item={id:"f",name:"Poisson braisé",referencePath:"/zipple-dining/fish.webp",photo:null}
 assert.equal(sceneIllustration(item),"fish")
 assert.equal(sceneIllustration({...item,photo:"venue"}),null)
 assert.equal(sceneIllustration({...item,cutout:"venue"}),null)
 assert.equal(sceneIllustration({...item,name:"Boisson de marque non référencée"}),null)
})

test("Distinct leafy dishes, seared grill items and fried plantains use bounded volumetric meshes",()=>{
 assert.notDeepEqual(makeModel("ndole")[0].v,makeModel("eru")[0].v)
 assert.notDeepEqual(makeModel("beef")[0].v,makeModel("pork")[0].v)
 assert.notDeepEqual(makeModel("kondre")[1].v,makeModel("poulet-dg")[1].v)
 for(const k of ["ndole","eru","plantain","sauce","chicken","fish","beef","pork","kondre","poulet-dg"] as const){
  const meshes=makeModel(k)
  const data=meshes.flatMap(m=>m.v)
  for(let axis=0;axis<3;axis++){
   const coords=data.filter((_,i)=>i%5===axis)
   assert.ok(Math.max(...coords)-Math.min(...coords)>.07,k)
  }
  assert.ok(meshes.length<=16)
  assert.ok(meshes.every(m=>m.color.every(v=>v>=0&&v<=1)))
 }
})

import {sceneMediaLabel} from "./ImmersivePreview";
test("venue photos and cutouts override illustrative scans and models",()=>{
 const card={id:"a",name:"Mangue",photo:null,referencePath:"example.webp"};
 const assets=["3DMango001"];
 assert.equal(sceneMediaLabel(card,false,assets,false),"Photo illustrative");
 assert.equal(sceneMediaLabel(card,true,[],false),"Photo illustrative");
 assert.equal(sceneMediaLabel(card,true,assets,false),"Scan 3D illustratif");
 assert.equal(sceneMediaLabel({...card,cutout:"venue"},true,assets,false),"Photo de l’établissement · 2D");
 assert.equal(sceneMediaLabel({...card,photo:"venue"},true,assets,true),"Venue photo · 2D");
 assert.equal(sceneMediaLabel({...card,referencePath:null},false,assets,true),"No image");
});
