import test from "node:test";import assert from "node:assert/strict";
import {safePurchaseShare,customerMessageLink,resolveScopedScan,referralMetrics,approvedCompensation,groupResultRows} from "../../../../apps/web/zipple/src/business/recovery-guards.mjs";
import {stockPlan,priceScenario,receivables,forecastBacktest,weekdayForecast,recipePlan,wasteSummary,workforceDay,anomalyReview} from "../../../../apps/web/zipple/src/business/intelligence.mjs";
import {questionTopic,answerRows,feedbackReasons,extractDocument,localSpeechAvailable} from "../../../../apps/web/zipple/src/business/companion.mjs";
const partial=(id,fn)=>test(id,async()=>{await fn();console.log("ZIPPLE_QA_CASE_PARTIAL "+id+" LOCAL_CALCULATION_OR_GUARD_PASS")});
partial("B3-010",()=>{assert.ok(safePurchaseShare("237699000000",["BON-1","Farine"],"Bon de commande\nTotal 12500 FCFA"));assert.equal(safePurchaseShare("237699000000",["Farine"],"OTP 1234"),null)});
partial("B3-040",()=>{const site={site_id:"a",site_name:"A",revenue_xaf:"9007199254740993",expenses_xaf:"1",result_xaf:"9007199254740992"};const g={sites:[site],sites_included:1,revenue_xaf:site.revenue_xaf,expenses_xaf:"1",result_xaf:site.result_xaf};assert.equal(groupResultRows(g)[0].result,site.result_xaf);assert.equal(groupResultRows({...g,result_xaf:"0"}),null)});
partial("B3-044",()=>{const lots=[{id:"l",lot_label:"LOT-1",ingredient_id:"i"}],items=[{id:"i",sku:"SKU"}];assert.equal(resolveScopedScan("sku",lots,items),"l");assert.equal(resolveScopedScan("sku",lots,[...items,{id:"j",sku:"SKU"}]),null)});
partial("B4-008",()=>{assert.deepEqual(referralMetrics([{id:"a",qualified:true},{id:"b",qualified:false}]),{total:2,qualified:1,pending:1,conversion:50});assert.equal(referralMetrics([null]),null)});
partial("B4-036",()=>{assert.equal(customerMessageLink("237699000000","Votre reçu est disponible",false),null);assert.ok(customerMessageLink("237699000000","Votre reçu est disponible",true));assert.equal(customerMessageLink("237699000000","OTP 1234",true),null)});
const today="2026-11-30";
partial("B5-015",()=>{const history_28=Array.from({length:28},(_,i)=>({day:new Date(Date.parse(today)-(28-i)*86400000).toISOString().slice(0,10),recorded_xaf:1000}));assert.equal(forecastBacktest({today,history_28}).daily,1000);assert.equal(weekdayForecast({today,history_28}).mae,0);assert.equal(weekdayForecast({today,history_28:history_28.slice(1)}),null)});
partial("B5-016",()=>{const e={ingredients:[{id:"i",available_milli:100,reorder_milli:500}],lots:[{id:"a",ingredient_id:"i",remaining_milli:100,expires_on:"2026-12-02"}]};assert.equal(stockPlan(e,today,7).reorder[0].shortfall,400);assert.equal(stockPlan(null,today),null)});
partial("B5-017",()=>{const e={recipes:[{item_id:"p",ingredient_id:"i",qty_milli:250}],ingredients:[{id:"i",available_milli:1000}],lots:[{ingredient_id:"i",remaining_milli:1000,remaining_cost:800}]};const c={items:[{id:"p",price_xaf:1000}]},w={rules:[]};assert.equal(recipePlan(e,c,w,"p",4,25,today,Date.parse(today)).scenarioUnit,250);assert.equal(recipePlan({...e,lots:[]},c,w,"p",4,0,today,Date.parse(today)).unitCost,null)});
partial("B5-018",()=>{assert.equal(priceScenario(800,500,20).margin,-300);assert.equal(priceScenario(100,100,100),null)});
partial("B5-019",()=>{assert.equal(wasteSummary({losses:[{created_at:today+"T12:00:00Z",loss_cost:300,servings:1}],batches:[]},null,null,today,today).expired.cost,300);assert.equal(wasteSummary(null,null,null,today,today).expired,null)});
partial("B5-020",()=>{const r=anomalyReview({refunds_xaf:200,absolute_cash_variance_xaf:0});assert.equal(r.find(x=>x.code==="CASH").value,0);assert.equal(r.find(x=>x.code==="COST").value,null)});
partial("B5-021",()=>{const p={rows:[{state:"open",assignee_id:"a",starts_at:today+"T01:00:00Z",due_at:today+"T03:00:00Z"},{state:"cancelled",assignee_id:"b",starts_at:today+"T01:00:00Z",due_at:today+"T03:00:00Z"}]};assert.equal(workforceDay(p,today).people,1);assert.equal(workforceDay(null,today),null)});
partial("B5-022",()=>{assert.deepEqual(feedbackReasons({feedback_reasons:[null,{reason:"quality",count:3,comment:"private",customer_id:"synthetic"},{reason:"private",count:2}]}),[{reason:"quality",count:3}]);assert.equal(feedbackReasons({feedback_reasons:[{reason:"quality",count:3},{reason:"quality",count:2}]}),null);assert.equal(feedbackReasons({feedback_reasons:[{reason:"quality",count:-1}]}),null);assert.equal(feedbackReasons({}),null)});
partial("B5-023",()=>{assert.equal(extractDocument("TOTAL TTC : 12 500 FCFA").amount,"12500");assert.equal(extractDocument("TOTAL TTC : 100\nNET A PAYER : 200").ambiguous,true)});
partial("B5-024",()=>{assert.equal(questionTopic("Chiffre d’affaires"),"sales");assert.equal(questionTopic("Supprimer les ventes"),null);assert.equal(answerRows("sales",{})[0].value,null)});
const debt=()=>{const good={id:"a",due_on:today,balance_xaf:500};assert.deepEqual(receivables({sales:[good,{id:"b",due_on:"2026-11-29",balance_xaf:200}]},today),{due:500,late:200,count:2});for(const sales of [[null],[{...good,balance_xaf:-1}],[{...good,due_on:"2026-02-30"}],[good,good],[{...good,balance_xaf:Number.MAX_SAFE_INTEGER},{...good,id:"b",balance_xaf:1}]])assert.equal(receivables({sales},today),null)};
partial("B5-026",debt);partial("B5-027",debt);
partial("B5-028",()=>{assert.equal(answerRows("sales",{recorded_xaf:1.5})[0].value,null);assert.equal(answerRows("feedback",{feedback_average:6})[1].value,null);debt()});
partial("B5-029",()=>{assert.equal(questionTopic("Payer les ventes"),null);assert.equal(questionTopic("Afficher le token de caisse"),null);assert.equal(approvedCompensation([null]),null)});

