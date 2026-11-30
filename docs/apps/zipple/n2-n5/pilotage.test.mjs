import test from "node:test";import assert from "node:assert/strict";import {estimateDailyReceipts,recoverySignals} from "../../../../apps/web/zipple/src/business/pilotage.mjs";
test("NAXA Services adapted 28-day mean never invents missing days",()=>{const today="2026-11-26",date=Date.parse(today);const history_28=Array.from({length:28},(_,i)=>({day:new Date(date-(i+1)*86400000).toISOString().slice(0,10),recorded_xaf:2500}));assert.deepEqual(estimateDailyReceipts({today,history_28}),{daily_xaf:2500,days:28,method:"mean_28_recorded_days"});assert.equal(estimateDailyReceipts({today,history_28:history_28.slice(1)}),null);assert.equal(estimateDailyReceipts({today,history_28:[...history_28.slice(1),history_28[1]]}),null)});
test("recovery rules are read-only and based on data",()=>{assert.deepEqual(recoverySignals({current_low_stock:2,current_late_orders:0,uncosted_receipts:1,absolute_cash_variance_xaf:100}),[{code:"STOCK",value:2},{code:"COST",value:1},{code:"CASH",value:100}]);});

import {previousPeriod,comparePeriod,confirmedNetSales,pilotageReportRows} from "../../../../apps/web/zipple/src/business/pilotage.mjs";
import {customerMessageLink,receivableTotals,groupResultRows,exactLedgerAmount} from "../../../../apps/web/zipple/src/business/recovery-guards.mjs";
test("recovery previous period equal length across month boundary, exact comparison and unknown data",()=>{
 assert.deepEqual(previousPeriod("2026-11-01","2026-11-03"),{start:"2026-10-29",end:"2026-10-31"});
 assert.equal(previousPeriod("2026-02-30","2026-03-01"),null);
 const a={start:"2026-11-01",end:"2026-11-03",recorded_xaf:1000},b={start:"2026-10-29",end:"2026-10-31",recorded_xaf:800};
 assert.deepEqual(comparePeriod(a,b)[0],{key:"recorded_xaf",current:1000,prior:800,delta:200,percent:25});
 assert.equal(comparePeriod(a,b)[1].delta,null);assert.equal(comparePeriod(a,{...b,end:"2026-10-30"}),null);
 assert.equal(comparePeriod(a,{...b,recorded_xaf:0})[0].percent,null);
});
test("recovery confirmed report never equates sales and cash or invents missing refunds",()=>{
 const s={start:"2026-11-01",end:"2026-11-03",as_of:"2026-11-04T00:00:00Z",recorded_xaf:1000,refunds_xaf:50,credit_notes_xaf:20};
 assert.equal(confirmedNetSales(s),930);assert.equal(confirmedNetSales({...s,refunds_xaf:undefined}),null);
 assert.deepEqual(pilotageReportRows(s,true).find(r=>r[0]==="Gross collections"),["Gross collections","Unavailable FCFA"]);
 assert.equal(pilotageReportRows({...s,as_of:"bad"},true),null);
});
test("recovery CRM sharing requires consent and rejects secrets and standalone codes",()=>{
 assert.equal(customerMessageLink("237699000000","Bonjour",false),null);
 assert.equal(customerMessageLink("237699000000","Votre code secret",true),null);
 assert.equal(customerMessageLink("237699000000","Voici 123456",true),null);
 assert.equal(customerMessageLink("237699000000","Bonjour",true),"https://wa.me/237699000000?text=Bonjour");
});
test("recovery credit exact aggregation and refusal of duplicated invalid rows",()=>{
 const rows=[{id:"a",balance_xaf:100,due_on:"2026-11-29"},{id:"b",balance_xaf:200,due_on:"2026-11-30"},{id:"c",balance_xaf:0,due_on:"2026-12-01"}];
 assert.deepEqual(receivableTotals(rows,"2026-11-30"),{open:"300",late:"100",due:"200",openCount:2,lateCount:1,dueCount:1});
 assert.equal(receivableTotals([...rows,rows[0]],"2026-11-30"),null);
 assert.equal(receivableTotals([{...rows[0],balance_xaf:-1}],"2026-11-30"),null);
});
test("recovery group statement exact signed integers and duplicate site guard",()=>{
 const x={site_id:"a",site_name:"Site A",revenue_xaf:"9007199254740993",expenses_xaf:"9007199254740995",result_xaf:"-2"};
 const totals={revenue_xaf:x.revenue_xaf,expenses_xaf:x.expenses_xaf,result_xaf:x.result_xaf};assert.equal(groupResultRows({...totals,sites_included:1,sites:[x]})[0].result,"-2");assert.equal(groupResultRows({...totals,sites_included:2,sites:[x,x]}),null);
 assert.equal(groupResultRows({...totals,sites_included:1,sites:[{...x,result_xaf:"0"}]}),null);assert.equal(groupResultRows({...totals,result_xaf:"0",sites_included:1,sites:[x]}),null);
 assert.equal(exactLedgerAmount(9007199254740992),null);
});

