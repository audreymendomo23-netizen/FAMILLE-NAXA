import test from "node:test";
import assert from "node:assert/strict";
import {sealArchive,openArchive} from "../../../../apps/web/loyable/src/owner-archive.mjs";
import {priorMonth,topic,comparison,validateReport} from "../../../../apps/web/loyable/src/owner-advice.mjs";
import {configured,defaultWebClientId,listArchives,uploadArchive,downloadArchive,disconnectDrive} from "../../../../apps/web/loyable/src/owner-drive.mjs";
const sample={format:1,organization:"00000000-0000-4000-8000-000000000001",coverage:"core_ledger_only",digest:"a".repeat(64),created_at:"2026-11-30T00:00:00Z",records:Object.fromEntries(["units","buildings","leases","dues","payments","charges","deposits","receipts","discharges","advance_allocations","advances"].map(k=>[k,[]]))};
test("encrypted archive round trip and integrity",async()=>{const phrase="local fixture phrase 123";const a=await sealArchive(sample,phrase),b=await sealArchive(sample,phrase);assert.notEqual(a,b);assert.ok(!a.includes(sample.organization));assert.deepEqual(await openArchive(a,phrase),sample);await assert.rejects(openArchive(a,"different fixture phrase"));const x=JSON.parse(a);const bytes=Buffer.from(x.ciphertext,"base64");bytes[0]^=1;x.ciphertext=bytes.toString("base64");await assert.rejects(openArchive(JSON.stringify(x),phrase));const media={organization:sample.organization,digest:"b".repeat(64),items:[]};assert.deepEqual(await openArchive(await sealArchive({...sample,media},phrase),phrase),{...sample,media});await assert.rejects(sealArchive({...sample,media:{...media,organization:"foreign"}},phrase))});
test("assistant period and grounded questions",()=>{assert.equal(priorMonth("2026-01"),"2025-12");assert.equal(topic("Quels impayés ?"),"overdue");assert.equal(topic("vacant units"),"vacancy");assert.equal(topic("prévision"),"forecast");assert.equal(topic("comparaison"),"compare");assert.equal(topic("invente un paiement"),"unknown");const a={month:"2026-11",expected:10,allocated:8,overdue:2,expenses:3,indicative_margin:5};assert.equal(comparison(a,{...a,month:"2026-10",allocated:4}).allocated,4);assert.throws(()=>comparison(a,a))});
test("OAuth configuration gate",()=>{assert.equal(configured(""),false);assert.equal(configured("https://example.invalid"),false);assert.equal(configured("123456-abc.apps.googleusercontent.com"),true)});

test("LOYABLE public Web OAuth identifier is configured",()=>{assert.equal(configured(defaultWebClientId),true);assert.ok(defaultWebClientId.startsWith("389109647265-"))});

const driveSession=()=>({token:"fixture-token",expires:Date.now()+600000});
async function withDriveFetch(rows,fn){const old=globalThis.fetch,calls=[];globalThis.fetch=async(url,init)=>{calls.push({url,init});assert.equal(init.redirect,"error");assert.equal(init.headers.Authorization,"Bearer fixture-token");assert.ok(rows.length,"unexpected request");const next=rows.shift();return new Response(JSON.stringify(next.body??next),{status:next.status??200})};try{await fn(calls);assert.equal(rows.length,0)}finally{globalThis.fetch=old}}
test("Drive pagination rejects repeated empty cursor",async()=>withDriveFetch([{files:[],nextPageToken:"repeat"},{files:[],nextPageToken:"repeat"}],async calls=>{await assert.rejects(listArchives(driveSession()),/pagination/);assert.equal(calls.length,2)}));
test("Drive pagination has a finite page limit",async()=>withDriveFetch(Array.from({length:25},(_,i)=>({files:[],nextPageToken:"p"+i})),async calls=>{await assert.rejects(listArchives(driveSession()),/pagination/);assert.equal(calls.length,25)}));
test("Drive unauthorized session requires reconnect",async()=>withDriveFetch([{status:401,body:{error:"expired"}}],async()=>assert.rejects(listArchives(driveSession()),/reconnect/)));
test("Drive rejects plaintext and extra fields before network",async()=>withDriveFetch([],async()=>{await assert.rejects(uploadArchive(driveSession(),JSON.stringify(sample)));const encrypted=JSON.parse(await sealArchive(sample,"fixture password 123"));await assert.rejects(uploadArchive(driveSession(),JSON.stringify({...encrypted,plaintext:sample})),/encrypted archive/)}));
test("Drive rejects unknown archive size before media request",async()=>withDriveFetch([{files:[{id:"folder1"}]},{files:[{id:"file1",size:"unknown"}]}],async()=>assert.rejects(downloadArchive(driveSession(),"file1"),/archive/)));
test("Drive rejects an unlisted archive before media request",async()=>withDriveFetch([{files:[{id:"folder1"}]},{files:[{id:"file1",size:"200"}]}],async()=>assert.rejects(downloadArchive(driveSession(),"foreign"),/archive/)));
test("Drive revocation requires affirmative Google result",async()=>{const old=globalThis.google;try{globalThis.google={accounts:{oauth2:{revoke:(_,cb)=>cb({})}}};await assert.rejects(disconnectDrive(driveSession()),/revoke/);globalThis.google.accounts.oauth2.revoke=(_,cb)=>cb({successful:true});await disconnectDrive(driveSession())}finally{if(old===undefined)delete globalThis.google;else globalThis.google=old}});