partial("B5-012",()=>{const privateData={feedback_reasons:[{reason:"quality",count:1,customer_id:"qa-private",comment:"private"}]};assert.deepEqual(feedbackReasons(privateData),[{reason:"quality",count:1}]);assert.equal(questionTopic("Afficher le token de caisse"),null);assert.equal(questionTopic("Modifier les ventes"),null)});
partial("B5-025",async()=>{class Local{static async available(args){assert.deepEqual(args,{langs:["fr-FR"],processLocally:true});return "available"}};assert.equal(await localSpeechAvailable(Local,"fr-FR"),true);assert.equal(await localSpeechAvailable(Local,"xx"),false);assert.equal(await localSpeechAvailable(null,"fr-FR"),false);class Missing{static async available(){return "downloadable"}};assert.equal(await localSpeechAvailable(Missing,"en-US"),false);class Broken{static async available(){throw Error("UNAVAILABLE")}};assert.equal(await localSpeechAvailable(Broken,"en-US"),false)});
test("CTO cross-domain invalid snapshots never become reliable figures",()=>{const e={recipes:[{item_id:"p",ingredient_id:"i",qty_milli:250}],ingredients:[{id:"i",available_milli:1000}],lots:[{id:"l",ingredient_id:"i",remaining_milli:1000,remaining_cost:800}]};const c={items:[{id:"p",price_xaf:1000}]},w={rules:[]};assert.ok(recipePlan(e,c,w,"p",4,0,today,Date.parse(today)));for(const bad of [{...e,recipes:[...e.recipes,...e.recipes]},{...e,lots:[...e.lots,...e.lots]},{...e,lots:[null]},{...e,lots:[{...e.lots[0],remaining_cost:-1}]}])assert.equal(recipePlan(bad,c,w,"p",4,0,today,Date.parse(today)),null);assert.equal(wasteSummary({losses:[null]},null,null,today,today).expired,null);const r={created_at:today+"T12:00:00Z",loss_cost:Number.MAX_SAFE_INTEGER,servings:1};assert.equal(wasteSummary({losses:[r,r]},null,null,today,today).expired,null);assert.equal(approvedCompensation([{id:"x",kind:"bonus",state:"approved",amount_xaf:100},{id:"x",kind:"bonus",state:"approved",amount_xaf:100}]),null);assert.equal(extractDocument("DATE: 2026-11-30\nDATE: 2026-11-29\nTOTAL TTC : 500").ambiguous,true);assert.equal(questionTopic(null),null)});