import {feedbackComparison} from "../../../../apps/web/zipple/src/business/pilotage.mjs";
test("recovery satisfaction trend requires ten reviews per comparable period",()=>{
 const a={start:"2026-11-01",end:"2026-11-03",feedback_count:10,feedback_average:4.25},b={start:"2026-10-29",end:"2026-10-31",feedback_count:12,feedback_average:3.5};
 assert.equal(feedbackComparison(a,b).delta,0.75);assert.equal(feedbackComparison(a,{...b,feedback_count:9}).delta,null);
 assert.equal(feedbackComparison({...a,feedback_average:6},b),null);assert.equal(feedbackComparison(a,{...b,feedback_count:0,feedback_average:null}).sufficient,false);
});

import {sealFinanceArchive,openFinanceArchive,financeRestorePlan} from "../../../../apps/web/zipple/src/business/finance-backup.mjs";
import {webcrypto as archiveCrypto} from "node:crypto";
test("LOYABLE adapted encrypted ZIPPLE archive, wrong password, scope and repair-only plan",async()=>{
 if(!globalThis.crypto)Object.defineProperty(globalThis,"crypto",{value:archiveCrypto});
 const org="10000000-0000-4000-8000-000000000001",site="10000000-0000-4000-8000-000000000002",id="10000000-0000-4000-8000-000000000003",source="10000000-0000-4000-8000-000000000004";
 const bytes=new TextEncoder().encode("%PDF-1.4");const sha=Buffer.from(await crypto.subtle.digest("SHA-256",bytes)).toString("hex");const doc={id,source_id:source,source_kind:"sale",label:"Test",mime:"application/pdf",sha256_hex:sha,size_bytes:bytes.length,integrity:true,base64:Buffer.from(bytes).toString("base64")};
 const a={format:1,coverage:"finance_documents_only",organization:org,site,created_at:"2026-11-30T00:00:00Z",blocked_excluded:0,documents:[doc]};
 const raw=await sealFinanceArchive(a,"test-password-123");assert.ok(!raw.includes(doc.base64));assert.deepEqual(await openFinanceArchive(raw,"test-password-123"),a);await assert.rejects(openFinanceArchive(raw,"incorrect-password"));
 assert.equal(financeRestorePlan(a,{...a,documents:[{...doc,integrity:false}]}).repair.length,1);assert.equal(financeRestorePlan(a,{...a,documents:[doc]}).existing.length,1);assert.equal(financeRestorePlan(a,{...a,documents:[]}).unavailable.length,1);assert.throws(()=>financeRestorePlan(a,{...a,site:org}));await assert.rejects(sealFinanceArchive({...a,documents:[{...doc,sha256_hex:"0".repeat(64)}]},"test-password-123"));
});
