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
const destination=kind=>destinationReceiver({destination:kind,secret,rpc:async(fn,{p_id,p})=>{
 if(!deliveryEnabled)return null;const remote=kind==="naxa_support"?p.ticket_id:p.mission_id;
 if(!remote)return null;const old=receipts.get(p_id);if(old)return old.payload===JSON.stringify(p)?old.ref:null;
 receipts.set(p_id,{payload:JSON.stringify(p),ref:remote,fn});return remote;
}});
const support=destination("naxa_support"),services=destination("naxa_services");
const transport=receiver=>createNaxaTransport({url:"https://fixture.invalid/loyable",secret,fetcher:(url,init)=>receiver(new Request(url,init))});
const sendSupport=transport(support),sendServices=transport(services);
const session={app_code:"loyable",device_id:ids.device,expires_in:3600,require_password_change:false,account:{member_id:ids.owner,organization_id:ids.org,role_code:"owner",default_locale:"ar",active_site_ids:[ids.site],active_sites:[{id:ids.site,name:"Fixture"}],accepted_legal_documents:["terms:2026-11-v1","privacy:2026-11-v1"],discovery_completed:true,tour_completed:true}};
let signedIn=false,locale="ar";const ok=data=>({ok:true,data});
async function operation(op,p){
 // Match the authoritative N4 architecture and supervision response shapes, not a generic rows envelope.
 if(op==="architecture_status")return ok({premium_entitled:false,multisite:false,multi_owner:false,multi_associate:false,revision:0});
 if(op==="architecture_members")return ok({members:[],sites:[{id:ids.site,name:"Fixture"}],units:[],buildings:[],grants:[],associate_scopes:[],proofs:[],proof_access:[],hierarchy:[],shares:[],payments:[]});
 if(op==="supervision_tasks"){if(malformedTasks){malformedTasks=false;return ok({rows:[]});}return ok({tasks:[]});}
 if(op==="n6_support_list")return ok({rows:tickets});
 if(op==="n6_support_create"){const t={id:p.event_id,subject:p.subject,category:p.category,state:"open",central_ref:null};tickets.push(t);messages.set(t.id,[{id:t.id,actor:ids.owner,body:p.message,internal:false,created_at:new Date().toISOString()}]);const d=await sendSupport({app:"loyable",kind:"ticket",ticket_id:t.id,requester_id:ids.owner,org_id:ids.org,subject:t.subject,category:t.category},{idempotencyKey:t.id});if(d.outcome==="acknowledged")t.central_ref=d.remoteRef;return ok({id:t.id,state:t.state});}
 if(op==="n6_support_messages")return ok({rows:messages.get(p.ticket_id)||[]});
 if(op==="n6_support_reply"){const t=tickets.find(t=>t.id===p.ticket_id);assert.ok(t);messages.get(t.id).push({id:p.event_id,body:p.message,internal:false,created_at:new Date().toISOString()});return ok({id:p.event_id});}
 if(op==="n6_locale_set"){locale=p.locale;return ok({locale});}
 if(op==="n5_mission_list")return ok({rows:missions});
 if(op==="n5_mission_invite"){const m=missions.find(x=>x.id===p.record_id);assert.ok(m);assert.equal(p.provider_id,ids.provider);m.state="pending_transmission";const d=await sendServices({app:"loyable",kind:"invite",mission_id:m.id,provider_id:p.provider_id,category:m.category,city:m.city,description:"Synthetic repair request"},{idempotencyKey:p.event_id});if(d.outcome==="acknowledged"){m.state="acknowledged";m.acknowledged_at=new Date().toISOString();}return ok({state:m.state});}
 if(["n6_attachment_list","n6_call_list","n6_notification_list","n6_tenant_archive","n5_listing_list","n5_provider_search","n5_maintenance_inbox","n5_conversation_list"].includes(op))return ok({rows:[],unread:0});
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
 else if(p.action==="landlord_qr_status")reply={code:null,funding_mode:"unconfirmed",sticker_name:null};
 else throw Error("Unexpected fixture action: "+p.action);
 res.setHeader("content-type","application/json");res.end(JSON.stringify(reply));return}
 const file=resolve(root,"."+ (u.pathname==="/"?"/index.html":u.pathname));if(!file.startsWith(root+sep))throw Error("path");res.setHeader("content-type",mime[extname(file)]||"application/octet-stream");res.end(await readFile(file));
 }catch(e){console.error(e.message);res.statusCode=500;res.end("{}")}});await new Promise(ok=>server.listen(4486,"127.0.0.1",ok));
