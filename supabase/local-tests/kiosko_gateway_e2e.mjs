// CI-only HTTP -> real PostgreSQL. Claims are synthetic; this is not hosted Supabase Auth.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createServer} from 'node:http';
import {createRpcTransport,readWorkspaceContext} from '../../apps/web/kiosko/src/rpc-transport.mjs';
import {createOperationsCenter,centralCatalog} from '../../apps/web/kiosko/src/operations-center.mjs';
import {createDurableTreasury} from '../../apps/web/kiosko/src/durable-treasury.mjs';
import {connectedJournalRows,journalBytes} from '../../apps/web/kiosko/src/connected-report.mjs';
import {createTransferBridge} from '../../apps/web/kiosko/src/transfer-bridge.mjs';
import {createBusinessBridge} from '../../apps/web/kiosko/src/business-bridge.mjs';
import {createWorkspaceBridge} from '../../apps/web/kiosko/src/workspace-bridge.mjs';
if(process.env.PGHOST!=='127.0.0.1'||process.env.PGDATABASE!=='kiosko_ci')throw Error('LOCAL_ONLY');
function query(sql){const r=spawnSync('psql',['-X','-qAt','-v','ON_ERROR_STOP=1','-c',sql],{encoding:'utf8'});if(r.status!==0)throw Error(r.stderr||'PSQL_FAILED');return r.stdout.trim()}
const app=query("select id from famille_core.applications where code='kiosko'"),foreign=query("select id from famille_core.applications where code='campus237'");
const user='91000000-0000-0000-0000-000000000001',org='92000000-0000-0000-0000-000000000001',site='93000000-0000-0000-0000-000000000001',session='97000000-0000-0000-0000-000000000001';
const uid=n=>'99000000-0000-0000-0000-'+String(n).padStart(12,'0');
const lit=v=>"convert_from(decode('"+Buffer.from(v).toString('hex')+"','hex'),'UTF8')";
function call(op,args,mode='owner',expected=op==='workspace_context'?null:user){
 const actor=mode==='reviewer'?'91000000-0000-0000-0000-000000000002':user;const claims={session_id:mode==='reviewer'?'97000000-0000-0000-0000-000000000002':mode==='revoked'?uid(999):session,app_metadata:{active_app_id:mode==='foreign'?foreign:app,...(mode==='setup'?{must_change_password:true}:{})}};
 return JSON.parse(query("set role "+(mode==='anon'?'anon':'authenticated')+";set request.jwt.claim.sub='"+actor+"';set request.jwt.claims='"+JSON.stringify(claims)+"';select public.kiosko_gateway("+lit(op)+","+lit(JSON.stringify(args))+"::jsonb,"+(expected===null?"null":lit(expected)+"::uuid")+");"));
}
const server=createServer(async(req,res)=>{
 try{if(req.method!=='POST'||req.url!=='/rest/v1/rpc/kiosko_gateway'||req.headers.apikey!=='sb_publishable_local_fixture')throw Error('INVALID_TEST_REQUEST');
 const mode={'Bearer synthetic-owner-session-token':'owner','Bearer synthetic-reviewer-session-token':'reviewer','Bearer synthetic-setup-session-token':'setup','Bearer synthetic-foreign-session-token':'foreign','Bearer synthetic-revoked-session-token':'revoked'}[req.headers.authorization];if(!mode)throw Error('scope_denied');
 let body='';for await(const chunk of req){body+=chunk;if(body.length>20000)throw Error('TOO_LARGE')};const x=JSON.parse(body);
 const r=call(x.p_operation,x.p_args,mode,x.p_actor);res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(r))
 }catch(e){res.writeHead(403,{'Content-Type':'application/json'});res.end(JSON.stringify({code:/scope_denied|setup_required|permission denied/.test(e.message)?'42501':'22023'}))}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
try{
 const invokeFor=mode=>createRpcTransport({origin:'http://127.0.0.1:'+server.address().port,publishableKey:'sb_publishable_local_fixture',allowLoopback:true,getAccessToken:async()=> 'synthetic-'+mode+'-session-token'});
 const invoke=invokeFor('owner'),context=await readWorkspaceContext(invoke);assert.equal(context.actor,user);assert.equal(context.sites[0].site_id,site);
 const scope={appCode:'kiosko',orgId:org,appId:app,siteId:site,userId:user},bridge=createWorkspaceBridge(scope,invoke);
 const start=await bridge.treasury();assert.equal(start.shift_open,true);
 const cmd={eventId:uid(100),kind:'deposit',network:'OM',amount:100,version:start.version};
 const posted=await bridge.post(cmd);assert.equal(posted.cash_after,start.cash+100);assert.equal(posted.om_after,start.om-100);assert.deepEqual(await bridge.post(cmd),posted);
 assert.equal((await bridge.treasury()).version,start.version+1);assert.equal((await bridge.subscription()).workspace_allowed,true);
 const date=query("select (now() at time zone 'Africa/Douala')::date");assert.equal((await bridge.budget(date.slice(0,7)+'-01')).site_id,site);
 const p={p_org:org,p_app:app,p_site:site},product=uid(101),supplier=uid(102),customer=uid(103),staff=uid(104);
 await invoke('create_product',{...p,p_id:product,p_sku:'E2E-SKU',p_name:'Synthetic item',p_price:2000});
 await invoke('create_supplier',{...p,p_id:supplier,p_name:'Synthetic supplier'});
 await invoke('post_stock',{...p,p_event:uid(105),p_product:product,p_kind:'receive',p_supplier:supplier,p_qty:10,p_unit:1200,p_version:0});
 assert.equal((await invoke('post_stock',{...p,p_event:uid(106),p_product:product,p_kind:'sale',p_supplier:null,p_qty:3,p_unit:2000,p_version:1})).stock_after,7);
 await invoke('create_customer',{...p,p_id:customer,p_name:'Synthetic customer',p_limit:5000});
 assert.equal((await invoke('post_credit',{...p,p_id:uid(107),p_customer:customer,p_kind:'credit',p_amount:2000,p_reference:'E2E-credit',p_version:0})).balance_after,2000);
 await invoke('create_staff_profile',{...p,p_id:staff,p_name:'Synthetic staff'});
 await invoke('post_attendance',{...p,p_id:uid(108),p_staff:staff,p_kind:'in',p_version:0});
 await invoke('declare_expense',{...p,p_id:uid(109),p_amount:300,p_reference:'E2E-expense',p_category:'transport'});
 await invoke('declare_commission',{...p,p_id:uid(110),p_network:'OM',p_amount:250,p_reference:'E2E-fee'});
 const summary=await invoke('management_summary',p);assert.equal(summary.outstanding_credit_xaf,'2000');assert.equal(summary.declared_commissions_xaf,'250');
 assert.equal((await invoke('commercial_summary',p)).declared_sales_xaf,'6000');
 assert.equal((await invoke('commercial_margin',{...p,p_from:date,p_to:date})).declared_gross_margin_xaf,'2400');
 assert.equal((await invoke('group_summary',{p_org:org,p_app:app,p_from:date,p_to:date})).complete_scope,true);
 for(const mode of ['setup','foreign','revoked'])await assert.rejects(readWorkspaceContext(invokeFor(mode)),/42501/);
 assert.throws(()=>call('authorized',p),/unknown_operation/);assert.throws(()=>call('read_treasury',{...p,extra:true}),/invalid_args/);
 assert.throws(()=>call('read_treasury',{...p,p_site:uid(999)}),/scope_denied/);assert.throws(()=>call('workspace_context',{},'anon'),/permission denied/);
 assert.throws(()=>call('read_treasury',p,'setup'),/scope_denied/);
 assert.throws(()=>call('read_treasury',p,'owner',uid(999)),/scope_denied/);
 const business=createBusinessBridge(scope,invoke);const products=await business.records('products',1);assert.equal(products.rows[0].product_id,product);assert.equal(products.rows[0].stock,7);assert.equal(products.rows[0].version,2);assert.equal(products.site_id,site);
 const customers=await business.records('customers',100);assert.equal(customers.rows[0].outstanding,2000);
 assert.throws(()=>call('workspace_records',{...p,p_section:'customers',p_limit:101}),/invalid_limit/);
 assert.throws(()=>call('workspace_records',{...p,p_site:uid(999),p_section:'products',p_limit:1}),/scope_denied/);
 assert.throws(()=>call('workspace_records',{...p,p_section:'auth.users',p_limit:1}),/unknown_section/);
 const declared=business.prepare('declare_expense',{p_amount:99,p_reference:'E2E-bridge',p_category:'other'},uid(111));assert.deepEqual(await business.submit(declared),await business.submit(declared));
 const shift=business.prepare('publish_shift',{p_staff:staff,p_start:date+'T08:00:00+01:00',p_end:date+'T16:00:00+01:00',p_break:30},uid(112));assert.equal((await business.submit(shift)).status,'published');
 assert.equal((await business.submit(business.prepare('cancel_shift',{p_reason:'Changement horaire'},uid(112)))).status,'cancelled');
 const pay=business.prepare('prepare_pay',{p_staff:staff,p_kind:'bonus',p_amount:1000,p_ref:'E2E-pay'},uid(113));assert.equal((await business.submit(pay)).status,'prepared');await assert.rejects(business.submit(business.prepare('approve_pay',{},uid(113))));
 assert.equal((await business.submit(business.prepare('define_loyalty',{p_threshold:1000,p_points:1,p_expiry:90,p_terms:'E2E-v1'},uid(114)))).status,'candidate_no_award');
 for(const [i,consent] of [[115,true],[116,false]])assert.equal((await business.submit(business.prepare('record_loyalty_consent',{p_customer:customer,p_rule:uid(114),p_consent:consent},uid(i)))).consent,consent);
 query("insert into famille_core.locations(id,organization_id,code,name) values('93000000-0000-0000-0000-000000000002','92000000-0000-0000-0000-000000000001','SECOND','Second test site');\ninsert into kiosko_private.treasury(org_id,app_id,site_id,cash,om,mtn,shift_open)\n select '92000000-0000-0000-0000-000000000001',id,'93000000-0000-0000-0000-000000000002',10000,10000,10000,true from famille_core.applications where code='kiosko';\ninsert into famille_core.client_app_access(user_id,app_id,status) select '91000000-0000-0000-0000-000000000002',id,'granted' from famille_core.applications where code='kiosko';\ninsert into famille_core.memberships(id,user_id,organization_id,app_id,status) select '94000000-0000-0000-0000-000000000003','91000000-0000-0000-0000-000000000002','92000000-0000-0000-0000-000000000001',id,'active' from famille_core.applications where code='kiosko';\ninsert into famille_core.role_assignments(membership_id,app_id,organization_id,role_code) select id,app_id,organization_id,'owner' from famille_core.memberships where id='94000000-0000-0000-0000-000000000003';\ninsert into auth.sessions(id,user_id) values('97000000-0000-0000-0000-000000000002','91000000-0000-0000-0000-000000000002');\n");
 const second='91000000-0000-0000-0000-000000000002',target='93000000-0000-0000-0000-000000000002',review=invokeFor('reviewer'),ctx2=await readWorkspaceContext(review),ctx1=await readWorkspaceContext(invoke);
 const t1=createTransferBridge(scope,ctx1.sites,invoke),s2={...scope,userId:second},t2=createTransferBridge(s2,ctx2.sites,review),b2=createBusinessBridge(s2,review);
 assert.equal((await b2.submit(b2.prepare('approve_pay',{},uid(113)))).status,'approved');
 const before=await bridge.treasury(),targetBefore=await createWorkspaceBridge({...scope,siteId:target},invoke).treasury(),req=t1.request(target,'OM',1000,uid(117));const requested=await t1.submit(req);assert.equal(requested.status,'requested');assert.deepEqual(await bridge.treasury(),before);
 const records=await b2.records('transfers');const transfer=records.rows.find(x=>x.transfer_id===uid(117));await assert.rejects(t1.approval(transfer));const confirm=await t2.approval(transfer);const executed=await t2.submit(confirm);assert.deepEqual(await t2.submit(confirm),executed);
 const after=await bridge.treasury(),targetAfter=await createWorkspaceBridge({...scope,siteId:target},invoke).treasury();assert.equal(after.om,before.om-1000);assert.equal(targetAfter.om,targetBefore.om+1000);assert.equal(after.cash,before.cash);assert.equal(targetAfter.cash,targetBefore.cash);
 console.log('PASS extended business HTTP / PostgreSQL: planning, dual pay approval, loyalty consent, dual float transfer and replay');
 const keys=new Map(),rows=new Map();const recoveryStore={getKey:async k=>keys.get(k),addKey:async(k,v)=>{if(keys.has(k))throw Error('duplicate');keys.set(k,v)},get:async k=>rows.get(k),add:async r=>{if(rows.has(r.scopeKey))throw Error('duplicate');rows.set(r.scopeKey,r)},remove:async(k,id)=>rows.get(k)?.eventId===id&&rows.delete(k)};
 const state=await bridge.treasury(),command={eventId:uid(118),kind:'deposit',network:'OM',amount:100,version:state.version};
 let lost=true;const dropping=async(op,args)=>{const response=await invoke(op,args);if(op==='post_manual'&&lost){lost=false;throw Error('SYNTHETIC_LOST_RESPONSE')}return response};
 const journal=await createDurableTreasury(scope,dropping,recoveryStore);await journal.stage(command);await assert.rejects(journal.send(command.eventId),/SYNTHETIC_LOST_RESPONSE/);
 assert.equal(rows.size,1);const afterLost=await bridge.treasury();assert.equal(afterLost.version,state.version+1);
 const restarted=await createDurableTreasury(scope,invoke,recoveryStore);assert.deepEqual(await restarted.restore(),command);await assert.rejects(restarted.send(uid(999)),/STORAGE_CONFLICT/);
 const recovered=await restarted.send(command.eventId);assert.equal(recovered.event_id,command.eventId);assert.deepEqual(await bridge.treasury(),afterLost);assert.equal(rows.size,0);
 const reportRows=await connectedJournalRows(scope,invoke);assert.ok(reportRows.some(x=>x[0]==='deposit'&&x[2]==='100'));assert.equal(Buffer.from(journalBytes(reportRows,'pdf')).subarray(0,4).toString(),'%PDF');assert.equal(Buffer.from(journalBytes(reportRows,'xlsx')).subarray(0,2).toString(),'PK');
 console.log('PASS durable recovery after committed lost HTTP response and scoped live journal PDF/XLSX');
 const center=createOperationsCenter(scope,invoke);
 const unset=await center.alerts();assert.equal(unset.configured,false);
 const threshold=business.prepare('configure_alerts',{p_cash:9007199254740991,p_om:0,p_mtn:0},uid(119));await business.submit(threshold);assert.equal((await center.alerts()).cash_low,true);assert.equal((await center.alerts()).om_low,false);
 const ticket=business.prepare('submit_support',{p_subject:'Synthetic ticket',p_description:'Synthetic support request',p_consent:true},uid(120));assert.deepEqual(await business.submit(ticket),await business.submit(ticket));assert.equal((await center.tickets()).length,1);await assert.rejects(business.submit(business.prepare('submit_support',{p_subject:'Denied ticket',p_description:'No consent',p_consent:false},uid(121))));
 assert.equal((await center.finance()).profit_xaf,null);assert.equal((await center.margin(date,date)).settlement_verified,false);assert.equal((await centralCatalog(scope,invoke)).payment_submission_available,false);
 console.log('PASS operations center HTTP / PostgreSQL: thresholds, consented central ticket, financial scope and canonical plan catalog');
 assert.equal(context.billing_orgs[0].org_id,org);
 query("update famille_core.subscriptions set status='expired' where organization_id='"+org+"' and app_id='"+app+"'");
 const expired=await readWorkspaceContext(invoke);assert.equal(expired.sites.length,0);assert.equal(expired.billing_orgs[0].org_id,org);assert.equal((await bridge.subscription()).workspace_allowed,false);
 console.log('PASS HTTP / PostgreSQL: scope, treasury replay, billing, budget, commerce, credit, staff, finance and authorization negatives');
}finally{await new Promise(ok=>server.close(ok))}
