import test from 'node:test';import assert from 'node:assert/strict';import {handle} from './handler.mjs';
const env={url:'https://test.supabase.co',key:'public-test-key',service:'server-only-fixture',origins:['https://grillad.test']},id='12345678-1234-1234-1234-123456789abc';
const req=(body,token='')=>new Request('https://test.supabase.co/functions/v1/grillad',{method:'POST',headers:{Origin:'https://grillad.test',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
const json=(x,status=200)=>new Response(JSON.stringify(x),{status});
test('login reuses Auth and service-only binding, then caller workspace',async()=>{const calls=[];const token='x.'+btoa(JSON.stringify({session_id:id})).replace(/=/g,'')+'.x';const r=await handle(req({action:'login',phone:'+237699000001',password:'fake-test',installation:id,platform:'web',app_code:'zipple'}),env,async(u,i)=>{calls.push([u,JSON.parse(i.body),i.headers.Authorization]);if(u.endsWith('grillad_auth_begin')||u.endsWith('grillad_auth_finish'))return json(true);if(u.includes('grant_type=password'))return json({access_token:token,refresh_token:'refresh-token',user:{id,app_metadata:{}}});return json([{org:id,site:id}])});assert.equal(r.status,200);assert.equal(calls.length,4);assert.match(calls[0][0],/grillad_auth_begin$/);assert.equal(calls[0][2],'Bearer server-only-fixture');assert.equal(calls[2][1].p_user,id);assert.equal(calls[3][2],'Bearer '+token);assert.equal((await r.json()).result.sites.length,1);assert.equal(r.headers.get('cache-control'),'no-store')});
test('centrally provisioned internal owner signs in using the same reserved alias and sees renewal only',async()=>{
 const username='gr-'+id.replaceAll('-','').slice(0,20),calls=[];
 const token='x.'+btoa(JSON.stringify({session_id:id})).replace(/=/g,'')+'.x';
 const hex=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('grillad:internal:'+username))),b=>b.toString(16).padStart(2,'0')).join('');
 const email='grillad-'+hex.slice(0,48)+'@accounts.grillad.invalid';
 const r=await handle(req({action:'login',phone:username,password:'fixture',installation:id,platform:'web'}),env,async(u,i)=>{
  calls.push(u);
  if(u.endsWith('grillad_auth_begin')||u.endsWith('grillad_auth_finish')){
   assert.equal(JSON.parse(i.body).p_hash,hex);
   return json(true);
  }
  if(u.includes('grant_type=password')){
   assert.deepEqual(JSON.parse(i.body),{email,password:'fixture'});
   return json({access_token:token,refresh_token:'refresh-fixture',user:{id,email,email_confirmed_at:'2026-01-01T00:00:00Z',app_metadata:{grillad_internal:true,grillad_username:username,control_client_request:id,grillad_central_phone_hash:'a'.repeat(64)}}});
  }
  if(u.endsWith('grillad_workspace'))return json([]);
  assert.match(u,/grillad_renewal_workspace$/);
  assert.equal(i.headers.Authorization,'Bearer '+token);
  return json([{org:id,site:id,role:'owner'}]);
 });
 assert.equal(r.status,200);
 assert.equal((await r.json()).result.renewal_only,true);
 assert.equal(calls.length,5);
});
test('mutation never accepts arbitrary RPC or anonymous requests',async()=>{let n=0;const f=async()=>{n++;return json({})};assert.equal((await handle(req({action:'mutate',org:id,site:id,event:id,operation:'sell',payload:{}}),env,f)).status,401);assert.equal((await handle(req({action:'mutate',org:id,site:id,event:id,operation:'arbitrary',payload:{}},'t'),env,f)).status,400);assert.equal(n,0)});
test('mutation forwards caller and event, maps denied scope',async()=>{const r=await handle(req({action:'mutate',org:id,site:id,event:id,operation:'sell',payload:{qty:2}},'caller'),env,async(u,i)=>{assert.match(u,/rpc\/grillad_action$/);assert.equal(i.headers.Authorization,'Bearer caller');assert.equal(JSON.parse(i.body).p_event,id);return json({code:'42501'},400)});assert.equal(r.status,403)});
test('cross origin rejected and refresh rechecks workspace',async()=>{const no=await handle(new Request('https://test.supabase.co',{method:'POST',headers:{Origin:'https://bad.test'},body:'{}'}),env,()=>{throw Error()});assert.equal(no.status,403);let n=0;const r=await handle(req({action:'refresh',refresh:'refresh-token'}),env,async()=>++n===1?json({access_token:'new',refresh_token:'rotated',user:{id}}):json([]));assert.equal(r.status,403)});