let browser;try{
 browser=await chromium.launch({headless:true});const cx=await browser.newContext({serviceWorkers:"block",viewport:{width:390,height:844}});const p=await cx.newPage();const checks=[],pageErrors=[];p.on("pageerror",e=>{pageErrors.push(e.message);console.error("LOYABLE_PAGE_ERROR",e.stack||e.message)});
 await p.goto("http://127.0.0.1:4486/");await p.getByLabel("FR / EN / FF / AR").selectOption("ar");await p.getByText("سوق العقارات",{exact:true}).waitFor();assert.equal(await p.locator("html").getAttribute("dir"),"rtl");await p.getByLabel("معرّف LOYABLE").fill("LY-TEST01");await p.getByLabel("كلمة المرور",{exact:true}).fill("FixtureOnly123!");await p.getByRole("button",{name:"تسجيل الدخول",exact:true}).click();await p.getByRole("heading",{name:"مساحة المؤجر",exact:true}).waitFor();
 const taskPanel=p.getByRole("region",{name:/Tâches des concierges|مهام المشرفين|Caretaker tasks/});await taskPanel.getByRole("alert").waitFor();assert.equal(malformedTasks,false);await taskPanel.getByRole("button").first().click();await taskPanel.getByRole("alert").waitFor({state:"hidden"});assert.deepEqual(pageErrors,[],"Malformed supervision response must fail locally without destroying the workspace");checks.push("Invalid supervision response rejected and recovered");
 for(const label of ["إعلاناتي العقارية","البحث عن مقدمي الخدمات","مركز الصيانة","مهام مقدمي الخدمات","رسائل المهمة","كاميرات المراقبة NAXA"]){await p.getByRole("button",{name:label,exact:true}).click();await p.getByRole("heading",{name:label,exact:true}).waitFor();}assert.deepEqual(pageErrors,[],"Arabic render must remain exception-free");checks.push("Arabic RTL and six owner B5 destinations");
 await p.getByRole("button",{name:"الدعم",exact:true}).click();await p.getByLabel("الموضوع",{exact:true}).fill("طلب غير مؤكد");await p.getByLabel("الرسالة",{exact:true}).first().fill("رسالة اختبار أولى");await p.getByRole("button",{name:"إنشاء طلب",exact:true}).click();await p.getByText("بانتظار تأكيد NAXA",{exact:true}).waitFor();assert.equal(receipts.size,0);checks.push("No false support receipt while unavailable");
 deliveryEnabled=true;await p.getByLabel("الموضوع",{exact:true}).fill("طلب مؤكد");await p.getByLabel("الرسالة",{exact:true}).first().fill("رسالة اختبار ثانية");await p.getByRole("button",{name:"إنشاء طلب",exact:true}).click();await p.getByText("تم الاستلام لدى NAXA",{exact:true}).waitFor();const linked=tickets.find(x=>x.subject==="طلب مؤكد");assert.equal(linked.central_ref,linked.id);assert.ok(receipts.has(linked.id));messages.get(linked.id).push({id:crypto.randomUUID(),actor:null,body:"رد تجريبي من فريق NAXA",internal:false,created_at:new Date().toISOString()});await p.getByRole("button",{name:/طلب مؤكد/}).click();await p.getByText("رد تجريبي من فريق NAXA",{exact:true}).waitFor();checks.push("Signed support receipt and central reply displayed");
 await p.getByRole("button",{name:"مهام مقدمي الخدمات",exact:true}).click();const panel=p.locator(".b5-page");await panel.getByRole("button",{name:"بحث / تحديث",exact:true}).click();await panel.getByText("مهمة اختبار",{exact:false}).waitFor();await panel.getByRole("button",{name:"تحديد",exact:true}).click();await panel.getByRole("button",{name:"دعوة مقدم الخدمة",exact:true}).click();await panel.getByLabel("مرجع مقدم الخدمة",{exact:true}).fill(ids.provider);await panel.getByLabel("السبب / التفاصيل",{exact:true}).fill("إصلاح تجريبي");await panel.getByLabel("أؤكد هذه العملية").check();await panel.locator("form").getByRole("button",{name:"دعوة مقدم الخدمة",exact:true}).click();await panel.getByText(/acknowledged/).first().waitFor();assert.equal(missions[0].state,"acknowledged");assert.ok([...receipts.values()].some(x=>x.ref===ids.mission&&x.fn==="ly_bridge_ns_receive"));checks.push("Voluntary provider invitation and signed Services acknowledgement");
 const localeSave=p.waitForResponse(r=>r.url().endsWith("/session/property_workspace")&&r.request().postDataJSON().operation==="n6_locale_set");await p.getByRole("button",{name:"حفظ · اللغة",exact:true}).click();assert.equal((await localeSave).ok(),true);await p.reload();await p.getByRole("heading",{name:"مساحة المؤجر",exact:true}).waitFor();assert.equal(await p.locator("html").getAttribute("lang"),"ar");await p.getByLabel("FR / EN / FF / AR").selectOption("fr");await p.getByRole("heading",{name:"Espace bailleur",exact:true}).waitFor();assert.equal(await p.locator("html").getAttribute("dir"),"ltr");checks.push("Arabic preference and French non-regression");
 assert.deepEqual(pageErrors,[],"No uncaught application exception");console.log("LOYABLE_APPLICATION_FIXTURES_PASS",JSON.stringify(checks));await cx.close();
}finally{await browser?.close();await new Promise(ok=>server.close(ok))}
