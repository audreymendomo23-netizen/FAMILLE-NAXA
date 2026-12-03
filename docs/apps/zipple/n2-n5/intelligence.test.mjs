import test from "node:test";import assert from "node:assert/strict";
import {stockPlan,priceScenario,receivables,forecastBacktest} from "../../../../apps/web/zipple/src/business/intelligence.mjs";
test("B5-016 stock threshold, expiry horizon and depleted lots",()=>{const erp={ingredients:[{id:"i",name:"Farine",unit:"kg",available_milli:500,reorder_milli:1000}],lots:[{id:"a",ingredient_id:"i",remaining_milli:500,expires_on:"2026-11-30"},{id:"b",ingredient_id:"i",remaining_milli:0,expires_on:"2026-11-27"},{id:"c",ingredient_id:"i",remaining_milli:100,expires_on:"2027-01-01"}]};const s=stockPlan(erp,"2026-11-27",7);assert.equal(s.reorder[0].shortfall,500);assert.deepEqual(s.expiring.map(x=>x.id),["a"]);assert.equal(stockPlan(null,"2026-11-27"),null)});
test("B5-018 price margin and safe bounds",()=>{assert.deepEqual(priceScenario(700,1000,30),{margin:300,marginPct:30,suggested:1000});assert.equal(priceScenario(800,500,20).margin,-300);assert.equal(priceScenario(1,0,20),null);assert.equal(priceScenario(1,1,100),null);assert.equal(priceScenario(2147483647,1,99),null)});
test("B5-015 rolling forecast backtest does not invent missing days",()=>{const today="2026-11-27";const history_28=Array.from({length:28},(_,i)=>({day:new Date(Date.parse(today)-(28-i)*86400000).toISOString().slice(0,10),recorded_xaf:1000}));assert.deepEqual(forecastBacktest({today,history_28}),{daily:1000,mae:0,wape:0,observations:21});assert.equal(forecastBacktest({today,history_28:history_28.slice(1)}),null)});
test("B5-026 B5-027 due and late balances, excludes settled",()=>{assert.deepEqual(receivables({sales:[{due_on:"2026-11-27",balance_xaf:500},{due_on:"2026-11-26",balance_xaf:200},{due_on:"2026-11-25",balance_xaf:0},{due_on:"2026-11-28",balance_xaf:100}]},"2026-11-27"),{due:500,late:200,count:2});assert.equal(receivables(null,"2026-11-27"),null)});

