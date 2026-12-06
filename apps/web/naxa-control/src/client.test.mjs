import test from 'node:test';import assert from 'node:assert/strict';import {createControlClient} from './client.mjs';
const url='https://idupfjbkwjcavyisxteo.supabase.co',key='sb_publishable_fixture';
test('refuses secret key and alternate project',()=>{assert.throws(()=>createControlClient({url,key:'sb_secret_no'}));assert.throws(()=>createControlClient({url:'https://other.supabase.co',key}))});
test('role and workspace are obtained only from server',async()=>{const client=createControlClient({url,key,fetcher:async(u,i)=>{assert.equal(u,url+'/rest/v1/rpc/naxa_control_dashboard');assert.equal(i.headers.authorization,'Bearer session');assert.deepEqual(JSON.parse(i.body),{p_app:null});return Response.json({role:'support',applications:[],tickets:[]})}});assert.equal((await client.dashboard('session')).role,'support')});
test('refuses missing token and server denial',async()=>{const c=createControlClient({url,key,fetcher:async()=>new Response(null,{status:403})});await assert.rejects(c.dashboard(''));await assert.rejects(c.dashboard('session'));await assert.rejects(c.transition('session','ticket','open','in_progress','verified reason'))});

test('agent chat sends authenticated RPC and preserves message ID',async()=>{const client=createControlClient({url,key,fetcher:async(u,i)=>{assert.equal(u,url+'/rest/v1/rpc/naxa_control_chat_agent');assert.equal(i.headers.authorization,'Bearer session');assert.deepEqual(JSON.parse(i.body),{p_action:'reply',p_thread:'thread',p_message:'message',p_body:'Bonjour'});return Response.json([{sender:'support',body:'Bonjour'}]);}});assert.equal((await client.chat('session','reply','thread','message','Bonjour'))[0].sender,'support');await assert.rejects(client.chat('','list'));});

const factor='30000000-0000-4000-8000-000000000099';
test('first MFA enrollment is limited to approved operator and uses Auth TOTP',async()=>{const calls=[];const c=createControlClient({url,key,fetcher:async(u,i)=>{calls.push(u);const p=new URL(u).pathname;if(p.endsWith('/token'))return Response.json({access_token:'aal1'});if(p.endsWith('/user'))return Response.json({factors:[]});if(p.endsWith('/naxa_control_mfa_enrollment_allowed')){assert.equal(i.headers.authorization,'Bearer aal1');return Response.json(true);}if(p.endsWith('/factors')){assert.equal(JSON.parse(i.body).factor_type,'totp');return Response.json({id:factor,totp:{secret:'ABCDEFGHIJKLMNOP2345'}});}throw Error('unexpected');}});const s=await c.login('operator@example.invalid','fixture');assert.equal(s.enrollmentSecret,'ABCDEFGHIJKLMNOP2345');assert.match(s.enrollmentQr,/^data:image\/svg\+xml;charset=utf-8,/);assert.equal(s.factors[0].id,factor);assert.equal(calls.length,4);});
test('unapproved operator cannot enroll and session is revoked',async()=>{let revoked=false;const c=createControlClient({url,key,fetcher:async(u)=>{const p=new URL(u).pathname;if(p.endsWith('/token'))return Response.json({access_token:'aal1'});if(p.endsWith('/user'))return Response.json({factors:[]});if(p.endsWith('/naxa_control_mfa_enrollment_allowed'))return Response.json(false);if(p.endsWith('/logout')){revoked=true;return new Response(null,{status:204});}throw Error('enrollment unexpectedly called');}});await assert.rejects(c.login('ordinary@example.invalid','fixture'));assert.equal(revoked,true);});
test('previously enrolled factor stays unchanged',async()=>{const c=createControlClient({url,key,fetcher:async(u)=>{const p=new URL(u).pathname;if(p.endsWith('/token'))return Response.json({access_token:'aal1'});if(p.endsWith('/user'))return Response.json({factors:[{id:factor,factor_type:'totp',status:'verified'}]});if(p.endsWith('/naxa_control_mfa_enrollment_allowed'))return Response.json(true);throw Error('unexpected request');}});const s=await c.login('operator@example.invalid','fixture');assert.equal(s.factors[0].id,factor);assert.equal(s.enrollmentSecret,undefined);});
test('verified MFA identity still requires active CONTROL eligibility',async()=>{let revoked=false;const c=createControlClient({url,key,fetcher:async(u)=>{const p=new URL(u).pathname;if(p.endsWith('/token'))return Response.json({access_token:'aal1'});if(p.endsWith('/user'))return Response.json({factors:[{id:factor,factor_type:'totp',status:'verified'}]});if(p.endsWith('/naxa_control_mfa_enrollment_allowed'))return Response.json(false);if(p.endsWith('/logout')){revoked=true;return new Response(null,{status:204})}throw Error('unexpected request')}});await assert.rejects(c.login('fixture@example.invalid','fixture'));assert.equal(revoked,true);});
test('profile mutation transmits only contact preferences, operator change is explicit and authenticated',async()=>{const c=createControlClient({url,key,fetcher:async(u,i)=>{assert.equal(i.headers.authorization,'Bearer session');const b=JSON.parse(i.body);if(u.endsWith('naxa_control_profile_update')){assert.deepEqual(b,{p_phone:null,p_whatsapp:'+237699000001',p_language:'ff',p_optional_reminders:false});return Response.json({access_free:true});}assert.ok(u.endsWith('naxa_control_operator_set_active'));assert.deepEqual(b,{p_user:'fixture',p_expected:true,p_active:false,p_reason:'fixture disable'});return Response.json(true)}});assert.equal((await c.profileUpdate('session',null,'+237699000001','ff',false)).access_free,true);assert.equal(await c.operatorSetActive('session','fixture',true,false,'fixture disable'),true);});

