import test from 'node:test';import assert from 'node:assert/strict';import {employeeTypes,validateDelegation,delegateEmployee} from './employee-delegation.mjs';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const auth={role:'owner',actor:id(1),org:id(2),active:true,plan:'grillad_access_month',sites:[id(3)]};
const req={event:id(4),name:'Test employee',phone:'+237600000000',role:'seller',sites:[id(3)]};
test('plan role boundaries',()=>{assert.deepEqual(employeeTypes(auth.plan),['manager','seller']);assert.equal(employeeTypes('grillad_premium_year').length,5);assert.throws(()=>validateDelegation({...req,role:'owner'},auth));assert.throws(()=>validateDelegation({...req,role:'cashier'},auth))});
test('reject cross-site, client actor, disabled owner and seller',()=>{assert.throws(()=>validateDelegation({...req,sites:[id(8)]},auth));assert.throws(()=>validateDelegation({...req,actor:id(9)},auth));assert.throws(()=>validateDelegation(req,{...auth,active:false}));assert.throws(()=>validateDelegation(req,{...auth,role:'seller'}))});
test('no configured broker means no issuance',async()=>{await assert.rejects(delegateEmployee(req,auth,null),/DELEGATION_NOT_CONFIGURED/);await assert.rejects(delegateEmployee(req,auth,{ready:async()=>false,issue:async()=>assert.fail()}),/DELEGATION_NOT_CONFIGURED/)});
test('exact scoped command and receipt',async()=>{const provider={ready:async()=>true,issue:async c=>{assert.equal(c.actor,auth.actor);assert.equal(c.org,auth.org);return {event:c.event,org:c.org,role:c.role,user:id(9),status:'activation_pending',sites:c.sites}}};assert.equal((await delegateEmployee(req,auth,provider)).status,'activation_pending');await assert.rejects(delegateEmployee(req,auth,{...provider,issue:async()=>({event:id(10)})}),/DELEGATION_REVIEW_REQUIRED/)});
test('positive normalized phone and strict receipt delivery',async()=>{const command=validateDelegation(req,auth);assert.equal(command.phone,req.phone);assert.throws(()=>validateDelegation({...req,phone:'237600000000'},auth));const base={event:req.event,org:auth.org,role:req.role,user:id(9),sites:req.sites,status:'activation_pending'};const provider={ready:async()=>true,issue:async()=>({...base,delivery:{identifier:'GR-TEST',code:'001234'},access_token:'not-for-client'})};const out=await delegateEmployee(req,auth,provider);assert.deepEqual(out.delivery,{identifier:'GR-TEST',code:'001234'});assert.equal(out.access_token,undefined);for(const bad of [{...base,sites:[id(8)]},{...base,user:auth.actor},{...base,delivery:{identifier:'GR-TEST',code:'12345'}},{...base,status:'active',delivery:{identifier:'GR-TEST',code:'001234'}}])await assert.rejects(delegateEmployee(req,auth,{...provider,issue:async()=>bad}),/DELEGATION_REVIEW_REQUIRED/)});

test('every frozen plan admits exactly its own employee types, never owner or unknown role',()=>{
 const premium=['network_manager','site_manager','seller','cashier','preparer'];
 for(const plan of ['grillad_access_month','grillad_access_year','grillad_premium_month','grillad_premium_year']){
  const access=plan.includes('_access_'),allowed=access?['manager','seller']:premium;
  const authority={...auth,plan,sites:[id(3),id(7)]};
  for(const role of [...new Set([...premium,'manager','owner','admin','unknown'])]){
   if(allowed.includes(role))assert.equal(validateDelegation({...req,role},authority).role,role);
   else assert.throws(()=>validateDelegation({...req,role},authority),/ROLE_NOT_ENTITLED/);
  }
  assert.throws(()=>validateDelegation({...req,sites:[id(3),id(3)]},authority),/SITE_DENIED/);
  assert.throws(()=>validateDelegation({...req,sites:[id(3),id(99)]},authority),/SITE_DENIED/);
  if(access)assert.throws(()=>validateDelegation({...req,sites:[id(3),id(7)]},authority),/SITE_DENIED/);
  else assert.deepEqual(validateDelegation({...req,sites:[id(7),id(3)]},authority).sites,[id(3),id(7)]);
 }
});

test('denied commands never reach issuer and ambiguous issuance is not retried',async()=>{
 let calls=0;
 const provider={ready:async()=>true,issue:async()=>{calls++;throw Error('uncertain issuer outcome')}};
 for(const invalid of [{...req,role:'owner'},{...req,sites:[id(99)]},{...req,org:id(99)}])await assert.rejects(delegateEmployee(invalid,auth,provider));
 assert.equal(calls,0);
 await assert.rejects(delegateEmployee(req,auth,provider),/uncertain issuer outcome/);
 assert.equal(calls,1);
});

test('foreign organization or wrong role receipts cannot be accepted',async()=>{
 const receipt={event:req.event,org:auth.org,role:req.role,user:id(9),status:'activation_pending',sites:req.sites};
 for(const foreign of [{...receipt,org:id(99)},{...receipt,role:'manager'},{...receipt,event:id(99)}]){
  await assert.rejects(delegateEmployee(req,auth,{ready:async()=>true,issue:async()=>foreign}),/DELEGATION_REVIEW_REQUIRED/);
 }
});

test('UUID case aliases cannot bypass self-delegation or duplicate site guards',async()=>{
 const site='abcdef12-0000-4000-8000-000000000001',actor='abcdef12-0000-4000-8000-000000000002';
 const authority={...auth,actor,plan:'grillad_premium_month',sites:[site,site.toUpperCase()]};
 assert.throws(()=>validateDelegation({...req,sites:[site,site.toUpperCase()]},authority),/SITE_DENIED/);
 const input={...req,sites:[site]};
 await assert.rejects(delegateEmployee(input,authority,{ready:async()=>true,issue:async c=>({event:c.event,org:c.org,role:c.role,user:actor.toUpperCase(),status:'active',sites:c.sites})}),/DELEGATION_REVIEW_REQUIRED/);
});