test('receipt validates id and forwards caller scope',async()=>{let n=0;const f=async(u,i)=>{n++;assert.match(u,/grillad_receipt$/);assert.equal(i.headers.Authorization,'Bearer caller');assert.deepEqual(JSON.parse(i.body),{p_org:id,p_site:id,p_sale:id});return json({id,total:1200,lines:[]})};assert.equal((await handle(req({action:'receipt',org:id,site:id,sale:'bad'},'caller'),env,f)).status,400);assert.equal((await handle(req({action:'receipt',org:id,site:id,sale:id}),env,f)).status,401);assert.equal((await handle(req({action:'receipt',org:id,site:id,sale:id},'caller'),env,f)).status,200);assert.equal(n,1)});

test('attendance photo uses caller token and requires proof UUID',async()=>{let n=0;const f=async(u,i)=>{n++;assert.match(u,/grillad_attendance_photo$/);assert.equal(i.headers.Authorization,'Bearer caller');assert.equal(JSON.parse(i.body).p_id,id);return json({code:'42501'},400)};assert.equal((await handle(req({action:'attendance_photo',org:id,site:id,id:'x'},'caller'),env,f)).status,400);assert.equal((await handle(req({action:'attendance_photo',org:id,site:id,id},'caller'),env,f)).status,403);assert.equal(n,1)});

test('recovery is non-enumerating and does not assert delivery',async()=>{for(const allowed of [true,false]){let n=0;const r=await handle(req({action:'recovery',phone:'+237699000001'}),env,async(u,i)=>{n++;assert.match(u,/grillad_auth_begin$/);assert.equal(JSON.parse(i.body).p_recovery,true);return json(allowed)});assert.equal(r.status,200);assert.deepEqual(await r.json(),{result:{received:true}});assert.equal(n,1)}});

test('profile uses caller scope and rejects anonymous or invalid revision',async()=>{let n=0;const f=async(u,i)=>{n++;assert.match(u,/grillad_profile_set$/);assert.equal(i.headers.Authorization,'Bearer caller');assert.deepEqual(JSON.parse(i.body),{p_org:id,p_site:id,p_name:'Test',p_revision:0});return json({display_name:'Test',revision:1})};const body={action:'profile_set',org:id,site:id,name:'Test',revision:0};assert.equal((await handle(req(body),env,f)).status,401);assert.equal((await handle(req({...body,revision:-1},'caller'),env,f)).status,400);assert.equal((await handle(req(body,'caller'),env,f)).status,200);assert.equal(n,1)});

test('offline batch sends stable scoped event and never uses service credentials',async()=>{const body={action:'offline_batch',org:id,site:id,event:id,day:'2026-11-28',cash:null,lines:[{event:id,operation:'prepare',payload:{item:id,qty:2}}]};let n=0;const f=async(u,i)=>{n++;assert.match(u,/grillad_offline_batch$/);assert.equal(i.headers.Authorization,'Bearer caller');assert.deepEqual(JSON.parse(i.body),{p_org:id,p_site:id,p_event:id,p_day:body.day,p_cash:null,p_lines:body.lines});return json({count:1})};assert.equal((await handle(req(body),env,f)).status,401);assert.equal((await handle(req(body,'caller'),env,f)).status,200);assert.equal(n,1)});