import {recipePlan,wasteSummary,workforceDay,anomalyReview} from "../../../../apps/web/zipple/src/business/intelligence.mjs";
test("B5-017 recipe cost, shortage, variation and incomplete stock",()=>{const erp={recipes:[{item_id:"p",ingredient_id:"i",qty_milli:250}],ingredients:[{id:"i",name:"Farine",unit:"kg",available_milli:1000}],lots:[{ingredient_id:"i",remaining_milli:1000,remaining_cost:800,expires_on:"2026-11-30"}],batches:[{item_id:"p",servings:5,cost_xaf:1200,created_at:"2026-11-25"}]};const catalog={items:[{id:"p",price_xaf:1000}]},weighted={rules:[]},now=Date.parse("2026-11-27T10:00:00Z");const p=recipePlan(erp,catalog,weighted,"p",4,25,"2026-11-27",now);assert.equal(p.materialCost,800);assert.equal(p.unitCost,200);assert.equal(p.scenarioUnit,250);assert.equal(p.historicalUnit,240);assert.equal(recipePlan(erp,catalog,weighted,"p",5,0,"2026-11-27",now).detail[0].shortage,250);assert.equal(recipePlan({...erp,lots:[]},catalog,weighted,"p",4,0,"2026-11-27",now).unitCost,null);assert.equal(recipePlan(erp,catalog,{rules:[{item_id:"p"}]},"p",4,0,"2026-11-27",now),null)});
test("B5-019 period loss and cumulative losses stay distinct",()=>{const s=wasteSummary({losses:[{created_at:"2026-11-26T23:30:00Z",loss_cost:200,servings:2},{created_at:"2026-11-25T10:00:00Z",loss_cost:500,servings:3}],batches:[{expired:true,remaining_cost_xaf:700,remaining_servings:2}]},{yields:[{loss_cost:300,discarded_servings:3}]},{loss_cost_xaf:400},"2026-11-27","2026-11-27");assert.deepEqual(s.expired,{count:1,servings:2,cost:200});assert.equal(s.braise.cost,300);assert.equal(s.inventory,400);assert.equal(s.atRisk.cost,700);assert.equal(wasteSummary(null,null,null,"2026-11-27","2026-11-27").expired,null)});
test("B5-021 schedule crossing midnight and distinct staff per hour",()=>{const p={rows:[{state:"open",assignee_id:"a",starts_at:"2026-11-26T22:30:00Z",due_at:"2026-11-27T01:00:00Z"},{state:"done",assignee_id:"a",starts_at:"2026-11-27T00:00:00Z",due_at:"2026-11-27T03:00:00Z"},{state:"cancelled",assignee_id:"b",starts_at:"2026-11-27T00:00:00Z",due_at:"2026-11-27T03:00:00Z"}]};const s=workforceDay(p,"2026-11-27");assert.equal(s.shifts,2);assert.equal(s.people,1);assert.equal(s.hours[1].staff,1);assert.equal(s.hours[4].staff,0);assert.equal(workforceDay(null,"2026-11-27"),null)});
test("B5-020 missing metrics are not fabricated",()=>{const r=anomalyReview({refunds_xaf:200,absolute_cash_variance_xaf:0});assert.equal(r.find(x=>x.code==="REFUNDS").value,200);assert.equal(r.find(x=>x.code==="COST").value,null);assert.equal(r.find(x=>x.code==="CASH").value,0)});

import {questionTopic,answerRows,feedbackReasons,extractDocument,reconcilePurchase} from "../../../../apps/web/zipple/src/business/companion.mjs";
test("B5-024 local read-only topics and unavailable metrics",()=>{assert.equal(questionTopic("Quel chiffre d’affaires ?"),"sales");assert.equal(questionTopic("Afficher les ventes du groupe"),null);assert.equal(questionTopic("Groupe"),"group");assert.equal(questionTopic("Supprimer les ventes"),null);assert.equal(answerRows("sales",{recorded_xaf:0})[0].value,"0");assert.equal(answerRows("sales",{})[0].value,null)});
test("B5-022 scoped reason aggregates without comment data",()=>{assert.deepEqual(feedbackReasons({feedback_reasons:[{reason:"wait",count:2},{reason:"quality",count:3},{reason:"private",count:1}]}).map(x=>x.reason),["quality","wait"]);assert.equal(feedbackReasons({}),null)});
test("B5-023 exact total and ambiguity, no inferred date",()=>{assert.deepEqual(extractDocument("FACTURE N°: F-2027\nDATE: 2026-11-27\nTOTAL TTC : 12 500 FCFA"),{amount:"12500",reference:"F-2027",date:"2026-11-27",ambiguous:false});assert.equal(extractDocument("TOTAL TTC : 1200\nNET A PAYER : 1300").ambiguous,true);assert.equal(extractDocument("TOTAL TTC : 12.50").amount,"");assert.equal(extractDocument("DATE: 2026-02-30").date,"")});