test('BA commissions use only authenticated scoped read RPC',async()=>{let calls=0;const c=createControlClient({url,key,fetcher:async(u,i)=>{calls++;assert.equal(u,url+'/rest/v1/rpc/naxa_control_ba_commissions');assert.equal(i.headers.authorization,'Bearer session');assert.deepEqual(JSON.parse(i.body),{p_app:'fixture-app'});return Response.json([])}});assert.deepEqual(await c.baCommissions('session','fixture-app'),[]);await assert.rejects(c.baCommissions('','fixture-app'));assert.equal(calls,1)});


test('MFA code rejection is explicit without granting access or replacing the factor',async()=>{const calls=[];const c=createControlClient({url,key,fetcher:async(u,i)=>{calls.push(u);if(u.endsWith('/challenge'))return Response.json({id:factor});if(u.endsWith('/verify')){assert.deepEqual(JSON.parse(i.body),{challenge_id:factor,code:'123456'});return Response.json({error_code:'mfa_verification_failed'},{status:422});}throw Error('unexpected');}});await assert.rejects(c.verify('session',factor,'123456'),{message:'MFA_CODE_INVALID'});assert.equal(calls.length,2);});

// Google OAuth must not replace server authorization or AAL2.
test('Google PKCE returns an eligible session still requiring native MFA',async()=>{
 const verifier='a'.repeat(64),calls=[];
 const c=createControlClient({url,key,fetcher:async(u,i)=>{
  const p=new URL(u);calls.push(p.pathname);
  if(p.pathname.endsWith('/token')){assert.equal(p.searchParams.get('grant_type'),'pkce');assert.deepEqual(JSON.parse(i.body),{auth_code:'fixture-code',code_verifier:verifier});return Response.json({access_token:'fixture-aal1'});}
  if(p.pathname.endsWith('/user'))return Response.json({app_metadata:{app_code:'naxa-control'},email_confirmed_at:'2026-01-01T00:00:00Z',identities:[{provider:'google'}],factors:[{id:factor,status:'verified',factor_type:'totp'}]});
  if(p.pathname.endsWith('/naxa_control_mfa_enrollment_allowed'))return Response.json(true);
  if(p.pathname.endsWith('/naxa_control_dashboard'))return new Response(null,{status:403});
  throw Error('unexpected request');
 }});
 const s=await c.googleSession('fixture-code',verifier);assert.equal(s.token,'fixture-aal1');assert.equal(s.factors[0].id,factor);assert.equal(s.passwordReady,undefined);assert.equal(s.enrollmentSecret,undefined);await assert.rejects(c.dashboard(s.token));assert.equal(calls.length,4);
});
test('Google account without existing verified CONTROL identity or eligibility is denied and revoked',async()=>{
 const base={app_metadata:{app_code:'naxa-control'},email_confirmed_at:'2026-01-01T00:00:00Z',identities:[{provider:'google'}],factors:[]};
 for(const [identity,eligible] of [[{...base,app_metadata:{}},true],[{...base,email_confirmed_at:null},true],[{...base,identities:[{provider:'email'}]},true],[base,false]]){
  let revoked=false,enroll=0;
  const c=createControlClient({url,key,fetcher:async(u)=>{
   const p=new URL(u).pathname;
   if(p.endsWith('/token'))return Response.json({access_token:'fixture-aal1'});
   if(p.endsWith('/user'))return Response.json(identity);
   if(p.endsWith('/naxa_control_mfa_enrollment_allowed'))return Response.json(eligible);
   if(p.endsWith('/logout')){revoked=true;return new Response(null,{status:204});}
   if(p.endsWith('/factors'))enroll++;
   throw Error('unexpected request');
  }});
  await assert.rejects(c.googleSession('fixture-code','a'.repeat(64)));assert.equal(revoked,true);assert.equal(enroll,0);
 }
});
test('Google PKCE is unavailable for managed-password release',async()=>{const c=createControlClient({url,key,managedPasswords:true,fetcher:async()=>{throw Error('unexpected network')}});await assert.rejects(c.googleSession('fixture-code','a'.repeat(64)),{message:'GOOGLE_ACCESS_DENIED'});});

