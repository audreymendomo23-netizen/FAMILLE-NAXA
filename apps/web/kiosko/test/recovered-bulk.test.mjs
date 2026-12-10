import test from 'node:test';import assert from 'node:assert/strict';
import {summarizeSites} from '../src/recovered/multisite-summary.mjs';
import {referralCodeFromHash,referralLink} from '../src/recovered/referral-link.mjs';
import {activitySeries} from '../src/recovered/activity-series.mjs';
import {supportDraft} from '../src/recovered/central-support-request.mjs';
import {packagePrice} from '../src/recovered/billing-core.mjs';
test('missing site never appears as zero sales',()=>{const r=summarizeSites([{site:'A',result:null}],['A'],'all',1);assert.equal(r.complete,false);assert.equal(r.revenue,null);assert.throws(()=>summarizeSites([],['A'],'all',1))});
test('referral strips query and preserves opaque code',()=>{const c='a'.repeat(32);const u=new URL(referralLink('https://example.invalid/?demo=x',c));assert.equal(u.search,'');assert.equal(referralCodeFromHash(u.hash),c.toUpperCase())});
test('provisional report excluded',()=>assert.deepEqual(activitySeries([{service_day:'2026-12-09',version:1,data:{provisional:true,ca:5}}]),[]));
test('support requires consent and remains draft',()=>{assert.throws(()=>supportDraft({subject:'A',description:'B',category:'technical',consent:false}));assert.equal(supportDraft({subject:'A',description:'B',category:'technical',consent:true},()=> 'demo').ticket,null)});
test('shared annual price',()=>assert.equal(packagePrice(2500,12),25000));

import {createSupportWorkflow,supportAgentContext,transitions} from '../src/support-workflow.mjs';
import {readAdvice} from '../src/advisory-center.mjs';
const bu=n=>'11111111-1111-4111-8111-'+String(n).padStart(12,'0'),bs={appCode:'kiosko',orgId:bu(1),appId:bu(2),siteId:bu(3),userId:bu(4)},base={org_id:bs.orgId,app_id:bs.appId,site_id:bs.siteId,actor:bs.userId},stamp='2026-12-10T08:00:00Z';
test('BULK5 operator workflow enforces scope, transitions, immutable reason and no financial access',async()=>{
 const cmd={event:bu(5),ticket:bu(6),from:'open',to:'in_progress',reason:'Examiner la demande'};
 const receipt={...base,event_id:cmd.event,ticket_id:cmd.ticket,previous_status:cmd.from,status:cmd.to,reason:cmd.reason,created_at:stamp,finance_access:false};
 let calls=[];const b=createSupportWorkflow(bs,async(op,p)=>{calls.push([op,p]);return receipt});
 assert.deepEqual(await b.transition(cmd),receipt);await b.transition(cmd);assert.deepEqual(calls[0],calls[1]);
 assert.equal(calls[0][0],'support_transition');assert.deepEqual(transitions.closed,[]);
 await assert.rejects(b.transition({...cmd,to:'resolved'}));assert.equal(calls.length,2);
 for(const patch of [{actor:bu(9)},{site_id:bu(9)},{ticket_id:bu(9)},{reason:'changed'},{finance_access:true}])await assert.rejects(createSupportWorkflow(bs,async()=>({...receipt,...patch})).transition(cmd));
 const queue={...base,finance_access:false,rows:[{id:cmd.ticket,subject:'Support',description:'Synthetic',status:'open',updated_at:stamp}]};
 assert.equal((await createSupportWorkflow(bs,async()=>queue).queue()).length,1);
 await assert.rejects(createSupportWorkflow(bs,async()=>({...queue,finance_access:true})).queue());
 const closed={...base,event_id:cmd.ticket,status:'closed',updated_at:stamp};
 assert.equal((await createSupportWorkflow(bs,async()=>closed).close(cmd.ticket)).status,'closed');
 await assert.rejects(createSupportWorkflow(bs,async()=>({...closed,status:'resolved'})).close(cmd.ticket));
 await assert.rejects(supportAgentContext({actor:bs.userId,app_id:bs.appId},async()=>({actor:bs.userId,app_id:bs.appId,finance_access:true,sites:[]})));
});
test('BULK5 live advice provides reason for every signal and cannot request writes',async()=>{
 const r={...base,basis:'declared_unverified',mode:'deterministic_read_only',period_from:'2026-12-01',period_to:'2026-12-10',signals:['cost_missing','cash_low','profit_unconfirmed'],payment_authority:false,balance_authority:false,rights_authority:false,external_model:false};
 let calls=[];const advice=await readAdvice(bs,async(op,p)=>{calls.push([op,p]);return r});assert.equal(advice.rows.length,3);assert.ok(advice.rows.every(x=>x.action&&x.reason));assert.deepEqual(calls,[['advisor_snapshot',{p_org:bs.orgId,p_app:bs.appId,p_site:bs.siteId}]]);
 for(const patch of [{actor:bu(9)},{site_id:bu(9)},{payment_authority:true},{balance_authority:true},{rights_authority:true},{external_model:true},{signals:['unknown','profit_unconfirmed']},{signals:['cost_missing']},{signals:['profit_unconfirmed','profit_unconfirmed']}])await assert.rejects(readAdvice(bs,async()=>({...r,...patch})));
});