import {comparableWeeks} from "../../../../apps/web/zipple/src/business/intelligence.mjs";
test("ZIPPLE comparable weeks: missing days, duplicates, scope dates and zero baseline",()=>{
 const today="2026-11-30";const history=Array.from({length:14},(_,i)=>({day:new Date(Date.parse(today)-(14-i)*86400000).toISOString().slice(0,10),recorded_xaf:i<7?100:150}));
 assert.deepEqual(comparableWeeks({today,history_28:history}),{actual:1050,previous:700,delta:350,deltaPercent:50});
 assert.equal(comparableWeeks({today,history_28:history.slice(1)}),null);
 assert.equal(comparableWeeks({today,history_28:[...history,history[0]]}),null);
 assert.equal(comparableWeeks({today,history_28:[...history,{day:today,recorded_xaf:100}]}),null);
 assert.equal(comparableWeeks({today,history_28:history.map((x,i)=>({...x,recorded_xaf:i<7?0:150}))}).deltaPercent,null);
});

import {validPosition,positionOnce,validDeliveryTotal} from "../../../../apps/web/zipple/src/business/delivery-guards.mjs";
import {matchesHelp,approvedCompensation,exactMilli} from "../../../../apps/web/zipple/src/business/recovery-guards.mjs";
test("recovery B4-019 GPS one-shot, invalid precision and fee bounds",async()=>{assert.equal(validPosition(4,9,-1),false);assert.equal(validPosition(4,9,101),false);assert.equal(validPosition(91,9,10),false);assert.equal(validPosition(4,9,100),true);assert.deepEqual(await positionOnce({getCurrentPosition(ok,_no,opts){assert.equal(opts.maximumAge,0);ok({coords:{latitude:4,longitude:9,accuracy:20}})}}),{lat:4,lng:9,accuracy:20});await assert.rejects(positionOnce(null));assert.equal(validDeliveryTotal(2147483647,1),false);assert.equal(validDeliveryTotal(1000,0),true);assert.equal(validDeliveryTotal(1000,"500"),false)});
test("recovery B4-032 FAQ accent and multiword, B5-007 compensation safe totals",()=>{assert.equal(matchesHelp("Récupération du compte","recuperation compte"),true);assert.equal(matchesHelp("Récupération du compte","recuperation stock"),false);assert.equal(approvedCompensation([{kind:"bonus",state:"approved",amount_xaf:100},{kind:"advance",state:"pending",amount_xaf:200}]),100);assert.equal(approvedCompensation([{kind:"bonus",state:"approved",amount_xaf:"100"}]),100);assert.equal(approvedCompensation([{kind:"commission",state:"approved",amount_xaf:-5}]),null);assert.equal(approvedCompensation([{kind:"commission",state:"approved",amount_xaf:null}]),null)});
test("recovery B3-003 quantity exact thousandths",()=>{assert.equal(exactMilli("0.001"),1);assert.equal(exactMilli("123.045"),123045);assert.equal(exactMilli("999999999.999"),999999999999);assert.throws(()=>exactMilli("1.0001"));assert.throws(()=>exactMilli("1e3"));assert.throws(()=>exactMilli("-1"))});

import {validEvidenceBytes,knownTarget,referralMetrics} from "../../../../apps/web/zipple/src/business/recovery-guards.mjs";
test("recovery B3-027 evidence signatures are bounded and not malware clearance",()=>{assert.equal(validEvidenceBytes(Uint8Array.from([37,80,68,70,45,49,46,52]),"application/pdf"),true);assert.equal(validEvidenceBytes(new Uint8Array(8),"application/pdf"),false);assert.equal(validEvidenceBytes(new Uint8Array(2097153),"image/png"),false);assert.equal(validEvidenceBytes(Uint8Array.from([137,80,78,71,13,10,26,10]),"image/png"),true)});
test("recovery B4-008 referral snapshot rejects duplicate or invalid observations",()=>{assert.deepEqual(referralMetrics([{id:"a",qualified:true},{id:"b",qualified:false}]),{total:2,qualified:1,pending:1,conversion:50});assert.equal(referralMetrics([{id:"a",qualified:true},{id:"a",qualified:false}]),null);assert.equal(referralMetrics([{id:"a",qualified:"false"}]),null);assert.equal(referralMetrics([]).conversion,null)});
test("recovery B4-034 safe target and B5-023 OCR rejects malformed amounts",()=>{assert.equal(knownTarget("erp",["erp"]),true);assert.equal(knownTarget("//evil.example",["erp"]),false);assert.equal(extractDocument("TOTAL TTC : 1.2.345 FCFA").amount,"");assert.equal(extractDocument("TOTAL TTC : 12.500 FCFA").amount,"12500");assert.equal(extractDocument("TOTAL TTC : 1 23 FCFA").amount,"")});

