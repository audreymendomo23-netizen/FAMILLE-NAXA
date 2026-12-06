// Actual browser interaction with an isolated synthetic business fixture.
// External receipt uses real signed LOYABLE sender/receiver code, but no real NAXA account or service.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve,extname,sep} from "node:path";
import {chromium} from "playwright";
import {createNaxaTransport} from "./naxa-transport.mjs";
import {destinationReceiver} from "./naxa-receiver.mjs";
const secret="LOYABLE-application-fixture-only-000000000000";
const ids={owner:crypto.randomUUID(),org:crypto.randomUUID(),site:crypto.randomUUID(),device:crypto.randomUUID(),provider:crypto.randomUUID(),mission:crypto.randomUUID()};
const tickets=[],messages=new Map(),missions=[{id:ids.mission,title:"مهمة اختبار",category:"repair",city:"Douala",state:"draft"}],receipts=new Map();
let deliveryEnabled=false,malformedTasks=true;
const maintenanceId=crypto.randomUUID(),quoteId=crypto.randomUUID();
const maintenanceRows=[{id:maintenanceId,title:"Fixture maintenance",unit:"Studio fixture",description:"Fuite d'eau",state:"qualified",priority:"normal"}];
const followups=[];
const quoteFixture={id:quoteId,version:1,amount:10000,state:"submitted",valid_until:"2027-12-01T00:00:00Z",detail:{diagnosis:"Diagnostic fixture",scope:"Remplacement vanne",duration:"1 jour",warranty:"30 jours",lines:[{category:"labor",label:"Main d'œuvre",quantity:1,unit_price:5000},{category:"parts",label:"Vanne",quantity:2,unit_price:2500}]}};

const notificationFixture={id:crypto.randomUUID(),kind:"rent.due",created_at:"2026-11-30T06:00:00Z",read_at:null,archived_at:null};
const preferences={push_enabled:true,quiet_start:null,quiet_end:null};
const offlineCamera={id:crypto.randomUUID(),label:"Fixture camera offline",state:"discovered",protocol:"onvif",capabilities:["live"]};