test('invite login accepts only after password proof, before grant binding',async()=>{const calls=[];const token='x.'+btoa(JSON.stringify({session_id:id})).replace(/=/g,'')+'.x';const r=await handle(req({action:'login',phone:'+237699000001',password:'fixture',installation:id,platform:'web',request:id,invite:'x'.repeat(40)}),env,async(u,i)=>{calls.push([u,JSON.parse(i.body),i.headers.Authorization]);if(u.endsWith('grillad_auth_begin')||u.endsWith('grillad_auth_finish'))return json(true);if(u.includes('grant_type=password'))return json({access_token:token,refresh_token:'refresh-token',user:{id,app_metadata:{}}});if(u.endsWith('grillad_employee_accept'))return json({status:'processed'});return json([{org:id,site:id}])});assert.equal(r.status,200);assert.match(calls[2][0],/grillad_employee_accept$/);assert.equal(calls[2][2],'Bearer '+token);assert.match(calls[3][0],/grillad_auth_finish$/)});

test('payment quote is owner-scoped RPC and cannot confirm payment',async()=>{let n=0;const body={action:'payment_quote',org:id,site:id,request:id,channel:'mtn_momo'};const f=async(u,i)=>{n++;assert.match(u,/grillad_payment_quote$/);assert.equal(i.headers.Authorization,'Bearer caller');return json({intent:id,provider_connected:false})};assert.equal((await handle(req(body,'caller'),env,f)).status,200);assert.equal((await handle(req({...body,action:'payment_confirm'},'caller'),env,f)).status,400);assert.equal(n,1)});

test('offline cancellation uses same batch identity and caller scope',async()=>{const body={action:'offline_cancel',org:id,site:id,event:id,day:'2026-11-28',cash:null,lines:[{event:id,operation:'prepare',payload:{item:id,qty:2}}]};const r=await handle(req(body,'caller'),env,async(u,i)=>{assert.match(u,/grillad_offline_cancel$/);assert.equal(i.headers.Authorization,'Bearer caller');assert.equal(JSON.parse(i.body).p_event,id);return json({status:'cancelled'})});assert.equal(r.status,200)});

test('NAXA SMS candidate is never payment confirmation and never forwards the raw SMS',async()=>{const sms='Paiement de GRILLAD TEST reussi par 699000011 TEST. ID transaction: PPTEST.123456, Montant:6000 FCFA.';let n=0;const r=await handle(req({action:'subscription_sms_candidate',org:id,site:id,request:id,channel:'orange_money',sms},'caller'),env,async(u,i)=>{n++;assert.match(u,/grillad_payment_quote$/);assert.equal(i.headers.Authorization,'Bearer caller');assert.ok(!i.body.includes(sms));return json({channel:'orange_money',status:'pending',amount:6000,destination:{reference:'FIXTURE',beneficiary:'GRILLAD TEST'}})});assert.equal(r.status,200);const result=(await r.json()).result;assert.equal(result.level,3);assert.equal(result.review_required,true);assert.equal(result.reference,'pptest.123456');assert.equal(n,1)});