import {weekdayForecast,fefoEstimate,shiftConflicts} from "../../../../apps/web/zipple/src/business/intelligence.mjs";
import {resolveScopedScan,safePurchaseShare} from "../../../../apps/web/zipple/src/business/recovery-guards.mjs";
test("recovery weekday forecast requires complete unique dated history",()=>{
 const today="2026-11-30",history_28=Array.from({length:28},(_,i)=>({day:new Date(Date.parse(today)-(28-i)*86400000).toISOString().slice(0,10),recorded_xaf:1000+i%7*100}));
 assert.deepEqual(weekdayForecast({today,history_28}),{daily:1000,mae:0,wape:0,observations:14});
 assert.equal(weekdayForecast({today,history_28:history_28.slice(1)}),null);
 assert.equal(weekdayForecast({today,history_28:[...history_28.slice(1),history_28[1]]}),null);
 assert.equal(weekdayForecast({today:"2026-02-30",history_28}),null);
});
test("recovery FEFO estimate uses earliest expiry then entry and refuses missing lot coverage",()=>{
 const today="2026-11-30",now=Date.parse(today+"T10:00:00Z"),lots=[{id:"late",received_at:"2026-11-20",remaining_milli:1000,remaining_cost:900,expires_on:"2026-12-10"},{id:"early",received_at:"2026-11-21",remaining_milli:1000,remaining_cost:200,expires_on:"2026-12-01"}];
 assert.equal(fefoEstimate(lots,2000,1500,today,now),650);
 assert.equal(fefoEstimate(lots,3000,1500,today,now),null);
 assert.equal(fefoEstimate([...lots,lots[0]],3000,1500,today,now),null);
 assert.equal(fefoEstimate([{...lots[0],expires_on:"2026-02-30"}],1000,500,today,now),null);
});
test("recovery planning overlapping shifts not adjacent or cancelled",()=>{
 const rows=[{assignee_id:"a",state:"open",starts_at:"2026-11-30T08:00:00Z",due_at:"2026-11-30T10:00:00Z"},{assignee_id:"a",state:"cancelled",starts_at:"2026-11-30T10:00:00Z",due_at:"2026-11-30T12:00:00Z"}];
 assert.equal(shiftConflicts(rows,"a","2026-11-30T09:00:00Z","2026-11-30T11:00:00Z"),1);
 assert.equal(shiftConflicts(rows,"a","2026-11-30T10:00:00Z","2026-11-30T11:00:00Z"),0);
 assert.equal(shiftConflicts(rows,"b","2026-11-30T09:00:00Z","2026-11-30T11:00:00Z"),0);
});
test("recovery scoped scan rejects ambiguous SKU and lot, allows unique normalized barcode",()=>{
 const lots=[{id:"1",lot_label:"lot-a",ingredient_id:"i"}],ingredients=[{id:"i",sku:"sku-a"}];
 assert.equal(resolveScopedScan(" sku-a ",lots,ingredients),"1");
 assert.equal(resolveScopedScan("sku-a",lots,[...ingredients,{id:"j",sku:"SKU-A"}]),null);
 assert.equal(resolveScopedScan("lot-a",[...lots,lots[0]],ingredients),null);
 assert.equal(resolveScopedScan("lot\n-a",lots,ingredients),null);
});
test("recovery supplier share allows exact XAF amounts but refuses secret-labelled structured fields",()=>{
 assert.equal(safePurchaseShare("237699000000",["BON-1234","Farine"],"Total 12500 FCFA"),"https://wa.me/237699000000?text=Total%2012500%20FCFA");
 assert.equal(safePurchaseShare("237699000000",["OTP 1234"],"Total 12500 FCFA"),null);
 assert.equal(safePurchaseShare("https://example.com",["Farine"],"Total 12500 FCFA"),null);
});
test("recovery companion refuses unsafe or impossible metrics, keeps signed margin",()=>{
 assert.equal(answerRows("sales",{recorded_xaf:1.5})[0].value,null);
 assert.equal(answerRows("sales",{recorded_xaf:-1})[0].value,null);
 assert.equal(answerRows("sales",{recorded_xaf:"9007199254740992"})[0].value,null);
 assert.equal(answerRows("margin",{gross_margin_xaf:-500})[1].value,"-500");
 assert.equal(answerRows("feedback",{feedback_average:6})[1].value,null);
});