const destination=kind=>destinationReceiver({destination:kind,secret,rpc:async(fn,{p_id,p})=>{
 if(!deliveryEnabled)return null;const remote=kind==="naxa_support"?p.ticket_id:p.mission_id;
 if(!remote)return null;const old=receipts.get(p_id);if(old)return old.payload===JSON.stringify(p)?old.ref:null;
 receipts.set(p_id,{payload:JSON.stringify(p),ref:remote,fn});return remote;
}});
const support=destination("naxa_support"),services=destination("naxa_services");
const transport=receiver=>createNaxaTransport({url:"https://fixture.invalid/loyable",secret,fetcher:(url,init)=>receiver(new Request(url,init))});
const sendSupport=transport(support),sendServices=transport(services);
const session={app_code:"loyable",device_id:ids.device,expires_in:3600,require_password_change:false,account:{member_id:ids.owner,organization_id:ids.org,role_code:"owner",default_locale:"fr",active_site_ids:[ids.site],active_sites:[{id:ids.site,name:"Fixture"}],accepted_legal_documents:["terms:2026-11-v1","privacy:2026-11-v1"],discovery_completed:true,tour_completed:true}};
let signedIn=false,locale="fr";const ok=data=>({ok:true,data});
async function operation(op,p){
 // Match the authoritative N4 architecture and supervision response shapes, not a generic rows envelope.
 if(op==="list")return ok({sites:[{id:ids.site,name:"Fixture"}],units:[],unit_photos:[],unit_profiles:[],memberships:[],leases:[],dues:[],payments:[],charges:[],deposits:[],architecture:{multi_owner:false}});
 if(op==="owner_profile_get")return ok({photo:null});
 if(op==="n5_marketplace_search"||op==="n5_camera_list")return ok({rows:[]});
 if(op==="architecture_status")return ok({premium_entitled:false,multisite:false,multi_owner:false,multi_associate:false,revision:0});
 if(op==="architecture_members")return ok({members:[],sites:[{id:ids.site,name:"Fixture"}],units:[],buildings:[],grants:[],associate_scopes:[],proofs:[],proof_access:[],hierarchy:[],shares:[],payments:[]});
 if(op==="supervision_tasks"){if(malformedTasks){malformedTasks=false;return ok({rows:[]});}return ok({tasks:[]});}
 if(op==="n6_notification_list"){assert.ok(Number.isInteger(p.offset));return ok({rows:Boolean(p.archived)===Boolean(notificationFixture.archived_at)?[notificationFixture]:[],unread:notificationFixture.read_at?0:1});}
 if(op==="n6_notification_read"){assert.equal(p.event_id,notificationFixture.id);notificationFixture.read_at=new Date().toISOString();return ok({id:p.event_id});}
 if(op==="n6_notification_archive"){assert.equal(p.event_id,notificationFixture.id);notificationFixture.archived_at=new Date().toISOString();return ok({id:p.event_id});}
 if(op==="n6_notification_preferences"){if(Object.hasOwn(p,"push_enabled"))Object.assign(preferences,p);return ok(preferences);}
 if(op==="n6_camera_inventory")return ok({rows:[offlineCamera]});
 if(op==="n6_gateway_list"||op==="n6_camera_pending")return ok({rows:[]});
 if(op==="n6_camera_history"){assert.equal(p.link_id,offlineCamera.id);return ok({rows:[]});}
 if(op==="n6_support_list")return ok({rows:tickets});
 if(op==="n6_support_create"){const t={id:p.event_id,subject:p.subject,category:p.category,state:"open",central_ref:null};tickets.push(t);messages.set(t.id,[{id:t.id,actor:ids.owner,body:p.message,internal:false,created_at:new Date().toISOString()}]);const d=await sendSupport({app:"loyable",kind:"ticket",ticket_id:t.id,requester_id:ids.owner,org_id:ids.org,subject:t.subject,category:t.category},{idempotencyKey:t.id});if(d.outcome==="acknowledged")t.central_ref=d.remoteRef;return ok({id:t.id,state:t.state});}
 if(op==="n6_support_messages")return ok({rows:messages.get(p.ticket_id)||[]});
 if(op==="n6_support_reply"){const t=tickets.find(t=>t.id===p.ticket_id);assert.ok(t);messages.get(t.id).push({id:p.event_id,body:p.message,internal:false,created_at:new Date().toISOString()});return ok({id:p.event_id});}
 if(op==="n6_locale_set"){locale=p.locale;return ok({locale});}
 if(op==="n5_mission_list")return ok({rows:missions});
 if(op==="n5_mission_invite"){const m=missions.find(x=>x.id===p.record_id);assert.ok(m);assert.equal(p.provider_id,ids.provider);m.state="pending_transmission";const d=await sendServices({app:"loyable",kind:"invite",mission_id:m.id,provider_id:p.provider_id,category:m.category,city:m.city,description:"Synthetic repair request"},{idempotencyKey:p.event_id});if(d.outcome==="acknowledged"){m.state="acknowledged";m.acknowledged_at=new Date().toISOString();}return ok({state:m.state});}
 if(op==="n5_maintenance_inbox")return ok({rows:maintenanceRows});
 if(op==="n6_maintenance_history"){assert.equal(p.request_id,maintenanceId);return ok({rows:followups,state:"qualified"});}
 if(op==="n6_maintenance_followup_add"){assert.equal(p.request_id,maintenanceId);assert.equal(p.kind,"internal_note");assert.equal(p.confirmed,true);assert.ok(p.event_id);followups.push({id:p.event_id,kind:p.kind,body:p.body,created_at:new Date().toISOString()});return ok({id:p.event_id,kind:p.kind});}
 if(op==="n6_maintenance_quote_list"){assert.equal(p.request_id,maintenanceId);return ok({rows:[quoteFixture]});}
 if(op==="n6_maintenance_quality"){assert.equal(p.request_id,maintenanceId);return ok({requests:1,closed:0,reworked:0,triage_samples:1,closure_samples:0,avg_triage_hours:2,avg_closure_hours:null});}
 if(op==="n6_maintenance_quote_decide"){assert.equal(p.request_id,maintenanceId);assert.equal(p.quote_id,quoteId);assert.equal(p.decision,"approved");assert.equal(p.confirmed,true);assert.ok(p.reason&&p.event_id);quoteFixture.state="approved";quoteFixture.transmission="queued";return ok({id:quoteId,state:"approved",transmission:"queued"});}
 if(["n6_attachment_list","n6_call_list","n6_notification_list","n6_tenant_archive","n5_listing_list","n5_provider_search","n5_conversation_list"].includes(op))return ok({rows:[],unread:0});
 throw Error("Unexpected fixture operation: "+op);
}
const root=resolve("apps/web/loyable/dist"),mime={".js":"text/javascript",".css":"text/css",".html":"text/html; charset=utf-8",".jpg":"image/jpeg",".png":"image/png",".webmanifest":"application/manifest+json"};
const server=createServer(async(req,res)=>{try{
 const u=new URL(req.url,"http://localhost");if(u.pathname.startsWith("/session/")){
 let data="";for await(const chunk of req)data+=chunk;const p=JSON.parse(data);let reply;
 if(p.action==="refresh"){if(!signedIn){res.writeHead(401);res.end("{}");return}reply={...session,account:{...session.account,default_locale:locale}};}
 else if(p.action==="login"){signedIn=true;reply=session;}
 else if(p.action==="logout"){signedIn=false;reply={};}
 else if(p.action==="property_workspace")reply=await operation(p.operation,p.input||{});
 else if(p.action==="n5_marketplace_public")reply=ok({rows:[]});
 else if(p.action==="billing_status")reply={configured:false,active:false,setup_open:true};
 else if(p.action==="landlord_qr_status")reply={code:null,funding_mode:"unconfirmed",sticker_name:null};
 else throw Error("Unexpected fixture action: "+p.action);
 res.setHeader("content-type","application/json");res.end(JSON.stringify(reply));return}
 const file=resolve(root,"."+ (u.pathname==="/"?"/index.html":u.pathname));if(!file.startsWith(root+sep))throw Error("path");res.setHeader("content-type",mime[extname(file)]||"application/octet-stream");res.end(await readFile(file));
 }catch(e){console.error(e.message);res.statusCode=500;res.end("{}")}});await new Promise(ok=>server.listen(4486,"127.0.0.1",ok));
