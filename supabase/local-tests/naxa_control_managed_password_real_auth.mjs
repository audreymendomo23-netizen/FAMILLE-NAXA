import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHmac} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const {API_URL:base,DB_URL:db,ANON_KEY:anon,SERVICE_ROLE_KEY:admin}=process.env;
assert.equal(base,'http://127.0.0.1:54321');assert.match(db,/^postgresql:\/\/postgres:.*@127\.0\.0\.1:54322\/postgres$/);
const pw=()=>randomBytes(24).toString('base64url')+'Aa1!';
async function call(path,body,key=anon,token=key,method='POST'){const r=await fetch(base+path,{method,headers:{apikey:key,authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body)});return {ok:r.ok,status:r.status,data:await r.json().catch(()=>null)}}
async function must(...a){const r=await call(...a);assert.ok(r.ok,'HTTP '+r.status+' '+a[0].replace(/\/[a-f0-9-]{36}/g,'/:id'));return r.data}
const create=(email,password,managed)=>must('/auth/v1/admin/users',{email,password,email_confirm:true,app_metadata:{app_code:'naxa-control',...(managed?{control_password_managed:true}:{})}},admin);
const ae='admin-managed-'+randomUUID()+'@example.test',se='staff-managed-'+randomUUID()+'@example.test',ap=pw(),temporary=pw(),personal=pw(),reset=pw();
const au=await create(ae,ap,false),su=await create(se,temporary,true);
const psql=s=>execFileSync('psql',[db,'-X','-v','ON_ERROR_STOP=1','-c',s],{stdio:'pipe'});
psql("insert into naxa_control_private.operators(user_id,role_code) values ('"+au.id+"','administrator'),('"+su.id+"','commercial')");
const login=(email,password)=>must('/auth/v1/token?grant_type=password',{email,password});
const claims=t=>JSON.parse(Buffer.from(t.split('.')[1],'base64url'));
const rpc=(name,body,token,key=anon)=>call('/rest/v1/rpc/naxa_control_'+name,body,key,token);
const admin1=await login(ae,ap);
const factor=await must('/auth/v1/factors',{factor_type:'totp',friendly_name:'Managed test admin',issuer:'NAXA CONTROL'},anon,admin1.access_token);
const bytes=[];let val=0,bits=0;for(const ch of factor.totp.secret){val=(val<<5)|'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(ch);bits+=5;if(bits>=8){bytes.push((val>>>(bits-8))&255);bits-=8;}}
if(Date.now()%30000>26000)await new Promise(r=>setTimeout(r,4500));
const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));const mac=createHmac('sha1',Buffer.from(bytes)).update(counter).digest();const offset=mac[mac.length-1]&15;const code=String((mac.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,'0');
const ch=await must('/auth/v1/factors/'+factor.id+'/challenge',{},anon,admin1.access_token);
const a2=await must('/auth/v1/factors/'+factor.id+'/verify',{challenge_id:ch.id,code},anon,admin1.access_token);
const status=async t=>(await rpc('password_status',{},t)).data;
const dashboard=t=>rpc('dashboard',{p_app:null},t);
const transition=async(actor,token,action,generation)=>{const r=await rpc('password_transition',{p_actor:actor,p_session:claims(token).session_id,p_target:su.id,p_action:action,p_generation:generation??null},admin,admin);assert.ok(r.ok,'transition '+action+' HTTP '+r.status);return r.data};
const original=await login(se,temporary);assert.equal((await status(original.access_token)).state,'blocked');assert.equal((await dashboard(original.access_token)).ok,false);
const denied=await rpc('password_transition',{p_actor:su.id,p_session:claims(original.access_token).session_id,p_target:su.id,p_action:'begin_issue',p_generation:null},original.access_token);assert.equal(denied.ok,false);
const g=await transition(au.id,a2.access_token,'begin_issue',null);
await transition(au.id,a2.access_token,'finish_issue',g);
assert.equal((await dashboard(original.access_token)).ok,false);
const s1=await login(se,temporary);assert.equal((await status(s1.access_token)).state,'temporary');assert.equal((await dashboard(s1.access_token)).ok,false);
const rotating=await transition(su.id,s1.access_token,'begin_rotate',g);
assert.equal((await dashboard(s1.access_token)).ok,false);
// Test driver uses official Auth Admin API, no password hashes or direct Auth writes.
await must('/auth/v1/admin/users/'+su.id,{password:personal},admin,admin,'PUT');
// Auth may revoke the old session on password update. Use new authenticated session for completion.
const s2=await login(se,personal);
assert.equal((await dashboard(s2.access_token)).ok,false);
await transition(su.id,s2.access_token,'finish_rotate',rotating);
const s3=await login(se,personal);assert.equal((await dashboard(s3.access_token)).data.role,'commercial');assert.equal((await dashboard(s1.access_token)).ok,false);assert.equal((await call('/auth/v1/token?grant_type=password',{email:se,password:temporary})).ok,false);
const rg=await transition(au.id,a2.access_token,'begin_issue',rotating);
assert.equal((await dashboard(s3.access_token)).ok,false);
await must('/auth/v1/admin/users/'+su.id,{password:reset},admin,admin,'PUT');await transition(au.id,a2.access_token,'finish_issue',rg);
const r1=await login(se,reset);assert.equal((await status(r1.access_token)).state,'temporary');assert.equal((await dashboard(r1.access_token)).ok,false);
assert.equal((await call('/auth/v1/token?grant_type=password',{email:se,password:personal})).ok,false);
const {createPasswordHandler}=await import('../functions/naxa-control-password/handler.mjs');
const handler=createPasswordHandler({url:base,anon,service:admin});
const invoke=async(token,body)=>handler(new Request('http://127.0.0.1/test',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body)}));
const newPersonal=pw();
assert.equal((await invoke(r1.access_token,{action:'rotate',generation:rg,temporary:reset,password:reset})).status,403);
assert.equal((await status(r1.access_token)).state,'temporary');
assert.equal((await invoke(r1.access_token,{action:'rotate',generation:rg,temporary:reset,password:newPersonal})).status,200);
const newSession=await login(se,newPersonal);
assert.equal((await dashboard(newSession.access_token)).data.role,'commercial');
assert.equal((await dashboard(r1.access_token)).ok,false);
assert.equal((await call('/auth/v1/token?grant_type=password',{email:se,password:reset})).ok,false);
const current=(await status(newSession.access_token)).generation;
assert.equal((await invoke(newSession.access_token,{action:'reset',target:su.id,generation:current,password:pw()})).status,403);
const newTemp=pw();
assert.equal((await invoke(a2.access_token,{action:'reset',target:su.id,generation:current,password:newTemp})).status,200);
assert.equal((await dashboard(newSession.access_token)).ok,false);
const newTempSession=await login(se,newTemp);
assert.equal((await status(newTempSession.access_token)).state,'temporary');
assert.equal((await dashboard(newTempSession.access_token)).ok,false);
// Entire create path: actual STAFF request, Auth Admin creation, bind, issuance, forced rotation.
const registry=t=>rpc('password_register',{},t);
assert.equal((await registry(newTempSession.access_token)).ok,false);
// The existing catalogue entry stays planned during credential issuance.
const appId=execFileSync('psql',[db,'-X','-qAt','-v','ON_ERROR_STOP=1','-c',"update famille_core.applications set status='planned' where code='bootik' returning id"],{encoding:'utf8'}).trim();assert.match(appId,/^[0-9a-f-]{36}$/);
const ce='control-create-'+randomUUID()+'@example.test',cp=pw(),personalCreated=pw();
const req=(await rpc('staff_request',{p_name:'Commercial de qualification',p_email:ce,p_role:'commercial',p_apps:[appId],p_region:'LT',p_territory:'Douala'},a2.access_token));
assert.ok(req.ok,'staff request '+req.status);
assert.equal((await invoke(newTempSession.access_token,{action:'create',request_id:req.data,password:cp})).status,403);
assert.equal((await invoke(a2.access_token,{action:'create',request_id:req.data,password:cp})).status,200);
const created=await login(ce,cp),cg=(await status(created.access_token)).generation;
assert.equal((await status(created.access_token)).state,'temporary');
assert.equal((await dashboard(created.access_token)).ok,false);
assert.equal((await invoke(a2.access_token,{action:'create',request_id:req.data,password:pw()})).status,403);
assert.equal((await invoke(created.access_token,{action:'rotate',generation:cg,temporary:cp,password:personalCreated})).status,200);
const activated=await login(ce,personalCreated),cd=(await dashboard(activated.access_token)).data;
assert.equal(cd.role,'commercial');assert.equal(cd.region_code,'LT');assert.deepEqual(cd.applications,[]);
assert.equal((await rpc('dashboard',{p_app:appId},activated.access_token)).ok,false);
// M4-A: actual GoTrue tokens across STAFF lifecycle, CRM and hierarchy.
const crmBody={p_request:randomUUID(),p_app:appId,p_region:'LT',p_territory:'Douala',p_kind:'prospection',p_name:'Fixture prospect',p_contact:'Fixture contact',p_function:'Owner',p_phone:'+237699000000',p_location:'Fixture district',p_note:'Qualification prospect',p_followup:null,p_lead:null,p_kyc:null,p_lat:null,p_lon:null};
const periodDate=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Douala',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const period={p_from:periodDate,p_to:periodDate};
assert.equal((await rpc('crm_add',crmBody,activated.access_token)).ok,false);
assert.equal((await rpc('crm_list',{},created.access_token)).ok,false);
assert.equal((await rpc('regional_register',{},activated.access_token)).ok,false);
const noMandate=await rpc('regional_summary',period,activated.access_token);assert.ok(noMandate.ok);assert.equal(noMandate.data.is_manager,false);
// Only an explicit activation in the disposable test database opens the previously assigned scope.
psql("update famille_core.applications set status='active' where id='"+appId+"'");
assert.deepEqual((await dashboard(activated.access_token)).data.applications.map(x=>x.id),[appId]);
assert.equal((await rpc('dashboard',{p_app:randomUUID()},activated.access_token)).ok,false);
const prospect=await rpc('crm_add',crmBody,activated.access_token);assert.ok(prospect.ok,'managed AAL1 CRM add HTTP '+prospect.status);
const replay=await rpc('crm_add',crmBody,activated.access_token);assert.ok(replay.ok);assert.equal(replay.data,prospect.data);
assert.equal((await rpc('crm_add',{...crmBody,p_note:'Different payload'},activated.access_token)).ok,false);
assert.equal((await rpc('crm_add',{...crmBody,p_request:randomUUID(),p_region:'CE'},activated.access_token)).ok,false);
const ownCrm=await rpc('crm_list',{},activated.access_token);assert.ok(ownCrm.ok);assert.equal(ownCrm.data.length,1);
assert.ok((await rpc('crm_submit',{p_report:ownCrm.data[0].report_id},activated.access_token)).ok);
assert.equal((await rpc('crm_add',{...crmBody,p_request:randomUUID()},activated.access_token)).ok,false);
assert.equal((await registry(activated.access_token)).ok,false);
assert.equal((await call('/auth/v1/token?grant_type=password',{email:ce,password:cp})).ok,false);
// A lost response before binding must not create duplicate identities.
const oe='control-orphan-'+randomUUID()+'@example.test',op=pw();
const orq=await rpc('staff_request',{p_name:'Orphelin de qualification',p_email:oe,p_role:'commercial',p_apps:[appId],p_region:'LT',p_territory:null},a2.access_token);assert.ok(orq.ok);
const orphan=await must('/auth/v1/admin/users',{email:oe,password:pw(),email_confirm:true,app_metadata:{app_code:'naxa-control',control_password_managed:true,control_request_id:orq.data}},admin);
assert.equal((await invoke(a2.access_token,{action:'create',request_id:orq.data,password:op})).status,200);
const os=await login(oe,op);assert.equal(os.user.id,orphan.id);assert.equal((await status(os.access_token)).state,'temporary');
// A second managed commercial becomes a regional supervisor only by an admin mandate.
const regionalPersonal=pw(),og=(await status(os.access_token)).generation;
assert.equal((await rpc('regional_summary',period,os.access_token)).ok,false);
assert.equal((await invoke(os.access_token,{action:'rotate',generation:og,temporary:op,password:regionalPersonal})).status,200);
const rm=await login(oe,regionalPersonal),mandate={p_manager:rm.user.id,p_regions:['LT','CE'],p_members:[activated.user.id],p_reason:'Qualification regional mandate'};
assert.equal((await rpc('regional_configure',mandate,rm.access_token)).ok,false);
assert.ok((await rpc('regional_configure',mandate,a2.access_token)).ok);
const regional=await rpc('regional_summary',period,rm.access_token);assert.ok(regional.ok);assert.equal(regional.data.is_manager,true);assert.equal(regional.data.items.length,1);assert.equal(regional.data.items[0].activity_count,1);
const privateCrm=await rpc('crm_list',{},rm.access_token);assert.ok(privateCrm.ok);assert.equal(privateCrm.data.length,0);
assert.equal((await rpc('crm_submit',{p_report:ownCrm.data[0].report_id},rm.access_token)).ok,false);
psql("update naxa_control_private.operator_app_scopes set revoked_at=now() where user_id='"+rm.user.id+"' and app_id='"+appId+"'");
const revoked=await rpc('regional_summary',period,rm.access_token);assert.ok(revoked.ok);assert.deepEqual(revoked.data.items,[]);
console.log('CONTROL_MANAGED_CRM_REGIONAL_INTERACTIONS_PASS');
// Interrupted issuance: no immediate retry; only admin can recover an aged state with exact generation.
const cuser=activated.user.id,cgen=(await status(activated.access_token)).generation;
const tr=await rpc('password_transition',{p_actor:au.id,p_session:claims(a2.access_token).session_id,p_target:cuser,p_action:'begin_issue',p_generation:cgen},admin,admin);assert.ok(tr.ok);
const recoveryPass=pw();
assert.equal((await dashboard(activated.access_token)).ok,false);
assert.equal((await invoke(a2.access_token,{action:'recover',target:cuser,generation:tr.data,password:recoveryPass})).status,403);
psql("update naxa_control_private.password_lifecycle set changed_at=clock_timestamp()-interval '11 minutes' where user_id='"+cuser+"'");
const reg=(await registry(a2.access_token)).data;assert.equal(reg.find(x=>x.user_id===cuser).recovery_allowed,true);
assert.equal((await invoke(a2.access_token,{action:'recover',target:cuser,generation:randomUUID(),password:recoveryPass})).status,403);
assert.equal((await invoke(a2.access_token,{action:'recover',target:cuser,generation:tr.data,password:recoveryPass})).status,200);
const recovered=await login(ce,recoveryPass);assert.equal((await status(recovered.access_token)).state,'temporary');assert.equal((await dashboard(recovered.access_token)).ok,false);
psql("update naxa_control_private.password_lifecycle set expires_at=clock_timestamp()-interval '1 second' where user_id='"+cuser+"'");
const expired=await status(recovered.access_token);assert.equal(expired.state,'expired');
assert.equal((await invoke(recovered.access_token,{action:'rotate',generation:expired.generation,temporary:recoveryPass,password:pw()})).status,403);
assert.equal((await dashboard(recovered.access_token)).ok,false);
console.log('MANAGED_PASSWORD_GATE_REAL_AUTH_PASS');

