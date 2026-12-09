import test from 'node:test';import assert from 'node:assert/strict';import {readSubscription,prepareSupport,connectorAvailability,createBillingEvidence} from '../src/central-contract.mjs';
const u=n=>'11111111-1111-4111-8111-'+String(n).padStart(12,'0');const s={appCode:'kiosko',orgId:u(1),appId:u(2),siteId:u(3),userId:u(4)};
test('central snapshot is read only and expired does not unlock workspace',async()=>{const r={org_id:s.orgId,app_id:s.appId,source:'famille_core',workspace_allowed:false,subscriptions:[{id:u(5),status:'expired',amount_xaf:'2500'}]};assert.equal((await readSubscription(s,async(n,p)=>{assert.equal(n,'billing_snapshot');assert.deepEqual(p,{p_org:s.orgId,p_app:s.appId});return r})).workspace_allowed,false);await assert.rejects(readSubscription(s,async()=>({...r,org_id:u(9)})))});
test('support is consent-bound draft not an external submission',()=>{let n=10;const d=prepareSupport(s,{subject:'Test',description:'Test local',category:'technical',consent:true},()=>u(n++));assert.equal(d.status,'draft_only');assert.equal(d.p_site,s.siteId);assert.throws(()=>prepareSupport(s,{subject:'Test',description:'Test',category:'technical',consent:false}))});
test('connectors fail closed on missing or foreign capability',()=>{const r={app_id:s.appId,org_id:s.orgId,site_id:s.siteId,actor:s.userId,kind:'loyable',enabled:true,authorization:'verified'};assert.equal(connectorAvailability(s,'loyable',r),'eligible_to_request');assert.equal(connectorAvailability(s,'loyable',{...r,site_id:u(8)}),'unavailable');assert.equal(connectorAvailability(s,'naxa_security',null),'unavailable')});

test('suspended organization can submit evidence without a site or changing access',async()=>{
 const org={orgId:s.orgId,appId:s.appId,userId:s.userId},event=u(10),intent=u(11),ref='SYNTH-CLAIM-001';
 const receipt={org_id:s.orgId,app_id:s.appId,actor:s.userId,event_id:event,intent_id:intent,provider:'OM',reference:ref,amount:2000,status:'pending_manual_review',amount_matches:false,subscription_activated:false};
 const calls=[];const bridge=createBillingEvidence(org,async(op,args)=>{calls.push([op,args]);return receipt});
 const req=bridge.prepare(intent,'OM',' synth-claim-001 ',2000,event);
 assert.equal(Object.hasOwn(req,'p_site'),false);assert.equal(req.p_reference,ref);assert.equal((await bridge.submit(req)).subscription_activated,false);await bridge.submit(req);assert.deepEqual(calls[0],calls[1]);
 for(const patch of [{actor:u(9)},{org_id:u(9)},{reference:'OTHER-CLAIM-001'},{amount:2001},{subscription_activated:true},{status:'activated'}])await assert.rejects(createBillingEvidence(org,async()=>({...receipt,...patch})).submit(req));
 await assert.rejects(bridge.submit({...req,p_org:u(9)}));assert.throws(()=>bridge.prepare(intent,'OM','123456789012',2000,event));assert.throws(()=>bridge.prepare(intent,'OM',ref,0,event));
});
test('billing history and claims do not grant workspace access',async()=>{
 const org={orgId:s.orgId,appId:s.appId,userId:s.userId},base={org_id:s.orgId,app_id:s.appId},row={id:u(11),amount_xaf:'2000',status:'pending',verified:false};
 const h={...base,source:'famille_core',submission_available:false,rows:[row]};
 assert.deepEqual(await createBillingEvidence(org,async()=>h).history(),[row]);
 await assert.rejects(createBillingEvidence(org,async()=>({...h,rows:[{...row,verified:true}]})).history());
 const c={...base,activation_available:false,rows:[{event_id:u(10),intent_id:u(11),provider:'OM',reference:'SYNTH-CLAIM-001',amount_xaf:'2000',status:'pending_manual_review',acknowledged_at:null}]};
 assert.equal((await createBillingEvidence(org,async()=>c).claims())[0].status,'pending_manual_review');
 await assert.rejects(createBillingEvidence(org,async()=>({...c,activation_available:true})).claims());
});

test('stable billing event survives restart and is bound to canonical inputs and actor',async()=>{const {webcrypto}=await import('node:crypto');const org={orgId:s.orgId,appId:s.appId,userId:s.userId},a=createBillingEvidence(org,async()=>null),b=createBillingEvidence(org,async()=>null);const event=await a.stableEvent(u(11),'OM',' synth-claim-001 ',2000,webcrypto);assert.equal(event,'037e5d20-7d87-80d8-96e4-6f4ceb135f41');assert.match(event,/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);assert.equal(await b.stableEvent(u(11),'OM','SYNTH-CLAIM-001',2000,webcrypto),event);assert.notEqual(await b.stableEvent(u(11),'OM','SYNTH-CLAIM-001',2001,webcrypto),event);assert.notEqual(await createBillingEvidence({...org,userId:u(9)},async()=>null).stableEvent(u(11),'OM','SYNTH-CLAIM-001',2000,webcrypto),event)});