test('video relay is disabled without central configuration and no request is made',async()=>{let n=0;const r=await handle(req({action:'security_live_session',org:id,site:id,camera:id},'caller'),env,async()=>{n++;throw Error('unexpected')});assert.equal(r.status,503);assert.equal(n,0)});
test('video broker requires scoped inventory and returns only a validated HTTPS ticket',async()=>{const cfg={...env,videoBrokerUrl:'https://broker.example.test/grillad',videoMediaOrigin:'https://media.example.test',videoBrokerSecret:'x'.repeat(32)};let calls=[];const r=await handle(req({action:'security_live_session',org:id,site:id,camera:id},'caller'),cfg,async(u,i)=>{calls.push(u);if(u.endsWith('/auth/v1/user'))return json({id});if(u.endsWith('grillad_security_list'))return json({available:true,cameras:[{id}]});assert.equal(u,cfg.videoBrokerUrl);assert.equal(i.headers['X-Grillad-Video-Secret'],cfg.videoBrokerSecret);assert.equal(JSON.parse(i.body).user,id);return json({user:id,org:id,site:id,camera:id,session:id,whepUrl:'https://media.example.test/fixture/whep',authorization:'Bearer '+'a'.repeat(43),expiresAt:new Date(Date.now()+120000).toISOString()})});assert.equal(r.status,200);assert.equal((await r.json()).result.session,id);assert.equal(calls.length,3)});

test('subscription credit refuses notification as independent proof before any service request',async()=>{let n=0;const r=await handle(req({action:'subscription_credit_capture',request:id,device:id,deviceToken:'a'.repeat(40),source:'notification',sender:'MobileMoney',sms:'fixture credit message'},'caller'),env,async()=>{n++;throw Error('unexpected')});assert.equal(r.status,403);assert.equal(n,0)});
test('voluntary debit with missing timestamp remains manual review and raw text never enters RPC',async()=>{const token='x.'+btoa(JSON.stringify({session_id:id})).replace(/=/g,'')+'.x';const sms='Paiement de GRILLAD TEST reussi par 699000011 TEST. ID transaction: PPTEST.123456, Montant:6000 FCFA.';let n=0;const r=await handle(req({action:'subscription_debit_share',request:id,sms},token),env,async(u,i)=>{n++;if(u.endsWith('/auth/v1/user'))return json({id});assert.match(u,/grillad_capture_context$/);assert.equal(i.headers.Authorization,'Bearer server-only-fixture');assert.ok(!i.body.includes(sms));return json({channel:'orange_money',destination:'699000012',beneficiary:'GRILLAD TEST',amount:6000})});assert.equal(r.status,202);assert.equal((await r.json()).result.level,3);assert.equal(n,2)});

test('combined QR validates both hashes using service role without forwarding raw tokens',async()=>{const qr='a'.repeat(40),table='b'.repeat(64);const r=await handle(req({action:'connect_pair',qr,table}),env,async(u,i)=>{assert.match(u,/grillad_connect_pair_check$/);assert.equal(i.headers.Authorization,'Bearer server-only-fixture');const p=JSON.parse(i.body);assert.match(p.p_hash,/^[a-f0-9]{64}$/);assert.match(p.p_zipple_hash,/^[a-f0-9]{64}$/);assert.notEqual(p.p_hash,p.p_zipple_hash);assert.ok(!i.body.includes(qr));return json({approved:true,separate_orders:true,separate_tenders:true})});assert.equal(r.status,200)});

test('NAXA admin payload without request refuses mismatched channel and requires current receipt time',async()=>{const token='x.'+btoa(JSON.stringify({session_id:id})).replace(/=/g,'')+'.x';const body={action:'subscription_credit_capture',deviceId:id,deviceToken:'a'.repeat(40),source:'sms_receiver',senderOriginAddress:'MobileMoney',smsText:'fixture credit message',canal:'orange_money',smsReceivedAt:new Date().toISOString()};let calls=0;const fetcher=async u=>{calls++;assert.match(u,/auth\/v1\/user$/);return json({id})};let r=await handle(req(body,token),env,fetcher);assert.equal(r.status,400);r=await handle(req({...body,canal:'mtn_momo',smsReceivedAt:'bad'},token),env,fetcher);assert.equal(r.status,400);assert.equal(calls,2)});