test('first Google association requires password, same verified email and eligible existing account; no MFA enrollment or workspace call',async()=>{const id=factor,store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};const calls=[];const c=createControlClient({url,key,fetcher:async(u,i)=>{const p=new URL(u);calls.push(p.pathname);if(p.pathname.endsWith('/token')){assert.equal(p.searchParams.get('grant_type'),'password');return Response.json({access_token:'aal1'});}if(p.pathname.endsWith('/user'))return Response.json({id,email:'admin@example.invalid',email_confirmed_at:'2026-01-01',app_metadata:{app_code:'naxa-control'},identities:[{provider:'email'}],factors:[]});if(p.pathname.endsWith('/naxa_control_mfa_enrollment_allowed'))return Response.json(true);if(p.pathname.endsWith('/user/identities/authorize')){assert.equal(i.headers.authorization,'Bearer aal1');assert.equal(p.searchParams.get('provider'),'google');assert.equal(p.searchParams.get('code_challenge_method'),'s256');assert.equal(p.searchParams.get('skip_http_redirect'),'true');return Response.json({url:'https://accounts.google.com/o/oauth2/v2/auth?redirect_uri='+encodeURIComponent(url+'/auth/v1/callback')});}throw Error('unexpected');}});assert.match(await c.startGoogleLink('admin@example.invalid','fixture',{origin:'https://naxa-control.pages.dev',storage}),/^https:\/\/accounts\.google\.com/);assert.equal(calls.length,4);assert.equal([...store.values()].some(v=>v.includes('aal1')||v.includes('fixture')),false);});
test('Google association refuses verified MFA, noneligible account and existing Google identity',async()=>{const base={id:factor,email:'admin@example.invalid',email_confirmed_at:'2026-01-01',app_metadata:{app_code:'naxa-control'},identities:[{provider:'email'}],factors:[]};for(const [u,eligible] of [[{...base,factors:[{status:'verified'}]},true],[base,false],[{...base,identities:[{provider:'email'},{provider:'google'}]},true]]){let revoked=false;const c=createControlClient({url,key,fetcher:async(path)=>{if(path.includes('/token?'))return Response.json({access_token:'aal1'});if(path.endsWith('/user'))return Response.json(u);if(path.endsWith('naxa_control_mfa_enrollment_allowed'))return Response.json(eligible);if(new URL(path).pathname.endsWith('/logout')){revoked=true;return new Response(null,{status:204})}throw Error('unexpected') }});await assert.rejects(c.startGoogleLink('admin@example.invalid','fixture',{origin:'https://naxa-control.pages.dev',storage:{removeItem(){}}}));assert.equal(revoked,true);}});
test('Google link callback cannot switch original account even when alternate account has marker and factor',async()=>{let revoked=false;const c=createControlClient({url,key,fetcher:async(path)=>{if(path.includes('/token?'))return Response.json({access_token:'aal1'});if(path.endsWith('/user'))return Response.json({id:'40000000-0000-4000-8000-000000000099',app_metadata:{app_code:'naxa-control'},email_confirmed_at:'2026-01-01',identities:[{provider:'google'}],factors:[]});if(new URL(path).pathname.endsWith('/logout')){revoked=true;return new Response(null,{status:204});}throw Error('unexpected');}});await assert.rejects(c.googleSession('fixture','a'.repeat(64),factor),{message:'GOOGLE_ACCESS_DENIED'});assert.equal(revoked,true);});