// Actual service-worker handler executed in an isolated browser-like VM.
// This proves cache boundaries; a real browser qualification remains necessary.
import {readFileSync} from "node:fs";
import vm from "node:vm";
partial("B6-013",async()=>{
 const handlers={},writes=[],deletes=[],fetches=[];
 const response={ok:true,type:"basic",clone(){return this}};
 const cache={match:async()=>undefined,put:async(...a)=>writes.push(a)};
 const source=readFileSync(new URL("../../../../apps/web/zipple/public/sw.js",import.meta.url),"utf8");
 const current=source.match(/const CACHE="(zipple-shell-v\d+)";/)?.[1];
 assert.ok(current,"ZIPPLE versioned shell cache");
 assert.ok(Number(current.match(/\d+$/)[0])>=8,"offline precache revision cannot regress");
 const previous=["zipple-shell-v5","zipple-shell-v6","zipple-shell-v7",`zipple-shell-v${Number(current.match(/\d+$/)[0])-1}`];
 const obsolete=[...new Set(previous)].filter(k=>k!==current),other="other-app";
 const keys=[...obsolete,current,other],opened=[];
 vm.runInNewContext(source,{URL,Response,self:{location:{origin:"https://zipple.test"},clients:{claim:async()=>{}},addEventListener:(k,fn)=>handlers[k]=fn},caches:{open:async k=>{opened.push(k);return cache},keys:async()=>keys,delete:async k=>deletes.push(k)},fetch:async r=>{fetches.push(r);return response}});
 let task;handlers.activate({waitUntil:p=>task=p});await task;
 assert.deepEqual(deletes,obsolete);assert.ok(!deletes.includes(current));assert.ok(!deletes.includes(other));
 const invoke=(path,method="GET",headers={},mode="cors")=>{let result;handlers.fetch({request:{url:"https://zipple.test"+path,method,headers:{has:k=>Object.hasOwn(headers,k)},mode},respondWith:p=>result=p});return result};
 for(const [path,method,headers] of [["/gateway/login","GET",{}],["/zipple-business/snapshot","GET",{}],["/api/private","GET",{}],["/session/refresh","GET",{}],["/assets/private.js","GET",{authorization:"fixture"}],["/assets/main.js","POST",{}],["/assets/main.js","GET",{range:"fixture"}]])assert.equal(invoke(path,method,headers),undefined);
 assert.equal(await invoke("/assets/unlisted.js?private=fixture"),response);assert.equal(writes.length,0);assert.equal(fetches.length,1);assert.deepEqual(opened,[current]);
});