function mtnCaptureFixture(){
 const now=new Date();const local=new Date(now.getTime()+3600000).toISOString().slice(0,19).replace('T',' ');
 const sms='Vous avez reçu 6000 XAF de CLIENT TEST (699000011) sur votre compte Mobile Money à '+local+'. Identifiant de transaction financière: TEST-REF-123456';
 const token='x.'+btoa(JSON.stringify({session_id:id})).replace(/=/g,'')+'.x';
 return {token,sms,body:{action:'subscription_credit_capture',deviceId:id,deviceToken:'a'.repeat(40),source:'sms_receiver',senderOriginAddress:'MobileMoney',smsText:sms,canal:'mtn_momo',smsReceivedAt:now.toISOString()}};
}
test('B5 Admin complete MTN capture matches unique pending request then revalidates and submits only digests',async()=>{
 const {token,sms,body}=mtnCaptureFixture();const calls=[];
 const r=await handle(req(body,token),env,async(u,i)=>{
  calls.push(u);
  if(u.endsWith('/auth/v1/user'))return json({id});
  assert.equal(i.headers.Authorization,'Bearer server-only-fixture');
  assert.ok(!i.body.includes(sms));assert.ok(!i.body.includes(body.deviceToken));
  const p=JSON.parse(i.body);assert.match(p.p_hash,/^[a-f0-9]{64}$/);assert.equal(p.p_actor,id);assert.equal(p.p_session,id);
  if(u.endsWith('grillad_capture_match')){assert.equal(p.p_reference,'test-ref-123456');assert.equal(p.p_amount,6000);assert.equal(p.p_payer,'699000011');return json(id);}
  assert.equal(p.p_request,id);
  if(u.endsWith('grillad_capture_context'))return json({channel:'mtn_momo',destination:'699000012',beneficiary:'GRILLAD TEST',amount:6000});
  assert.match(u,/grillad_capture_submit$/);assert.match(p.p_evidence,/^[a-f0-9]{64}$/);assert.equal(p.p_reference,'test-ref-123456');assert.equal(p.p_destination,'699000012');return json({status:'processed'});
 });
 assert.equal(r.status,200);assert.equal((await r.json()).result.status,'processed');assert.equal(calls.length,4);
});
test('B5 Admin complete MTN capture without unique match remains manual and never submits',async()=>{
 const {token,body}=mtnCaptureFixture();let n=0;
 const r=await handle(req(body,token),env,async(u)=>{n++;if(u.endsWith('/auth/v1/user'))return json({id});assert.match(u,/grillad_capture_match$/);return json(null)});
 assert.equal(r.status,202);assert.equal((await r.json()).result.status,'manual_review');assert.equal(n,2);
});
test('B6 camera outside caller inventory cannot reach video broker',async()=>{
 const cfg={...env,videoBrokerUrl:'https://broker.example.test/grillad',videoMediaOrigin:'https://media.example.test',videoBrokerSecret:'x'.repeat(32)};let n=0;
 const r=await handle(req({action:'security_live_session',org:id,site:id,camera:id},'caller'),cfg,async(u,i)=>{n++;if(u.endsWith('/auth/v1/user'))return json({id});assert.match(u,/grillad_security_list$/);assert.equal(i.headers.Authorization,'Bearer caller');return json({available:true,cameras:[]})});
 assert.equal(r.status,403);assert.equal(n,2);
});
test('B6 video revocation requires broker acknowledgement and forwards exact user and scope',async()=>{
 const cfg={...env,videoBrokerUrl:'https://broker.example.test/grillad',videoMediaOrigin:'https://media.example.test',videoBrokerSecret:'x'.repeat(32)};
 for(const revoked of [false,true]){let n=0;const r=await handle(req({action:'security_live_revoke',org:id,site:id,session:id},'caller'),cfg,async(u,i)=>{n++;if(u.endsWith('/auth/v1/user'))return json({id});assert.equal(u,cfg.videoBrokerUrl);assert.deepEqual(JSON.parse(i.body),{action:'revoke',app:'grillad',user:id,org:id,site:id,session:id});return json({revoked})});assert.equal(r.status,revoked?200:503);assert.equal(n,2);}
});
test('B6 combined QR revoked pair fails closed and never issues catalog or order',async()=>{
 let n=0;const r=await handle(req({action:'connect_pair',qr:'a'.repeat(40),table:'b'.repeat(64)}),env,async(u)=>{n++;assert.match(u,/grillad_connect_pair_check$/);return json({code:'42501'},400)});assert.equal(r.status,403);assert.equal(n,1);
});