test('BULK5 ticket conversation and inert text attachment verify exact scope and replay',async()=>{
 const {prepareSupportMessage}=await import('../src/support-workflow.mjs');
 const ticket=bu(5),event=bu(6),cmd=prepareSupportMessage(ticket,event,' Diagnostic ','trace.txt','ok');
 const row={event_id:event,sender:'customer',body:'Diagnostic',attachment_name:'trace.txt',attachment_bytes:2,created_at:stamp};
 const receipt={...base,...row,ticket_id:ticket,finance_access:false};const calls=[];
 const bridge=createSupportWorkflow(bs,async(op,p)=>{calls.push([op,p]);return receipt});assert.deepEqual(await bridge.sendMessage(cmd),receipt);await bridge.sendMessage(cmd);assert.deepEqual(calls[0],calls[1]);
 for(const patch of [{ticket_id:bu(9)},{actor:bu(9)},{body:'Changed'},{attachment_bytes:3},{finance_access:true},{attachment_text:'unexpected'}])await assert.rejects(createSupportWorkflow(bs,async()=>({...receipt,...patch})).sendMessage(cmd));
 for(const name of ['../../bad.txt','bad.html','bad.exe','bad.txt.exe'])assert.throws(()=>prepareSupportMessage(ticket,event,'x',name,'x'));assert.throws(()=>prepareSupportMessage(ticket,event,'x','ok.txt','é'.repeat(2049)));
 const snapshot={...base,ticket_id:ticket,party:'customer',finance_access:false,truncated:false,rows:[row]};assert.equal((await createSupportWorkflow(bs,async()=>snapshot).messages(ticket)).rows.length,1);
 await assert.rejects(createSupportWorkflow(bs,async()=>({...snapshot,rows:[row,row]})).messages(ticket));await assert.rejects(createSupportWorkflow(bs,async()=>({...snapshot,site_id:bu(9)})).messages(ticket));
 const file={...base,ticket_id:ticket,event_id:event,name:'trace.txt',content:'<script>inert text</script>',mime:'text/plain',finance_access:false};
 assert.equal((await createSupportWorkflow(bs,async()=>file).attachment(ticket,event)).content,file.content);
 await assert.rejects(createSupportWorkflow(bs,async()=>({...file,mime:'text/html'})).attachment(ticket,event));
});

test('BULK5 optional model receives only signal codes and cannot return novel recommendations',async()=>{
 const {prioritizeSignals,createAdvisorHandler}=await import('../server/advisor-model.mjs');
 const {readModelAdvice,advisoryRules}=await import('../src/advisory-center.mjs');
 const codes=['cash_low','profit_unconfirmed'];const result=order=>new Response(JSON.stringify({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({order})}]}]}));
 let calls=0;const cfg={apiKey:'synthetic-not-real',model:'synthetic-model',fetcher:async(url,opts)=>{calls++;assert.equal(url,'https://api.openai.com/v1/responses');const b=JSON.parse(opts.body);assert.deepEqual(JSON.parse(b.input),{signals:codes});assert.equal(b.store,false);assert.equal(Object.hasOwn(b,'tools'),false);assert.ok(!opts.body.includes(bs.orgId));return result([...codes].reverse())}};
 assert.deepEqual(await prioritizeSignals(codes,cfg),[...codes].reverse());assert.equal(calls,1);
 for(const order of [['cash_low'],['cash_low','cash_low'],['cash_low','transfer_money']])await assert.rejects(prioritizeSignals(codes,{...cfg,fetcher:async()=>result(order)}));
 const handler=createAdvisorHandler({authOrigin:'https://synthetic-auth.invalid',publishableKey:'sb_publishable_local_fixture',appOrigin:'https://synthetic-app.invalid',apiKey:'',model:'',fetcher:async()=>{throw Error('NO_EXTERNAL_CALL')}});
 const req=new Request('https://synthetic-app.invalid/api/advisor',{method:'POST',headers:{Origin:'https://synthetic-app.invalid','Content-Type':'application/json'},body:JSON.stringify({org_id:bs.orgId,app_id:bs.appId,site_id:bs.siteId,consent:true})});assert.equal((await handler(req)).status,503);
 await assert.rejects(readModelAdvice(bs,false,async()=>{throw Error('NO_EXTERNAL_CALL')}));
 const r={...base,mode:'model_prioritized_read_only',from:'2026-12-01',to:'2026-12-10',rows:codes.map(code=>({code,action:advisoryRules[code][0],reason:advisoryRules[code][1]})),payment_authority:false,balance_authority:false,rights_authority:false};
 assert.equal((await readModelAdvice(bs,true,async()=>new Response(JSON.stringify(r)))).rows.length,2);
 for(const patch of [{actor:bu(9)},{payment_authority:true},{rows:[{...r.rows[0],action:'Transfer money'},r.rows[1]]}])await assert.rejects(readModelAdvice(bs,true,async()=>new Response(JSON.stringify({...r,...patch}))));
});