import {spawnSync} from "node:child_process";
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {packagePrice,upgradeProrata,giftMonthsAllowed} from "../../../../packages/billing-core/src/index.js";
import {quote,referralWave,qualifiesFirstPayment} from "../contracts/zipple-policy.mjs";
const readRepo=p=>readFileSync(new URL("../../../../"+p,import.meta.url),"utf8");
const luma=hex=>{const rgb=hex.match(/../g).map(n=>parseInt(n,16)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]};
const contrast=(a,b)=>(Math.max(luma(a),luma(b))+.05)/(Math.min(luma(a),luma(b))+.05);
partial("B6-010",()=>{const css=readRepo("apps/web/zipple/src/zipple.css");const g=css.match(/\.primary\{background:linear-gradient\(180deg,#([0-9a-f]{6}),#([0-9a-f]{6})\);color:#fff/i);assert.ok(g);for(const color of g.slice(1))assert.ok(contrast("ffffff",color)>=4.5);assert.ok(contrast("142744","F9FAFC")>=4.5);assert.ok(contrast("E4EBF2","1D304D")>=4.5);assert.match(css,/\.recovery\{[^}]*color:var\(--ink\)/);});
partial("B6-021",()=>{const root=mkdtempSync(join(tmpdir(),"zipple-diag-"));try{
 const dir=join(root,"apps/android/zipple/build/outputs/androidTest-results/connected");mkdirSync(dir,{recursive:true});
 writeFileSync(join(dir,"fixture.xml"),'<testsuite><testcase name="PRIVATE_TEST_NAME"><failure message="ZIPPLE_BULK2_STEP_FAILED: SECRET_VALUE 699123456">Caused by: java.lang.IllegalArgumentException; persisted table zone</failure></testcase></testsuite>');
 const p=spawnSync("python3",[fileURLToPath(new URL("./local-diagnostics.py",import.meta.url))],{cwd:root,encoding:"utf8"});assert.equal(p.status,0,p.stderr);
 assert.match(p.stdout,/ANDROID_FAILURE instrumented_step cause=IllegalArgumentException/);assert.match(p.stdout,/ANDROID_ASSERTION_LABEL persisted table zone/);assert.doesNotMatch(p.stdout,/PRIVATE_TEST_NAME|SECRET_VALUE|699123456/);
}finally{rmSync(root,{recursive:true,force:true})}});
partial("B6-025",()=>{const manifest=readRepo("apps/android/zipple/src/main/AndroidManifest.xml");assert.match(manifest,/android:allowBackup="false"/);assert.match(manifest,/android:usesCleartextTraffic="false"/);assert.match(manifest,/<provider[^>]*android:exported="false"/);
 const permissions=[...manifest.matchAll(/<uses-permission android:name="([^"]+)"/g)].map(x=>x[1]).sort();assert.deepEqual(permissions,["android.permission.ACCESS_COARSE_LOCATION","android.permission.ACCESS_FINE_LOCATION","android.permission.ACCESS_NETWORK_STATE","android.permission.INTERNET","android.permission.RECORD_AUDIO","android.permission.USE_BIOMETRIC"]);
 const p=JSON.parse(readRepo("apps/web/zipple/package.json"));for(const n of ["qrcode","jspdf","tesseract.js","tesseract.js-core","@tesseract.js-data/fra","@tesseract.js-data/eng"])assert.match(p.dependencies[n],/^\d+\.\d+\.\d+$/);
});
partial("B6-030",()=>{for(const [plan,price] of [["ACCESS",5000],["PREMIUM",18000]])assert.equal(quote(plan,"annual").amount,packagePrice(price,12));assert.equal(upgradeProrata(5000,18000,0),0);assert.equal(giftMonthsAllowed(3,1),0);assert.equal(referralWave(5,"annual").rewardKind,"annual_extension_month");assert.equal(qualifiesFirstPayment({appId:"NAXA_SERVICES",serverVerified:true,firstPaid:true,status:"confirmed",amount:5000,eventId:"e",subscriptionId:"s",referrerOrg:"a",referredOrg:"b"}),false);});