const signupProfile={name:'CI Owner',username:'owner_ci',phone:'+237699000001',organization:'CI trial',site_name:'Site CI',terms:'grillad-2026-11-28-v1',installation:id,platform:'web',password:'Fixture!123'};
test('NAXA-only provisioning rejects self-signup and federated auto-provisioning even with flags or credentials',async()=>{for(const action of ['signup_internal','naxa_exchange'])for(const extendedRoutes of [undefined,[],[action]])for(const token of ['', 'caller']){let calls=0;const r=await handle(req({action,...signupProfile},token),{...env,extendedRoutes},async()=>{calls++;throw Error('unexpected')});assert.equal(r.status,403);assert.deepEqual(await r.json(),{error:'CENTRAL_PROVISION_REQUIRED'});assert.equal(calls,0)}});
test('old email verification routes are disabled',async()=>{for(const action of ['signup_start','signup_complete','recovery_email','recovery_complete']){let n=0;const r=await handle(req({action,...signupProfile}),env,async()=>{n++;return json({})});assert.equal(r.status,401);assert.equal(n,0)}});


test('V22-compatible production policy blocks all twelve extra native routes before upstream calls',async()=>{
 const blocked=["signup_internal","naxa_exchange","central_overview","referral","support_call","support_thread","support_list","support_open","drive_begin","drive_control","backup_export","backup_preferences"];
 for(const action of blocked){let calls=0;const r=await handle(req({action},'caller'),{...env,extendedRoutes:[]},async()=>{calls++;throw Error('unexpected')});assert.equal(r.status,403,action);assert.deepEqual(await r.json(),{error:['signup_internal','naxa_exchange'].includes(action)?'CENTRAL_PROVISION_REQUIRED':'FEATURE_UNAVAILABLE'});assert.equal(calls,0);}
});
test('extension allowlist is exact and does not enable another route',async()=>{
 let calls=0;const cfg={...env,extendedRoutes:['support_list']};
 const r=await handle(req({action:'support_list',org:id,site:id},'caller'),cfg,async(u,i)=>{calls++;assert.match(u,/grillad_support_list$/);assert.equal(i.headers.Authorization,'Bearer caller');return json([])});
 assert.equal(r.status,200);assert.equal(calls,1);
 const denied=await handle(req({action:'backup_export',org:id,site:id},'caller'),cfg,async()=>{calls++;throw Error('unexpected')});assert.equal(denied.status,403);assert.equal(calls,1);
});
test('production extension policy preserves phone/central login but closes unapproved legacy internal login',async()=>{
 const cfg={...env,extendedRoutes:[]};let calls=0;
 const r=await handle(req({action:'login',phone:'owner_ci',password:'fixture',installation:id,platform:'web'}),cfg,async()=>{calls++;throw Error('unexpected')});assert.equal(r.status,400);assert.equal(calls,0);
 const token='x.'+btoa(JSON.stringify({session_id:id})).replace(/=/g,'')+'.x';
 for(const phone of ['+237699000001','gr-'+id.replaceAll('-','').slice(0,20)]){
  const central=phone.startsWith('gr-');
  const email='grillad-'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('grillad:internal:'+phone))),b=>b.toString(16).padStart(2,'0')).join('').slice(0,48)+'@accounts.grillad.invalid';
  const signed=await handle(req({action:'login',phone,password:'fixture',installation:id,platform:'web'}),cfg,async(u,i)=>{
   if(u.endsWith('grillad_auth_begin')||u.endsWith('grillad_auth_finish'))return json(true);
   if(u.includes('grant_type=password'))return json({access_token:token,refresh_token:'fixture',user:{id,...(central?{email,email_confirmed_at:'2026-01-01T00:00:00Z',app_metadata:{grillad_internal:true,grillad_username:phone,control_client_request:id,grillad_central_phone_hash:'a'.repeat(64)}}:{app_metadata:{}})}});
   if(u.endsWith('grillad_workspace'))return json([{org:id,site:id,role:'owner'}]);
   throw Error('unexpected');
  });assert.equal(signed.status,200,phone);
 }
});