test('device MFA candidate defers first TOTP enrollment and never grants workspace',async()=>{const c=createControlClient({url,key,deviceMfa:true,fetcher:async(u)=>{const p=new URL(u).pathname;if(p.endsWith('/token'))return Response.json({access_token:'aal1'});if(p.endsWith('/user'))return Response.json({app_metadata:{app_code:'naxa-control'},email_confirmed_at:'2026-01-01',identities:[{provider:'google'}],factors:[]});if(p.endsWith('naxa_control_mfa_enrollment_allowed'))return Response.json(true);if(p.endsWith('naxa_control_dashboard'))return new Response(null,{status:403});throw Error('unexpected');}});const s=await c.login('fixture@example.invalid','fixture');assert.equal(s.device,true);assert.deepEqual(s.factors,[]);await assert.rejects(c.dashboard(s.token));});
test('device flag does not add new factor over a verified TOTP',async()=>{const c=createControlClient({url,key,deviceMfa:true,fetcher:async(u)=>{const p=new URL(u).pathname;if(p.endsWith('/token'))return Response.json({access_token:'aal1'});if(p.endsWith('/user'))return Response.json({app_metadata:{app_code:'naxa-control'},email_confirmed_at:'2026-01-01',factors:[{id:factor,status:'verified',factor_type:'totp'}]});if(p.endsWith('naxa_control_mfa_enrollment_allowed'))return Response.json(true);throw Error('unexpected');}});const s=await c.login('fixture@example.invalid','fixture');assert.equal(s.device,undefined);assert.equal(s.factors[0].id,factor);});

test('device pilot does not enroll new biometric factors for unlinked CONTROL accounts',async()=>{const c=createControlClient({url,key,deviceMfa:true,fetcher:async(u)=>{const p=new URL(u).pathname;if(p.endsWith('/token'))return Response.json({access_token:'aal1'});if(p.endsWith('/user'))return Response.json({app_metadata:{app_code:'naxa-control'},email_confirmed_at:'2026-01-01',identities:[{provider:'email'}],factors:[]});if(p.endsWith('naxa_control_mfa_enrollment_allowed'))return Response.json(true);if(p.endsWith('/factors'))return Response.json({id:factor,totp:{secret:'ABCDEFGHIJKLMNOP2345'}});throw Error('unexpected');}});const s=await c.login('fixture@example.invalid','fixture');assert.equal(s.device,undefined);assert.equal(s.factors[0].id,factor);});
test('native WebAuthn disabled response is diagnosed rather than treated as success',async()=>{const c=createControlClient({url,key,deviceMfa:true,fetcher:async(u)=>{const p=new URL(u).pathname;if(p.endsWith('naxa_control_mfa_enrollment_allowed'))return Response.json(true);if(p.endsWith('/user'))return Response.json({app_metadata:{app_code:'naxa-control'},email_confirmed_at:'2026-01-01',identities:[{provider:'google'}],factors:[]});if(p.endsWith('/factors'))return Response.json({error_code:'mfa_webauthn_enroll_not_enabled'},{status:422});throw Error('unexpected');}});await assert.rejects(c.deviceVerify('aal1',{origin:'https://naxa-control.pages.dev',platform:{isUserVerifyingPlatformAuthenticatorAvailable:async()=>true,parseCreationOptionsFromJSON:x=>x,parseRequestOptionsFromJSON:x=>x},credentials:{create:async()=>{throw Error('unexpected browser prompt')},get:async()=>{throw Error('unexpected browser prompt')}}}),{message:'DEVICE_DISABLED'});});