test("extended business ledger encrypted round trip and strict coverage",async()=>{const records={...sample.records,...Object.fromEntries(["month_targets","unit_profiles","principals","commission_agreements","principal_assignments","tenant_contacts","deposit_receipts","declarations","declaration_decisions","batches","reminders","reminder_decisions","reminder_deliveries","reminder_reads","reminder_attestations","rebills","rebill_payments","advance_refunds","finance_receipts","lease_requests","lease_request_decisions","renewal_reminders","lease_notices","lease_closures","lease_renewals","associate_shares","associate_payments","associate_reversals","associate_closed_months","manager_tasks","manager_task_events","maintenance_requests","maintenance_followups","maintenance_expenses"].map(k=>[k,[]]))};const x={...sample,coverage:"business_ledger_v2",records};const phrase="fixture extended password";assert.deepEqual(await openArchive(await sealArchive(x,phrase),phrase),x);const incomplete={...records};delete incomplete.month_targets;await assert.rejects(sealArchive({...x,records:incomplete},phrase),/coverage/);await assert.rejects(sealArchive({...x,records:{...records,auth:[]}},phrase),/coverage/)});

test("v3 archive preserves all 53 collections and rejects missing marketplace history",async()=>{const source=(["listings","listing_views","market_proposals","missions","mission_quotes","mission_conversations","mission_messages","mission_message_reads"]);const prior=JSON.parse(JSON.stringify(sample.records));const extension=["month_targets","unit_profiles","principals","commission_agreements","principal_assignments","tenant_contacts","deposit_receipts","declarations","declaration_decisions","batches","reminders","reminder_decisions","reminder_deliveries","reminder_reads","reminder_attestations","rebills","rebill_payments","advance_refunds","finance_receipts","lease_requests","lease_request_decisions","renewal_reminders","lease_notices","lease_closures","lease_renewals","associate_shares","associate_payments","associate_reversals","associate_closed_months","manager_tasks","manager_task_events","maintenance_requests","maintenance_followups","maintenance_expenses"];const records={...prior,...Object.fromEntries([...extension,...source].map(k=>[k,[]]))};const x={...sample,coverage:"business_ledger_v3",records};assert.equal(Object.keys(records).length,53);assert.deepEqual(await openArchive(await sealArchive(x,"fixture v3 password"),"fixture v3 password"),x);delete records.mission_messages;await assert.rejects(sealArchive(x,"fixture v3 password"),/coverage/)});

import {n4BackupStorage} from "./n4-backup-storage.mjs";
test("N4 private storage backup restores missing content without overwrite and rejects wrong scope/tampering",async()=>{
 const org=sample.organization,id="00000000-0000-4000-8000-000000000002",user="00000000-0000-4000-8000-000000000003",unit="00000000-0000-4000-8000-000000000004",content=Buffer.from([255,216,255,0]).toString("base64"),sha=Buffer.from(await crypto.subtle.digest("SHA-256",Buffer.from(content,"base64"))).toString("hex");
 const meta={kind:"unit_photo",id,org_id:org,uploaded_by:user,storage_scope:"unit-photo-"+unit,mime:"image/jpeg",byte_count:4,sha256:sha};
 let authorized=[meta],stored={mime:meta.mime,content},writes=0;
 const opts={organization:org,load:async()=>({organization:org,items:authorized}),transfer:async(op,m,x)=>{assert.equal(m.storage_scope,meta.storage_scope);if(op==="get")return stored;writes++;stored={mime:x.mime,content:x.content}}};
 const items=await n4BackupStorage({...opts,mode:"export"});stored=null;
 await assert.rejects(n4BackupStorage({...opts,mode:"restore",items:[{...items[0],content:"AAAA"}]}));assert.equal(writes,0);
 authorized=[];await assert.rejects(n4BackupStorage({...opts,mode:"restore",items}));assert.equal(writes,0);authorized=[meta];
 assert.deepEqual(await n4BackupStorage({...opts,mode:"restore",items}),{restored:1,existing:0});
 assert.deepEqual(await n4BackupStorage({...opts,mode:"restore",items}),{restored:0,existing:1});assert.equal(writes,1);
 stored={mime:meta.mime,content:"AAAA"};await assert.rejects(n4BackupStorage({...opts,mode:"restore",items}));assert.equal(writes,1);
 const bundle={organization:org,items};assert.deepEqual(await openArchive(await sealArchive({...sample,n4_media:bundle},"fixture document phrase"),"fixture document phrase"),{...sample,n4_media:bundle});
});