let browser;try{
 browser=await chromium.launch({headless:true});const cx=await browser.newContext({serviceWorkers:"block",viewport:{width:390,height:844}});const p=await cx.newPage();const checks=[],pageErrors=[];p.on("pageerror",e=>{pageErrors.push(e.message);console.error("LOYABLE_PAGE_ERROR",e.stack||e.message)});
 await p.goto("http://127.0.0.1:4486/");await p.getByLabel("FR / EN / FF / AR").selectOption("ar");await p.getByRole("heading",{name:"مساحة المالك",exact:true}).waitFor();await p.locator("a[href=\"/marketplace\"]").waitFor();assert.equal(await p.locator("html").getAttribute("dir"),"rtl");await p.getByLabel("معرّف LOYABLE").fill("LY-TEST01");await p.getByLabel("كلمة المرور",{exact:true}).fill("FixtureOnly123!");await p.getByRole("button",{name:"تسجيل الدخول",exact:true}).click();await p.locator(".vp-profile-trigger").waitFor();await p.locator('.market-languages button[lang="ar"]').click();await p.locator(".vp-owner-kicker").getByText("مساحة المؤجر",{exact:true}).waitFor();
 const activate=async route=>{let l;if(route==="loyable-profile"){await p.locator(".vp-profile-trigger").click();l=p.locator(".vp-profile-popover a")}else{l=p.locator('.ok-nav a[href="#'+route+'"]');if(!await l.isVisible())await p.locator(".vp-mobile-more").click()}await l.click();await p.locator('.ok-content[data-owner-route="'+route+'"]').waitFor();assert.equal(await l.getAttribute("aria-current"),"page")};
 const tab=async (route,id)=>{await activate(route);const b=p.locator('.ok-content button[data-owner-task-tab="'+id+'"]:visible');if(await b.getAttribute("aria-pressed")!=="true")await b.click();assert.equal(await b.getAttribute("aria-pressed"),"true")};
 await activate("loyable-collaborators");
 const taskPanel=p.getByRole("region",{name:/Tâches des concierges|مهام المشرفين|Caretaker tasks/});await taskPanel.getByRole("alert").waitFor();assert.equal(malformedTasks,false);await taskPanel.getByRole("button").first().click();await taskPanel.getByRole("alert").waitFor({state:"hidden"});assert.deepEqual(pageErrors,[],"Malformed supervision response must fail locally without destroying the workspace");checks.push("Invalid supervision response rejected and recovered");
 for(const [route,id,label] of [["loyable-listings","listings","إعلاناتي العقارية"],["loyable-listings","market","سوق العقارات"],["loyable-services","geo","البحث عن مقدمي الخدمات"],["loyable-maintenance","maintenance","مركز الصيانة"],["loyable-services","missions","مهام مقدمي الخدمات"],["loyable-services","messages","رسائل المهمة"],["loyable-services","cameras","كاميرات المراقبة NAXA"]]){await tab(route,id);await p.locator(".b5-page").getByRole("heading",{name:label,exact:true}).waitFor();}assert.deepEqual(pageErrors,[],"Arabic render must remain exception-free");checks.push("Arabic RTL and seven owner B5 destinations");
 await tab("loyable-assistance","notifications");
 await p.getByRole("heading",{name:"الإشعارات (1)",exact:true}).waitFor();
 const notifications=p.getByRole("heading",{name:/الإشعارات \(/}).locator("..");
 await notifications.getByRole("button",{name:"تحديد كمقروء",exact:true}).click();
 await p.getByRole("heading",{name:"الإشعارات (0)",exact:true}).waitFor();assert.ok(notificationFixture.read_at);
 await notifications.getByRole("button",{name:"أرشفة",exact:true}).click();
 await notifications.getByText("لا توجد نتائج",{exact:true}).waitFor();assert.ok(notificationFixture.archived_at);
 const archiveFilter=notifications.getByRole("checkbox",{name:"أرشفة",exact:true});
 const [archiveResponse]=await Promise.all([p.waitForResponse(r=>r.url().endsWith("/session/property_workspace")&&r.request().postDataJSON().operation==="n6_notification_list"&&r.request().postDataJSON().input.archived===true),archiveFilter.click()]);assert.equal(archiveResponse.ok(),true);
 await p.waitForFunction(()=>Array.from(document.querySelectorAll("label")).some(el=>el.textContent.trim()==="أرشفة"&&el.querySelector("input[type=checkbox]")?.checked));assert.equal(await archiveFilter.isChecked(),true);
 await notifications.locator("article").waitFor();assert.equal(await notifications.getByRole("button",{name:"تحديد كمقروء",exact:true}).count(),0);
 await notifications.getByRole("checkbox",{name:"إشعارات الهاتف",exact:true}).uncheck();
 await notifications.locator('input[type="time"]').nth(0).fill("22:00");
 assert.equal(await notifications.getByRole("button",{name:"حفظ",exact:true}).isDisabled(),true);
 await notifications.locator('input[type="time"]').nth(1).fill("06:00");
 const [preferenceResponse]=await Promise.all([p.waitForResponse(r=>r.url().endsWith("/session/property_workspace")&&r.request().postDataJSON().operation==="n6_notification_preferences"&&r.request().postDataJSON().input.push_enabled===false),notifications.getByRole("button",{name:"حفظ",exact:true}).click()]);assert.equal(preferenceResponse.ok(),true);assert.deepEqual(preferences,{push_enabled:false,quiet_start:"22:00",quiet_end:"06:00"});
 checks.push("Notification read, archive, preferences and quiet hours through UI");
 await tab("loyable-assistance","faq");
 const faq=p.getByRole("region",{name:"الأسئلة الشائعة",exact:true});
 await faq.getByLabel("بحث",{exact:true}).fill("كيف أدخل");
 await faq.getByText("كيف أدخل إلى حسابي؟",{exact:true}).click();await faq.getByText(/استخدم معرّف LOYABLE/).waitFor();checks.push("Arabic FAQ search and answer");
 await tab("loyable-services","security");
 const camera=p.getByText(offlineCamera.label,{exact:true}).locator("..");await camera.waitFor();
 assert.equal(await camera.getByRole("button",{name:"مباشر",exact:true}).count(),0,"Unqualified camera must not show live playback");
 const [historyResponse]=await Promise.all([p.waitForResponse(r=>r.url().endsWith("/session/property_workspace")&&r.request().postDataJSON().operation==="n6_camera_history"),camera.getByRole("button",{name:"السجل",exact:true}).click()]);assert.equal(historyResponse.ok(),true);checks.push("Camera inventory, no false live for unqualified equipment, history request");
 await tab("loyable-assistance","support");await p.getByLabel("الموضوع",{exact:true}).fill("طلب غير مؤكد");await p.getByLabel("الرسالة",{exact:true}).first().fill("رسالة اختبار أولى");await p.getByRole("button",{name:"إنشاء طلب",exact:true}).click();await p.getByText("بانتظار تأكيد NAXA",{exact:true}).waitFor();assert.equal(receipts.size,0);checks.push("No false support receipt while unavailable");
 deliveryEnabled=true;await p.getByLabel("الموضوع",{exact:true}).fill("طلب مؤكد");await p.getByLabel("الرسالة",{exact:true}).first().fill("رسالة اختبار ثانية");await p.getByRole("button",{name:"إنشاء طلب",exact:true}).click();await p.getByText("تم الاستلام لدى NAXA",{exact:true}).waitFor();const linked=tickets.find(x=>x.subject==="طلب مؤكد");assert.equal(linked.central_ref,linked.id);assert.ok(receipts.has(linked.id));messages.get(linked.id).push({id:crypto.randomUUID(),actor:null,body:"رد تجريبي من فريق NAXA",internal:false,created_at:new Date().toISOString()});await p.getByRole("button",{name:/طلب مؤكد/}).click();await p.getByText("رد تجريبي من فريق NAXA",{exact:true}).waitFor();checks.push("Signed support receipt and central reply displayed");
 await tab("loyable-services","missions");const panel=p.locator(".b5-page");await panel.getByRole("button",{name:"بحث / تحديث",exact:true}).click();await panel.getByText("مهمة اختبار",{exact:false}).waitFor();await panel.getByRole("button",{name:"تحديد",exact:true}).click();await panel.getByRole("button",{name:"دعوة مقدم الخدمة",exact:true}).click();await panel.getByLabel("مرجع مقدم الخدمة",{exact:true}).fill(ids.provider);await panel.getByLabel("السبب / التفاصيل",{exact:true}).fill("إصلاح تجريبي");await panel.getByLabel("أؤكد هذه العملية").check();await panel.locator("form").getByRole("button",{name:"دعوة مقدم الخدمة",exact:true}).click();await panel.getByText(/تم تأكيد الاستلام/).first().waitFor();assert.equal(missions[0].state,"acknowledged");assert.ok([...receipts.values()].some(x=>x.ref===ids.mission&&x.fn==="ly_bridge_ns_receive"));checks.push("Voluntary provider invitation and signed Services acknowledgement");
 console.log("LOYABLE_AR_CHECKPOINT "+JSON.stringify(checks));
 await activate("loyable-profile");const pref=p.locator("#vp-profile-preferences");const save=pref.getByRole("button",{name:"حفظ · اللغة",exact:true});await save.waitFor({state:"visible"});assert.equal(await pref.getByLabel("اللغة",{exact:true}).inputValue(),"ar");assert.equal(locale,"fr","fixture must not auto-save");assert.equal(await save.count(),1);assert.equal(await save.isEnabled(),true,"explicit language save must be enabled");
 const [localeSave]=await Promise.all([p.waitForResponse(r=>r.url().endsWith("/session/property_workspace")&&r.request().method()==="POST"&&r.request().postDataJSON().operation==="n6_locale_set",{timeout:15000}),save.click()]);assert.equal(localeSave.ok(),true);assert.equal(locale,"ar");await p.locator("#vp-profile-preferences").getByText("تم حفظ اللغة.",{exact:true}).waitFor();await p.reload();await p.locator(".vp-profile-trigger").waitFor();await p.locator(".vp-owner-kicker").getByText("مساحة المؤجر",{exact:true}).waitFor();assert.equal(await p.locator("html").getAttribute("lang"),"ar");await p.locator('.market-languages button[lang="fr"]').click();await p.locator(".vp-owner-kicker").getByText("Espace propriétaire",{exact:true}).waitFor();assert.equal(await p.locator("html").getAttribute("dir"),"ltr");checks.push("Arabic preference and French non-regression");
 await tab("loyable-maintenance","maintenance");
 const maintenance=p.locator(".b5-page");await maintenance.getByRole("button",{name:"Rechercher / actualiser",exact:true}).click();
 const record=maintenance.locator(".vp-service-item").filter({hasText:"Fixture maintenance"});await record.waitFor();await record.click();await maintenance.getByRole("button",{name:"Actualiser le suivi",exact:true}).click();
 const follow=maintenance.getByRole("heading",{name:"Suivi de maintenance",exact:true}).locator("..");
 await follow.getByLabel("Suivi de maintenance",{exact:true}).selectOption("internal_note");
 await follow.getByLabel("Description",{exact:true}).fill("Note confidentielle fixture");
 await follow.locator("form").filter({has:p.getByLabel("Suivi de maintenance",{exact:true})}).getByRole("button",{name:"Confirmer",exact:true}).click();
 await follow.getByText("Note confidentielle fixture",{exact:true}).waitFor();assert.equal(followups.length,1);
 const review=maintenance.getByRole("heading",{name:"Devis et qualité",exact:true}).locator("..");
 await review.getByRole("button",{name:"Actualiser les devis",exact:true}).click();
 await review.getByText("Diagnostic: Diagnostic fixture",{exact:true}).waitFor();
 await review.getByText("Vanne · 2 × 2500 FCFA",{exact:true}).waitFor();
 await review.getByRole("button",{name:"Indicateurs du site",exact:true}).click();
 await review.getByText(/Demandes: 1/).waitFor();
 await review.getByRole("button",{name:"Décision",exact:true}).click();
 const decisionSelect=review.getByRole("combobox",{name:"Décision",exact:true});await decisionSelect.waitFor({state:"visible"});await decisionSelect.selectOption("approved");assert.equal(await decisionSelect.inputValue(),"approved");await review.getByLabel("Motif",{exact:true}).fill("Validation fixture détaillée");
 await review.getByRole("button",{name:"Confirmer",exact:true}).click();
 await review.getByText("Transmission en attente",{exact:true}).waitFor();await review.getByText("Version 1 · Approuvée",{exact:true}).waitFor();
 assert.equal(quoteFixture.transmission,"queued");checks.push("Maintenance follow-up, itemized quote approval, pending delivery and measured quality via Web UI");
 assert.deepEqual(pageErrors,[],"No uncaught application exception");console.log("LOYABLE_APPLICATION_FIXTURES_PASS",JSON.stringify(checks));await cx.close();
}catch(e){console.error("LOYABLE_AR_JOURNEY_STOP",e?.stack??e);process.exitCode=1}finally{await browser?.close();await new Promise(ok=>server.close(ok))}