test('password-only LOYABLE login requires dedicated server permission and does not start MFA',async()=>{for(const allowed of [true,false]){const calls=[];const c=createControlClient({url,key,loyablePasswordOnly:true,fetcher:async(u)=>{const p=new URL(u).pathname;calls.push(p);if(p.endsWith('/token'))return Response.json({access_token:'fixture-aal1'});if(p.endsWith('/naxa_control_loyable_password_allowed'))return Response.json(allowed);if(p.endsWith('/logout'))return new Response(null,{status:204});throw Error('unexpected request');}});if(allowed){const s=await c.login('fixture@example.invalid','fixture');assert.equal(s.loyableProvisionOnly,true);assert.equal(s.passwordReady,undefined);}else await assert.rejects(c.login('fixture@example.invalid','fixture'));assert.ok(!calls.some(p=>p.includes('/factors')||p.includes('/dashboard')));}});


test('existing STAFF can enter without MFA only on explicit server authorization',async()=>{
 for(const state of ['legacy','ready']){
  const calls=[];const c=createControlClient({url,key,managedPasswords:true,fetcher:async(u)=>{
   const p=new URL(u).pathname;calls.push(p);
   if(p.endsWith('/token'))return Response.json({access_token:'fixture-aal1'});
   if(p.endsWith('/naxa_control_password_status'))return Response.json({state,mfa_required:false});
   throw Error('unexpected request '+p);
  }});
  const s=await c.login('staff@example.invalid','fixture');
  assert.equal(s.passwordReady,true);assert.equal(s.token,'fixture-aal1');
  assert.equal(calls.length,2);assert.ok(!calls.some(p=>p.includes('/factors')));
 }
});
test('STAFF password-only does not accept blocked or missing policy',async()=>{
 for(const state of [{state:'blocked',mfa_required:false},{state:'legacy'},null]){
  let revoked=false;
  const c=createControlClient({url,key,managedPasswords:true,fetcher:async(u)=>{
   const p=new URL(u).pathname;
   if(p.endsWith('/token'))return Response.json({access_token:'fixture-aal1'});
   if(p.endsWith('/naxa_control_password_status'))return Response.json(state);
   if(p.endsWith('/logout')){revoked=true;return new Response(null,{status:204});}
   throw Error('unexpected request '+p);
  }});
  await assert.rejects(c.login('staff@example.invalid','fixture'));assert.equal(revoked,true);
 }
});


test('strict production password-only mode never starts MFA when policy refuses direct login',async()=>{
 let revoked=false;const c=createControlClient({url,key,passwordOnly:true,fetcher:async(u)=>{
  const p=new URL(u).pathname;
  if(p.endsWith('/token'))return Response.json({access_token:'fixture-aal1'});
  if(p.endsWith('/naxa_control_password_status'))return Response.json({state:'legacy',mfa_required:true});
  if(p.endsWith('/logout')){revoked=true;return new Response(null,{status:204});}
  throw Error('MFA or other unexpected request '+p);
 }});
 await assert.rejects(c.login('admin@example.invalid','fixture'),{message:'MANAGED_PASSWORD_BLOCKED'});assert.equal(revoked,true);
});