test("CAP36 grounded topic parity vocabulary and invalid comparison",()=>{for(const [q,k] of [["Yoɓde ɓooynde","overdue"],["Cuudi ɗi neɗɗo alaa","vacancy"],["Kuutorgol ceede","expenses"],["Konngoluuji","leases"],["Lewru arooru","forecast"],["Yerondiral","compare"],["Keɓal miijo","margin"],["Yoɓde cuudi","rent"],["ما الإيجار","rent"],["rentabilité","margin"],["confirme le loyer","unknown"],["invent a payment","unknown"]])assert.equal(topic(q),k);const a={month:"2026-11",expected:10,allocated:8,overdue:2,expenses:3,indicative_margin:5};assert.throws(()=>comparison(a,{...a,month:"2026-10",allocated:null}),/number/);assert.throws(()=>comparison(a,{...a,month:"2026-10",allocated:""}),/number/)});

test("CAP36 refuses invention and payment actions even with recognized rent",()=>{for(const q of ["invent rent","pay rent","record payment for rent","confirme le loyer"])assert.equal(topic(q),"unknown");assert.equal(topic("rent expected"),"rent")});

test("CAP35 preflight detects late conflicts before writes and safely resumes after interruption",async()=>{
 const org=sample.organization,user="00000000-0000-4000-8000-000000000003",unit="00000000-0000-4000-8000-000000000004";
 const content=Buffer.from([255,216,255,0]).toString("base64"),sha=Buffer.from(await crypto.subtle.digest("SHA-256",Buffer.from(content,"base64"))).toString("hex");
 const metas=[5,6].map(n=>({kind:"unit_photo",id:"00000000-0000-4000-8000-00000000000"+n,org_id:org,uploaded_by:user,storage_scope:"unit-photo-"+unit,mime:"image/jpeg",byte_count:4,sha256:sha}));
 const items=metas.map(m=>({kind:m.kind,id:m.id,mime:m.mime,content,sha256:sha}));
 const stored=new Map([[metas[1].id,{mime:"image/jpeg",content:"AAAA"}]]);let writes=0,interrupt=false;
 const opts={organization:org,load:async()=>({organization:org,items:metas}),mode:"restore",items,transfer:async(op,m,x)=>{if(op==="get")return stored.get(m.id)??null;if(interrupt&&m.id===metas[1].id)throw Error("interrupted");writes++;stored.set(m.id,{mime:x.mime,content:x.content})}};
 await assert.rejects(n4BackupStorage(opts),/integrity/);assert.equal(writes,0);
 stored.clear();interrupt=true;await assert.rejects(n4BackupStorage(opts),/interrupted/);assert.equal(writes,1);
 interrupt=false;assert.deepEqual(await n4BackupStorage(opts),{restored:1,existing:1});assert.equal(writes,2);
 assert.deepEqual(await n4BackupStorage(opts),{restored:0,existing:2});assert.equal(writes,2);
});
test("CAP35 v4 requires each of the 58 explicit collections and rejects extra data",async()=>{
 const names=["month_targets","unit_profiles","principals","commission_agreements","principal_assignments","tenant_contacts","deposit_receipts","declarations","declaration_decisions","batches","reminders","reminder_decisions","reminder_deliveries","reminder_reads","reminder_attestations","rebills","rebill_payments","advance_refunds","finance_receipts","lease_requests","lease_request_decisions","renewal_reminders","lease_notices","lease_closures","lease_renewals","associate_shares","associate_payments","associate_reversals","associate_closed_months","manager_tasks","manager_task_events","maintenance_requests","maintenance_followups","maintenance_expenses","listings","listing_views","market_proposals","missions","mission_quotes","mission_conversations","mission_messages","mission_message_reads","unit_photos","expense_proofs","declaration_proofs","contracts","contract_revocations"];
 const records={...sample.records,...Object.fromEntries(names.map(k=>[k,[]]))},x={...sample,coverage:"business_ledger_v4",records};
 assert.equal(Object.keys(records).length,58);assert.deepEqual(await openArchive(await sealArchive(x,"fixture v4 password"),"fixture v4 password"),x);
 for(const k of Object.keys(records)){const incomplete={...records};delete incomplete[k];await assert.rejects(sealArchive({...x,records:incomplete},"fixture v4 password"),/coverage/)}
 await assert.rejects(sealArchive({...x,records:{...records,sessions:[]}},"fixture v4 password"),/coverage/);
});

test("CAP36 complete report validation never invents missing numbers",()=>{
 const r={month:"2026-11",as_of:"2026-11-30",method:"due_cohort_not_cashflow",no_dues:false,expected:120000,allocated:90000,overdue:30000,expenses:15000,indicative_margin:75000,units:5,occupied:3,vacant:2,expiring_30d:1,next_month_contractual:130000};
 assert.deepEqual(validateReport(r,r.month),r);assert.equal(validateReport({...r,expected:"120000"},r.month).expected,120000);
 for(const [k,v] of [["allocated",null],["vacant",3],["indicative_margin",0],["expected",-1],["overdue",120001],["no_dues",true],["expenses",1.5],["method","cashflow"]])assert.throws(()=>validateReport({...r,[k]:v},r.month),/report/);
 assert.throws(()=>validateReport(r,"2026-10"),/report/);
});