// LOYABLE pilot: actual Auth Admin, real PostgREST and native-shape isolated tables.
// Does not qualify the full LOYABLE gateway or browser in production.
const {createLoyableOwnerHandler}=await import('../functions/naxa-control-loyable-owner/handler.mjs');
const ly=createLoyableOwnerHandler({url:base,anon,service:admin});
const lyEvent=randomUUID(),lyBody={app:'loyable',kind:'owner',request_id:lyEvent,name:'Bailleur qualification',organization:'Organisation qualification',identity_note:'Identité de qualification vérifiée',identity_verified:true,customer_consent:true};
const lyInvoke=(token,body=lyBody)=>ly(new Request('http://127.0.0.1/test',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body)}));
const countSql=s=>execFileSync('psql',[db,'-X','-qAt','-v','ON_ERROR_STOP=1','-c',s],{encoding:'utf8'}).trim();
assert.equal((await lyInvoke(newTempSession.access_token)).status,403);
assert.equal((await lyInvoke(a2.access_token,{...lyBody,customer_consent:false})).status,403);
assert.equal(countSql("select count(*) from naxa_control_private.loyable_owner_requests"),'0');
const lr=await lyInvoke(a2.access_token);assert.equal(lr.status,200,'native LOYABLE binding failed');
const owner=await lr.json();assert.equal(owner.require_password_change,true);assert.match(owner.login_id,/^LY-[A-Z0-9]{12}$/);
const alias='ly-'+lyEvent+'@example.invalid';
const lySession=await login(alias,owner.temporary_password);
assert.equal((await dashboard(lySession.access_token)).ok,false);
const state=JSON.parse(countSql("select to_jsonb(a) from public.ly_auth_accounts a where id='"+lyEvent+"'"));
assert.equal(state.auth_user_id,lySession.user.id);assert.equal(state.login_id,owner.login_id);assert.equal(state.role_code,'owner');assert.equal(state.active,true);assert.equal(state.password_change_required,true);assert.equal(state.reset_pending,false);assert.equal(state.discovery_completed,false);assert.equal(state.tour_completed,false);assert.deepEqual(state.accepted_legal_documents,[]);
assert.equal(countSql("select count(*) from famille_core.memberships where user_id='"+lySession.user.id+"'"),'0');
assert.equal(countSql("select count(*) from famille_core.client_app_access where user_id='"+lySession.user.id+"'"),'0');
assert.equal(countSql("select count(*) from naxa_control_private.operators where user_id='"+lySession.user.id+"'"),'0');
assert.equal((await lyInvoke(a2.access_token)).status,403);
assert.equal(countSql("select count(*) from public.ly_auth_accounts"),'1');
const st=await rpc('loyable_owner_status',{p_id:lyEvent},a2.access_token);assert.ok(st.ok);assert.equal(st.data.state,'complete');assert.equal(st.data.login_id,owner.login_id);assert.ok(!('temporary_password' in st.data));assert.ok(!('auth_alias' in st.data));
assert.equal((await rpc('loyable_owner_status',{p_id:lyEvent},lySession.access_token)).ok,false);
assert.equal((await rpc('loyable_owner_finish',{p_id:lyEvent,p_actor:au.id,p_session:claims(a2.access_token).session_id,p_user:lySession.user.id},a2.access_token)).ok,false);
const uncertain=randomUUID();assert.ok((await rpc('loyable_owner_reserve',{p_id:uncertain,p_name:'Fixture owner',p_org:'Fixture org',p_note:'Fixture identity note'},a2.access_token)).ok);
assert.equal((await rpc('loyable_owner_status',{p_id:uncertain},a2.access_token)).data.state,'review_required');
assert.equal((await rpc('loyable_owner_status',{p_id:randomUUID()},a2.access_token)).data.state,'not_found');
console.log('LOYABLE_CENTRAL_OWNER_REAL_AUTH_PASS: Auth Admin, native shape, first-login gate, duplicate and isolation, reconciliation');