test("Global read-only snapshot contradiction: unknown, duplicate and overflow are never zero",()=>{
 const today="2026-11-27",i={id:"i",available_milli:500,reorder_milli:1000},l={id:"l",ingredient_id:"i",remaining_milli:500,expires_on:"2026-11-30"};
 assert.ok(stockPlan({ingredients:[i],lots:[l]},today));
 for(const bad of [{ingredients:[i,i],lots:[l]},{ingredients:[i],lots:[l,l]},{ingredients:[i],lots:[{...l,ingredient_id:"foreign"}]},{ingredients:[null],lots:[]},{ingredients:[i],lots:[{...l,expires_on:"2026-02-30"}]}])assert.equal(stockPlan(bad,today),null);
 const h=Array.from({length:28},(_,j)=>({day:new Date(Date.parse(today)-(28-j)*86400000).toISOString().slice(0,10),recorded_xaf:1000}));
 assert.ok(forecastBacktest({today,history_28:h}));
 for(const history_28 of [[null,...h.slice(1)],[h[1],...h.slice(1)],h.map(x=>({...x,recorded_xaf:Number.MAX_SAFE_INTEGER}))])assert.equal(forecastBacktest({today,history_28}),null);
 assert.equal(workforceDay({rows:[null]},today),null);
 assert.equal(workforceDay({rows:[{state:"open",assignee_id:"a",starts_at:today+"T03:00:00Z",due_at:today+"T02:00:00Z"}]},today),null);
});

test("B5-023 purchase reconciliation: exact, incomplete, ambiguous and invalid snapshots",()=>{
 const row={id:"p1",reference:"PO-123",supplier_id:"s",qty_milli:1000,received_milli:1000,total_xaf:1500,received_cost:1500,paid_xaf:500};
 const snapshot={purchases:[row],batches:[]};
 assert.deepEqual(reconcilePurchase(snapshot," po-123 ","1500"),{ordered:1500,received:1500,paid:500,invoice:1500,delta:0,complete:true,matched:true});
 assert.equal(reconcilePurchase({...snapshot,purchases:[{...row,received_milli:500,received_cost:750}]},"PO-123","1500").matched,false);
 assert.equal(reconcilePurchase(snapshot,"PO-123","1400").delta,-100);
 assert.equal(reconcilePurchase({...snapshot,purchases:[row,{...row,id:"p2"}]},"PO-123",1500),null);
 assert.equal(reconcilePurchase({...snapshot,purchases:[{...row,received_cost:"1.5"}]},"PO-123",1500),null);
 const batch={id:"b",reference:"BATCH",supplier_id:"s",purchase_ids:["p1","p2"]};
 const grouped={purchases:[row,{...row,id:"p2",reference:"PO-124"}],batches:[batch]};
 assert.equal(reconcilePurchase(grouped,"BATCH",3000).matched,true);
 assert.equal(reconcilePurchase(grouped,"PO-123",1500),null);
 assert.equal(reconcilePurchase({...grouped,purchases:[row]},"BATCH",3000),null);
});
