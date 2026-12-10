import test from 'node:test';import assert from 'node:assert/strict';import {expandedCenter} from '../src/expanded-center.mjs';
const u=n=>'11111111-1111-4111-8111-'+String(n).padStart(12,'0'),s={appCode:'kiosko',orgId:u(1),appId:u(2),siteId:u(3),userId:u(4)},base={org_id:s.orgId,app_id:s.appId,site_id:s.siteId,actor:s.userId};
test('notice scope and connector fail closed',async()=>{const n={...base,delivery:'in_app_on_refresh',enabled:true,rows:[]};assert.equal((await expandedCenter(s,async()=>n).notices()).enabled,true);await assert.rejects(expandedCenter(s,async()=>({...n,actor:u(9)})).notices());await assert.rejects(expandedCenter(s,async()=>({...base,rows:[{kind:'loyable',authorization:'verified_configuration',transport_available:true},{kind:'naxa_security',authorization:'unavailable',transport_available:false}]})).connectors())});
test('ledger is not revenue or certified accounting',async()=>{const d='2026-12-09',r={...base,period_from:d,period_to:d,basis:'principal_declared_only',certified:false,revenue_xaf:'0',debits_xaf:'100',credits_xaf:'100',rows:[]};await expandedCenter(s,async()=>r).ledger(d,d);await assert.rejects(expandedCenter(s,async()=>({...r,revenue_xaf:'100'})).ledger(d,d));await assert.rejects(expandedCenter(s,async()=>({...r,credits_xaf:'99'})).ledger(d,d))});

test('canonical billing acknowledgement cannot imply activation or central mutation',async()=>{
 const claim=u(5),intent=u(6),receipt={...base,event_id:claim,claim_id:claim,intent_id:intent,status:'canonical_match_acknowledged',subscription_activated:false,central_payment_mutated:false};
 const center=expandedCenter(s,async(op,args)=>{assert.equal(op,'acknowledge_billing_match');assert.deepEqual(args,{p_org:s.orgId,p_app:s.appId,p_id:claim,p_claim:claim});return receipt});
 assert.deepEqual(await center.acknowledgeBillingClaim(claim),receipt);
 for(const patch of [{actor:u(9)},{org_id:u(9)},{claim_id:u(9)},{subscription_activated:true},{central_payment_mutated:true},{status:'activated'}])await assert.rejects(expandedCenter(s,async()=>({...receipt,...patch})).acknowledgeBillingClaim(claim));
 const row={event_id:claim,intent_id:intent,provider:'OM',reference:'SYNTH-CLAIM-005',amount_xaf:'2000',status:'canonical_match',acknowledged_at:null};
 const snapshot={...base,activation_available:false,rows:[row]};
 assert.deepEqual(await expandedCenter(s,async()=>snapshot).billingClaims(),[row]);
 for(const patch of [{status:'activated'},{amount_xaf:2000},{acknowledged_at:'invalid'},{provider:'other'}])await assert.rejects(expandedCenter(s,async()=>({...snapshot,rows:[{...row,...patch}]})).billingClaims());
 await assert.rejects(expandedCenter(s,async()=>({...snapshot,activation_available:true})).billingClaims());
});

test('BULK5 compatible camera proof only, no financial/audio/remote/alert authority',async()=>{
 const r={...base,configuration_verified:true,rows:[{device_id:u(5),compatible:true,health:'unknown',observed_at:'2026-12-10T08:00:00Z'}],transport_available:false,audio_enabled:false,finance_access:false,alerts_generated:false};
 assert.equal((await expandedCenter(s,async(op,p)=>{assert.equal(op,'security_camera_snapshot');assert.deepEqual(p,{p_org:s.orgId,p_app:s.appId,p_site:s.siteId});return r}).securityCameras()).rows[0].health,'unknown');
 for(const patch of [{actor:u(9)},{site_id:u(9)},{configuration_verified:false},{transport_available:true},{audio_enabled:true},{finance_access:true},{alerts_generated:true},{rows:[{...r.rows[0],compatible:false}]},{rows:[{...r.rows[0],health:'alarm'}]},{rows:[r.rows[0],r.rows[0]]}])await assert.rejects(expandedCenter(s,async()=>({...r,...patch})).securityCameras());
 assert.deepEqual((await expandedCenter(s,async()=>({...r,configuration_verified:false,rows:[]})).securityCameras()).rows,[]);
});