// Governance: real administrator, versioned assignment, provider-issued new session, mandate withdrawal.
const g0=await rpc('staff_admin_snapshot',{p_user:rm.user.id},a2.access_token);assert.ok(g0.ok);
assert.equal((await rpc('staff_admin_snapshot',{p_user:rm.user.id},rm.access_token)).ok,false);
const gChange={p_user:rm.user.id,p_expected:g0.data,p_apps:[appId],p_region:g0.data.region??'ALL',p_territory:g0.data.territory,p_manager:null,p_reason:'Fixture restore authorized scope'};
assert.ok((await rpc('staff_admin_change',gChange,a2.access_token)).ok);
assert.equal((await rpc('staff_admin_change',gChange,a2.access_token)).ok,false);
assert.equal((await dashboard(rm.access_token)).ok,false);
const rmNew=await login(oe,regionalPersonal);assert.ok((await dashboard(rmNew.access_token)).ok);
const g1=await rpc('staff_admin_snapshot',{p_user:rm.user.id},a2.access_token);assert.ok(g1.ok);
assert.ok((await rpc('staff_admin_mandate',{p_manager:rm.user.id,p_expected:g1.data,p_regions:[],p_members:[],p_revoke:true,p_reason:'Fixture withdrawal of mandate'},a2.access_token)).ok);
assert.equal((await rpc('regional_summary',period,rmNew.access_token)).ok,false);
const rmFinal=await login(oe,regionalPersonal);const gSummary=await rpc('regional_summary',period,rmFinal.access_token);assert.ok(gSummary.ok);assert.equal(gSummary.data.is_manager,false);
const gHistory=await rpc('staff_admin_history',{p_user:rm.user.id},a2.access_token);assert.ok(gHistory.ok);assert.ok(gHistory.data.some(x=>x.action==='mandate.revoke'));assert.equal((await rpc('staff_admin_history',{p_user:rm.user.id},rmFinal.access_token)).ok,false);
const gInventory=await rpc('integration_inventory',{},a2.access_token);assert.ok(gInventory.ok);assert.equal(gInventory.data.items.find(x=>x.code==='loyable').native_provision_record_present,true);
console.log('CONTROL_STAFF_GOVERNANCE_REAL_AUTH_PASS');

 // Opt-in candidate: national, active-product, dedicated managed identity only.
 const scopedHandler=createPasswordHandler({url:base,anon,service:admin,scopedStaffCandidate:true});
 const scopedInvoke=(token,body)=>scopedHandler(new Request('http://127.0.0.1/test',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body)}));
 const scopedRequest=async(role,region='ALL',territory=null)=>{
  const email=role+'-candidate-'+randomUUID()+'@example.test';
  const r=await rpc('staff_request',{p_name:'Scoped staff fixture',p_email:email,p_role:role,p_apps:[appId],p_region:region,p_territory:territory},a2.access_token);
  assert.ok(r.ok);return {email,id:r.data};
 };
 const restricted=await scopedRequest('finance','LT','Douala');
 assert.equal((await rpc('staff_scoped_provisionable',{p_request:restricted.id},a2.access_token)).data,false);
 assert.equal((await scopedInvoke(a2.access_token,{action:'create',request_id:restricted.id,password:pw()})).status,403);
 assert.equal(countSql("select count(*) from auth.users where email='"+restricted.email+"'"),'0');
 for(const role of ['finance','support']){
  const r=await scopedRequest(role),temp=pw(),personal=pw();
  const action={action:'create',request_id:r.id,password:temp};
  assert.equal((await rpc('staff_scoped_provisionable',{p_request:r.id},a2.access_token)).data,true);
  assert.equal((await invoke(a2.access_token,action)).status,403); // default remains closed
  assert.equal((await scopedInvoke(rmFinal.access_token,action)).status,403);
  assert.equal((await scopedInvoke(a2.access_token,action)).status,200);
  assert.equal((await scopedInvoke(a2.access_token,action)).status,403);
  const first=await login(r.email,temp);
  assert.equal((await status(first.access_token)).state,'temporary');
  assert.equal((await dashboard(first.access_token)).ok,false);
  const generation=(await status(first.access_token)).generation;
  assert.equal((await scopedInvoke(first.access_token,{action:'rotate',generation,temporary:temp,password:personal})).status,200);
  assert.equal((await call('/auth/v1/token?grant_type=password',{email:r.email,password:temp})).ok,false);
  const fresh=await login(r.email,personal);
  assert.equal((await status(fresh.access_token)).state,'ready');
  assert.equal((await status(fresh.access_token)).mfa_required,true);
  assert.equal((await dashboard(fresh.access_token)).ok,false);
  const f=await must('/auth/v1/factors',{factor_type:'totp',friendly_name:'Scoped fixture',issuer:'NAXA CONTROL'},anon,fresh.access_token);
  let v=0,bits=0;const bs=[];
  for(const c of f.totp.secret){v=(v<<5)|'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c);bits+=5;if(bits>=8){bs.push((v>>>(bits-8))&255);bits-=8;}}
  if(Date.now()%30000>26000)await new Promise(r=>setTimeout(r,4500));
  const ctr=Buffer.alloc(8);ctr.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
  const m=createHmac('sha1',Buffer.from(bs)).update(ctr).digest(),off=m[m.length-1]&15;
  const otp=String((m.readUInt32BE(off)&0x7fffffff)%1000000).padStart(6,'0');
  const challenge=await must('/auth/v1/factors/'+f.id+'/challenge',{},anon,fresh.access_token);
  const verified=await must('/auth/v1/factors/'+f.id+'/verify',{challenge_id:challenge.id,code:otp},anon,fresh.access_token);
  const t=verified.access_token,d=await dashboard(t);assert.ok(d.ok);assert.equal(d.data.role,role);
  assert.deepEqual(d.data.applications.map(x=>x.id),[appId]);
  assert.equal((await rpc('operator_list',{p_query:''},t)).ok,false);
  assert.equal((await rpc('billing_reconciliation',{p_app:appId},t)).ok,role==='finance');
  assert.equal((await rpc('chat_agent',{p_action:'list',p_thread:null,p_message:null,p_body:null},t)).ok,role==='support');
  assert.equal((await rpc('staff_scoped_provisionable',{p_request:r.id},a2.access_token)).data,false);
  assert.equal(countSql("select count(*) from famille_core.client_app_access where user_id='"+fresh.user.id+"'"),'0');
  console.log('MY_NAXA_MANAGED_'+role.toUpperCase()+'_CANDIDATE_PASS');
 }


 // V9 is installed only in disposable CI. Explicit grant fixture; never grant real identities here.
 const releaseReconcileFixtures=[];
 for(const role of ['finance','support']){
  const r=await scopedRequest(role),temp=pw(),personal=pw();
  assert.equal((await scopedInvoke(a2.access_token,{action:'create',request_id:r.id,password:temp})).status,200);
  const first=await login(r.email,temp),id=first.user.id;
  assert.match(id,/^[0-9a-f-]{36}$/);
  const grantSnapshot=()=>rpc('scoped_staff_grant_snapshot',{p_user:id},a2.access_token);
  const grantChange=(expected,active,token=a2.access_token)=>rpc('scoped_staff_grant_change',{p_user:id,p_expected:expected,p_active:active,p_reason:'Fixture explicit grant qualification'},token);
  const beforeGrant=await grantSnapshot();assert.ok(beforeGrant.ok);assert.equal(beforeGrant.data.eligible,false);
  assert.equal((await grantChange(beforeGrant.data,true)).ok,false);
  assert.equal((await dashboard(first.access_token)).ok,false);
  const generation=(await status(first.access_token)).generation;
  assert.equal((await scopedInvoke(first.access_token,{action:'rotate',generation,temporary:temp,password:personal})).status,200);
  const ungranted=await login(r.email,personal);assert.equal((await dashboard(ungranted.access_token)).ok,false);
  const eligible=await grantSnapshot();assert.ok(eligible.ok);assert.equal(eligible.data.eligible,true);assert.equal(eligible.data.active,false);
  assert.equal((await grantChange(eligible.data,true,ungranted.access_token)).ok,false);
  assert.equal((await grantChange(eligible.data,true)).data,true);
  assert.equal((await grantChange(eligible.data,true)).ok,false);
  assert.equal((await dashboard(ungranted.access_token)).ok,false);
  const fresh=await login(r.email,personal),t=fresh.access_token;
  assert.equal(claims(t).aal,'aal1');
  assert.equal((await status(t)).mfa_required,false);
  const d=await dashboard(t);assert.ok(d.ok);assert.equal(d.data.role,role);
  assert.deepEqual(d.data.applications.map(x=>x.id),[appId]);
  assert.equal((await rpc('operator_list',{p_query:''},t)).ok,false);
  assert.equal((await rpc('billing_reconciliation',{p_app:appId},t)).ok,role==='finance');
  assert.equal((await rpc('chat_agent',{p_action:'list',p_thread:null,p_message:null,p_body:null},t)).ok,role==='support');
  const activeGrant=await grantSnapshot();assert.equal(activeGrant.data.active,true);
  assert.equal((await grantChange(activeGrant.data,false,t)).ok,false);
  assert.equal((await grantChange(activeGrant.data,false)).data,true);
  assert.equal((await dashboard(t)).ok,false);
  const revoked=await grantSnapshot();assert.equal(revoked.data.active,false);
  assert.equal((await grantChange(revoked.data,true)).data,true);
  assert.equal((await dashboard(t)).ok,false);
  const renewed=await login(r.email,personal);assert.ok((await dashboard(renewed.access_token)).ok);
  const sid=claims(renewed.access_token).session_id;assert.match(sid,/^[0-9a-f-]{36}$/);
  psql("update auth.sessions set created_at=now()-interval '16 minutes' where id='"+sid+"'");
  assert.equal((await dashboard(renewed.access_token)).ok,false);
  const again=await login(r.email,personal);assert.ok((await dashboard(again.access_token)).ok);
  psql("update naxa_control_private.operator_territories set region_code='LT',territory='Douala' where user_id='"+id+"'");
  assert.equal((await dashboard(again.access_token)).ok,false);
  psql("update naxa_control_private.operator_territories set region_code='ALL',territory=null where user_id='"+id+"'");
  assert.ok((await dashboard(again.access_token)).ok);
  await must('/auth/v1/logout',{},anon,again.access_token);
  assert.equal((await dashboard(again.access_token)).ok,false);

  // Administrative suspension and reactivation must invalidate the old session.
  const beforeSuspend=await login(r.email,personal);assert.ok((await dashboard(beforeSuspend.access_token)).ok);
  const suspend={p_user:id,p_expected:true,p_active:false,p_reason:'Fixture suspension scoped staff'};
  assert.equal((await rpc('operator_set_active',suspend,beforeSuspend.access_token)).ok,false);
  assert.equal((await rpc('operator_set_active',suspend,a2.access_token)).data,true);
  assert.equal((await dashboard(beforeSuspend.access_token)).ok,false);
  const suspended=await login(r.email,personal);assert.equal((await dashboard(suspended.access_token)).ok,false);
  assert.equal((await rpc('operator_set_active',{...suspend,p_expected:false,p_active:true,p_reason:'Fixture reactivation scoped staff'},a2.access_token)).data,true);
  assert.equal((await dashboard(suspended.access_token)).ok,false);
  const restored=await login(r.email,personal);assert.ok((await dashboard(restored.access_token)).ok);
  // Reset invalidates previously issued tokens and requires rotation again.
  const resetPass=pw(),finalPass=pw(),readyState=await status(restored.access_token);
  assert.equal((await scopedInvoke(a2.access_token,{action:'reset',target:id,generation:readyState.generation,password:resetPass})).status,200);
  assert.equal((await dashboard(restored.access_token)).ok,false);
  assert.equal((await call('/auth/v1/token?grant_type=password',{email:r.email,password:personal})).ok,false);
  const resetSession=await login(r.email,resetPass),resetState=await status(resetSession.access_token);
  assert.equal(resetState.state,'temporary');assert.equal((await dashboard(resetSession.access_token)).ok,false);
  assert.equal((await scopedInvoke(resetSession.access_token,{action:'rotate',generation:resetState.generation,temporary:resetPass,password:finalPass})).status,200);
  assert.equal((await dashboard(resetSession.access_token)).ok,false);
  const finalSession=await login(r.email,finalPass);assert.ok((await dashboard(finalSession.access_token)).ok);
  assert.equal((await rpc('scoped_staff_grant_snapshot',{p_user:id},finalSession.access_token)).ok,false);
  assert.equal(countSql("select count(*) from naxa_control_private.action_log where target='"+id+"' and action_code in ('staff.password_grant','staff.password_revoke')"),'3');
  console.log('MY_NAXA_'+role.toUpperCase()+'_GRANT_GOVERNANCE_PASS');

  // Real Chromium + actual GoTrue/PostgREST. The test bridge rewrites only the fixed
  // public API origin to the disposable local stack. No mocked responses or hosted calls.
  if(process.env.CONTROL_REAL_BROWSER==='true'){
   const {createRequire}=await import('node:module');
   const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
   const origin='http://127.0.0.1:4181';
   const browser=await chromium.launch({headless:true});
   try{
    const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
    const page=await ctx.newPage();
    const seen=new Set(),httpTrace=[];let pageErrors=0;page.on('pageerror',()=>{pageErrors++;});
    await ctx.route('**/*',async route=>{
     const q=route.request(),u=new URL(q.url());
     if(u.origin===origin){await route.continue();return;}
     if(u.origin!=='https://idupfjbkwjcavyisxteo.supabase.co'||!/^\/(auth\/v1\/|rest\/v1\/rpc\/naxa_control_)/.test(u.pathname)){await route.abort();return;}
     const cors={'access-control-allow-origin':origin,'access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'authorization,apikey,content-type','content-type':'application/json'};
     if(q.method()==='OPTIONS'){await route.fulfill({status:204,headers:cors});return;}
     const h=q.headers(),token=h.authorization;
     const local=await fetch(base+u.pathname+u.search,{method:q.method(),headers:{apikey:anon,'content-type':'application/json',...(token?{authorization:token}:{})},...(q.postData()===null?{}:{body:q.postData()}),redirect:'error',signal:AbortSignal.timeout(20000)});
     seen.add(u.pathname);httpTrace.push({path:u.pathname,status:local.status});
     await route.fulfill({status:local.status,headers:cors,body:Buffer.from(await local.arrayBuffer())});
    });
    async function browserLogin(){
     await page.getByLabel('Identifiant').fill(r.email);
     await page.getByLabel('Mot de passe',{exact:true}).fill(finalPass);
     await page.getByRole('button',{name:'Se connecter',exact:true}).click();
    }
    const heading=page.getByRole('heading',{name:role==='finance'?'Finances':'Support client',exact:true});
    await page.goto(origin);await browserLogin();await heading.waitFor();
    assert.equal(await page.getByLabel('Code de sécurité').count(),0);
    assert.equal(await page.getByRole('button',{name:'Comptes internes',exact:true}).count(),0);
    const selected=page.waitForResponse(res=>res.url().endsWith('/naxa_control_dashboard')&&res.request().method()==='POST'&&res.request().postDataJSON()?.p_app===appId);
    await page.getByRole('combobox',{name:'Application',exact:true}).selectOption(appId);
    assert.equal((await selected).status(),200);await page.getByRole('button',{name:'Actualiser',exact:true}).waitFor();
    await page.waitForFunction(()=>!document.querySelector('main.workspace button[disabled][type=submit]')&&Array.from(document.querySelectorAll('main.workspace button')).some(b=>b.textContent==='Actualiser'&&!b.disabled));
    if(role==='finance'){
     await page.getByRole('button',{name:'Diagnostic abonnements',exact:true}).click();
     await page.getByRole('heading',{name:'Suivi des abonnements',exact:true}).waitFor();
     await page.getByText(/Aucune demande de paiement disponible\.|Les 200 dernières demandes de paiement\./).waitFor();
     assert.ok(seen.has('/rest/v1/rpc/naxa_control_billing_reconciliation'));
     assert.equal(await page.getByRole('button',{name:'Livechat',exact:true}).count(),0);
    }else{
     await page.getByRole('heading',{name:'Conversations du portail NAXA.CM',exact:true}).waitFor();
     await page.getByRole('list',{name:'Conversations'}).getByRole('listitem').first().waitFor();
     assert.ok(seen.has('/rest/v1/rpc/naxa_control_chat_agent'));
     assert.equal(await page.getByRole('button',{name:'Diagnostic abonnements',exact:true}).count(),0);
    }
    // Check the actual persisted identity and exact authorized scope without exposing its token.
    const persisted=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('naxa-control.verified-session.v1')??'null'));
    assert.ok(persisted?.token,'verified session missing before reload');
    assert.equal((await rpc('session_allowed',{},persisted.token)).data,true);
    const beforeReload=await dashboard(persisted.token);assert.ok(beforeReload.ok,'dashboard denied before reload');
    const scopeModule=await import('../../apps/web/naxa-control/src/registry.mjs');assert.equal(scopeModule.workspaceScope(beforeReload.data),persisted.scope,'stored scope mismatch before reload');
    const from=httpTrace.length;
    await page.reload();
    try{await heading.waitFor({timeout:10000});}catch(error){
     const diagnostics={role,pageErrors,http:httpTrace.slice(from),stored:await page.evaluate(()=>Boolean(sessionStorage.getItem('naxa-control.verified-session.v1'))),loginVisible:await page.getByRole('button',{name:'Se connecter',exact:true}).isVisible(),restoringVisible:await page.getByText('Vérification de votre session…',{exact:true}).isVisible(),deniedVisible:await page.getByText('Session expirée ou non autorisée. Reconnectez-vous.',{exact:true}).isVisible()};
     console.log('CONTROL_REAL_BROWSER_RESTORE_DIAGNOSTIC '+JSON.stringify(diagnostics));throw error;
    }
    const snapshot=await grantSnapshot();assert.equal(snapshot.data.active,true);
    assert.equal((await grantChange(snapshot.data,false)).data,true);
    await page.reload();await page.getByRole('button',{name:'Se connecter',exact:true}).waitFor();
    assert.equal(await heading.count(),0);
    const afterRevoke=await grantSnapshot();assert.equal(afterRevoke.data.active,false);
    assert.equal((await grantChange(afterRevoke.data,true)).data,true);
    await browserLogin();await heading.waitFor();
    assert.ok(seen.has('/auth/v1/token'));assert.ok(seen.has('/rest/v1/rpc/naxa_control_dashboard'));
    await page.getByRole('button',{name:'Déconnexion',exact:true}).click();
    await page.getByRole('button',{name:'Se connecter',exact:true}).waitFor();
    console.log('MY_NAXA_'+role.toUpperCase()+'_REAL_BROWSER_SCOPE_PASS');
   }finally{await browser.close();}
  }

  releaseReconcileFixtures.push({role,id,email:r.email,password:finalPass});
  console.log('MY_NAXA_'+role.toUpperCase()+'_PASSWORD_ONLY_LIFECYCLE_PASS');
  console.log('MY_NAXA_'+role.toUpperCase()+'_PASSWORD_ONLY_CANDIDATE_PASS');
 }

 // Reproduce only the historical hosted helper, not the unrelated native client
 // functions in V8. Verify the release overlay against this known mixed baseline.
 const {readFileSync}=await import('node:fs');
 // Snapshot the exact pre-overlay functions; subsequent LOYABLE isolation tests
 // intentionally run against the original narrow AAL2 baseline, not hosted V11.
 const originalAuth=execFileSync('psql',[db,'-X','-qAt','-v','ON_ERROR_STOP=1','-c',"select pg_get_functiondef(p.oid)||';' from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='naxa_control_private' and p.proname in ('operator_role','password_status') order by p.proname"],{encoding:'utf8'});
 assert.match(originalAuth,/FUNCTION naxa_control_private\.operator_role\(/i);
 assert.match(originalAuth,/FUNCTION naxa_control_private\.password_status\(/i);
 const helperBefore=execFileSync('psql',[db,'-X','-qAt','-v','ON_ERROR_STOP=1','-c',"select to_regprocedure('naxa_control_private.staff_password_session(uuid,uuid)') is null"],{encoding:'utf8'}).trim();
 assert.equal(helperBefore,'t');
 const historical=readFileSync(new URL('../drafts/naxa_control_staff_password_only_v8.sql',import.meta.url),'utf8');
 const helper=historical.match(/create function naxa_control_private\.staff_password_session\([\s\S]*?revoke all on function naxa_control_private\.staff_password_session\(uuid,uuid\) from public,anon,authenticated,service_role;/i);
 assert.ok(helper,'historical helper not found');psql(helper[0]);
 const overlay=readFileSync(new URL('../drafts/naxa_control_staff_release_auth_reconcile_v11.sql',import.meta.url),'utf8');
 psql(overlay);
 const legacyAdmin=await login(ae,ap);
 assert.equal(claims(legacyAdmin.access_token).aal,'aal1');
 assert.equal((await status(legacyAdmin.access_token)).mfa_required,false);
 assert.equal((await dashboard(legacyAdmin.access_token)).data.role,'administrator');
 for(const f of releaseReconcileFixtures){
  const snapshot=await rpc('scoped_staff_grant_snapshot',{p_user:f.id},a2.access_token);assert.ok(snapshot.ok);assert.equal(snapshot.data.active,true);
  assert.equal((await rpc('scoped_staff_grant_snapshot',{p_user:f.id},legacyAdmin.access_token)).ok,false);
  const change=(expected,active,token)=>rpc('scoped_staff_grant_change',{p_user:f.id,p_expected:expected,p_active:active,p_reason:'Fixture release reconciliation'},token);
  assert.equal((await change(snapshot.data,false,legacyAdmin.access_token)).ok,false);
  assert.equal((await change(snapshot.data,false,a2.access_token)).data,true);
  const denied=await login(f.email,f.password);assert.equal((await status(denied.access_token)).mfa_required,true);assert.equal((await dashboard(denied.access_token)).ok,false);
  const next=await rpc('scoped_staff_grant_snapshot',{p_user:f.id},a2.access_token);assert.equal(next.data.active,false);
  assert.equal((await change(next.data,true,a2.access_token)).data,true);
  assert.equal((await dashboard(denied.access_token)).ok,false);
  const renewed=await login(f.email,f.password);assert.equal((await dashboard(renewed.access_token)).data.role,f.role);
 }
 console.log('MY_NAXA_HOSTED_AUTH_RECONCILIATION_PASS');
 // Restore only the temporary Auth overlay in the disposable test database.
 // Keep the separate LOYABLE regression unchanged, including its denial assertions.
 psql('begin;\n'+originalAuth+"\ndrop function naxa_control_private.staff_password_session(uuid,uuid);\ncommit;");
 const restoredAuth=execFileSync('psql',[db,'-X','-qAt','-v','ON_ERROR_STOP=1','-c',"select pg_get_functiondef(p.oid)||';' from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='naxa_control_private' and p.proname in ('operator_role','password_status') order by p.proname"],{encoding:'utf8'});
 assert.equal(restoredAuth,originalAuth);
 const legacyAgain=await login(ae,ap);
 assert.equal((await dashboard(legacyAgain.access_token)).ok,false);
 assert.equal((await status(legacyAgain.access_token)).mfa_required,true);
 console.log('MY_NAXA_AUTH_TEST_BASELINE_RESTORED_PASS');