test('release reconciliation: each protected route preserves caller authority and exact isolation',async()=>{
 const routes=[
  ['central_overview','central_overview',{}],
  ['referral','referral',{operation:'list'}],
  ['support_call','customer_call',{ticket:id,operation:'read'}],
  ['support_thread','support_thread',{ticket:id}],
  ['support_list','support_list',{}],
  ['support_open','support_open',{event:id,subject:'CI fixture',description:'CI fixture'}],
  ['drive_control','drive_control',{operation:'status'}],
  ['backup_export','backup_export',{}],
  ['backup_preferences','backup_preferences',{}]
 ];
 for(const [action,rpc,extra] of routes){
  const cfg={...env,extendedRoutes:[action]};
  const body={action,org:id,site:id,...extra};
  let calls=0;
  const denyNetwork=async()=>{calls++;throw Error('unexpected upstream call')};
  const anonymous=await handle(req(body),cfg,denyNetwork);
  assert.equal(anonymous.status,401,action);assert.equal(calls,0,action);
  const disabled=await handle(req(body,'caller'),{...env,extendedRoutes:[]},denyNetwork);
  assert.equal(disabled.status,403,action);assert.equal(calls,0,action);
  const denied=await handle(req(body,'caller'),cfg,async(u,i)=>{
   calls++;assert.equal(u,env.url+'/rest/v1/rpc/grillad_'+rpc);
   assert.equal(i.headers.Authorization,'Bearer caller');assert.equal(i.headers.apikey,env.key);
   const args=JSON.parse(i.body);
   if(action!=='central_overview'){assert.equal(args.p_org,id);assert.equal(args.p_site,id)}
   return json({code:'42501',message:'fixture private upstream message'},403);
  });
  assert.equal(denied.status,403,action);assert.deepEqual(await denied.json(),{error:'ACCESS_DENIED'});assert.equal(calls,1,action);
  const accepted=await handle(req(body,'caller'),cfg,async(u,i)=>{
   calls++;assert.equal(u,env.url+'/rest/v1/rpc/grillad_'+rpc);assert.equal(i.headers.Authorization,'Bearer caller');
   return json({fixture:true});
  });
  assert.equal(accepted.status,200,action);assert.deepEqual(await accepted.json(),{result:{fixture:true}});assert.equal(calls,2,action);
 }
});
test('release reconciliation: identity opt-in and Drive reject incomplete configuration or anonymous use',async()=>{
 let calls=0;const noNetwork=async()=>{calls++;throw Error('unexpected upstream call')};
 for(const action of ['signup_internal','naxa_exchange','drive_begin']){
  const blocked=await handle(req({action},'caller'),{...env,extendedRoutes:[]},noNetwork);
  assert.equal(blocked.status,403,action);
 }
 const signup=await handle(req({action:'signup_internal'}),{...env,extendedRoutes:['signup_internal']},noNetwork);
 assert.equal(signup.status,403);
 const federated=await handle(req({action:'naxa_exchange',installation:id,platform:'web'}),{...env,extendedRoutes:['naxa_exchange']},noNetwork);
 assert.equal(federated.status,403);
 const drive=await handle(req({action:'drive_begin',org:id,site:id,password:'fixture-long-password'}),{...env,extendedRoutes:['drive_begin']},noNetwork);
 assert.equal(drive.status,401);assert.equal(calls,0);
});

test('delegated account route is unavailable without a qualified central provider',async()=>{
 const noNetwork=async()=>assert.fail('disabled delegation must not call any upstream');
 const v=await handle(req({action:'employee_delegation_capability',org:id,site:id},'caller'),env,noNetwork);
 assert.equal(v.status,200);assert.deepEqual((await v.json()).result,{enabled:false});
 const r=await handle(req({action:'employee_delegation_create',org:id,site:id,employee:{}},'caller'),env,noNetwork);
 assert.equal(r.status,503);
});
test('delegation obtains fresh owner authority using caller token, never trusts the body actor',async()=>{
 const employee={event:id,name:'Test employee',phone:'+237600000000',role:'seller',sites:[id]},user='12345678-1234-1234-1234-123456789abd';
 const authority={role:'owner',active:true,actor:id,org:id,plan:'grillad_access_month',sites:[id]};
 let issued=0;
 const provider={ready:async()=>true,issue:async(command,context)=>{issued++;assert.equal(command.actor,id);assert.equal(context.token,'caller');return {event:id,org:id,role:'seller',user,sites:[id],status:'activation_pending',delivery:{identifier:'GR-TEST',code:'001234'}}}};
 const fetcher=async(u,i)=>{assert.match(u,/grillad_employee_delegation_authority$/);assert.equal(i.headers.Authorization,'Bearer caller');return json(authority)};
 const r=await handle(req({action:'employee_delegation_create',org:id,site:id,employee},'caller'),{...env,employeeDelegationProvider:provider},fetcher);
 assert.equal(r.status,200);assert.equal((await r.json()).result.delivery.code,'001234');assert.equal(issued,1);
 const denied=await handle(req({action:'employee_delegation_create',org:id,site:id,employee:{...employee,role:'owner'}},'caller'),{...env,employeeDelegationProvider:provider},fetcher);
 assert.equal(denied.status,400);assert.equal(issued,1);
 const foreign=await handle(req({action:'employee_delegation_create',org:id,site:id,employee},'caller'),{...env,employeeDelegationProvider:provider},async()=>json({...authority,role:'seller'}));
 assert.equal(foreign.status,403);assert.equal(issued,1);
});

test('organization preferences use the caller scope and exact revision, not client-supplied identity',async()=>{
 let count=0;
 const fetcher=async(u,i)=>{count++;assert.match(u,/grillad_organization_preference$/);assert.equal(i.headers.Authorization,'Bearer caller');assert.deepEqual(JSON.parse(i.body),{p_org:id,p_site:id,p_mode:'team',p_revision:1});return json({mode:'team',revision:2})};
 const body={action:'organization_preference_set',org:id,site:id,mode:'team',revision:1};
 const r=await handle(req(body,'caller'),env,fetcher);
 assert.equal(r.status,200);assert.deepEqual((await r.json()).result,{mode:'team',revision:2});assert.equal(count,1);
 const bad=await handle(req({...body,user:id},'caller'),env,async()=>assert.fail('must reject untrusted actor'));
 assert.ok(bad.status>=400);assert.equal(count,1);
});

test('delegation readiness exception fails closed without network or issuer calls',async()=>{
 const provider={ready:async()=>{throw Error('private readiness fixture')},issue:async()=>assert.fail('issuer must not be called')};
 const noNetwork=async()=>assert.fail('unready provider must not call upstream');
 for(const action of ['employee_delegation_capability','employee_delegation_create']){const r=await handle(req({action,org:id,site:id},'caller'),{...env,employeeDelegationProvider:provider},noNetwork);assert.equal(r.status,action.endsWith('capability')?200:503);assert.deepEqual(await r.json(),action.endsWith('capability')?{result:{enabled:false}}:{error:'DELEGATION_NOT_CONFIGURED'});}
});
