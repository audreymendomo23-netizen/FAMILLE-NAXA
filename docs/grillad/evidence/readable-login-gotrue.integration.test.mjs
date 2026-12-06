import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
// Dedicated CI only. Never point this suite at a hosted project.
const {GRILLAD_CI_LOCAL,GRILLAD_LOCAL_API_PORT:port,GRILLAD_LOCAL_DB_PORT:dbPort,GRILLAD_LOCAL_API:url,GRILLAD_LOCAL_ANON:key,GRILLAD_LOCAL_SERVICE:service}=process.env;
const validPort=v=>/^\d{1,5}$/.test(v??'')&&Number(v)>=1024&&Number(v)<=65535;
if(process.env.GITHUB_ACTIONS!=='true'||process.env.GITHUB_REPOSITORY!=='audreymendomo23-netizen/FAMILLE-NAXA'||process.env.GITHUB_REF!=='refs/heads/work/grillad-foundation-20261127'||GRILLAD_CI_LOCAL!=='1'||!validPort(port)||!validPort(dbPort)||!['http://127.0.0.1:'+port,'http://localhost:'+port].includes(url)||!key||!service)throw Error('LOCAL_ONLY');
const dir=mkdtempSync(join(tmpdir(),'grillad-real-iam-'));
after(()=>rmSync(dir,{recursive:true,force:true}));
const candidate=JSON.parse(readFileSync(new URL('./grillad-v22-readable-login-candidate.json',import.meta.url),'utf8'));
for(const f of candidate.files)writeFileSync(join(dir,f.name),f.content);
const {handle}=await import(process.env.GRILLAD_TEST_NATIVE==='1'?new URL('../../../supabase/functions/grillad/handler.mjs',import.meta.url).href:pathToFileURL(join(dir,'handler.mjs')).href);
const digest=s=>createHash('sha256').update(s).digest('hex');
const origin='https://grillad.example.test';
const env={url,key,service,origins:[origin],firstUseEnabled:true,readableLoginEnabled:true,...(process.env.GRILLAD_TEST_NATIVE==='1'?{extendedRoutes:[]}: {})};
function sql(query,vars={}){
 const args=['-XqAt','-v','ON_ERROR_STOP=1','-h','127.0.0.1','-p',dbPort,'-U','postgres','-d','postgres'];
 for(const [k,v] of Object.entries(vars)){assert.match(k,/^[a-z_]+$/);args.push('-v',k+'='+v)}
 return execFileSync('psql',args,{input:query+'\n',encoding:'utf8',env:{PATH:process.env.PATH,PGPASSWORD:'postgres'}}).trim();
}
async function call(path,body,token=key,method='POST'){
 const res=await fetch(url+path,{method,headers:{apikey:token===service?service:key,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(15000)});
 return {status:res.status,ok:res.ok,result:await res.json().catch(()=>null)};
}
async function authUser(email,password,app_metadata){
 const r=await call('/auth/v1/admin/users',{email,password,email_confirm:true,app_metadata},service);
 assert.equal(r.ok,true,'local admin provisioning HTTP '+r.status);
 assert.ok(r.result.id&&r.result.email_confirmed_at,'confirmed identity missing');
 return r.result.id;
}
async function grant(email,password){
 return call('/auth/v1/token?grant_type=password',{email,password});
}
const sessionId=token=>JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString()).session_id;
const closed=[];
async function trackedFetch(target,init){
 const u=new URL(target);
 assert.equal(u.origin,new URL(url).origin,'local transport only');
 const res=await fetch(target,init);
 if(u.pathname==='/auth/v1/logout'&&res.ok)closed.push(sessionId(init.headers.Authorization.slice(7)));
 return res;
}
async function gateway(body,overrides={},token=null){
 const r=await handle(new Request(url,{method:'POST',headers:{origin,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)}),{...env,...overrides},trackedFetch);
 return {status:r.status,body:await r.json()};
}
test('real GoTrue, shared registry, first-use rotation and exact 72h trial without payment',async()=>{
 const operatorPassword=randomBytes(24).toString('base64url')+'Aa9!';
 const adminEmail='operator-'+randomUUID()+'@example.invalid';
 const admin=await authUser(adminEmail,operatorPassword,{app_code:'naxa-control'});
 const adminLogin=await grant(adminEmail,operatorPassword);
 assert.equal(adminLogin.ok,true,'local admin grant');
 const adminSession=sessionId(adminLogin.result.access_token);
 sql("insert into naxa_control_private.operators(user_id,role_code,active) values(:'actor','administrator',true);",{actor:admin});
 const request=randomUUID(),native='gr-'+request.replaceAll('-','').slice(0,20),phone='+10000000001';
 const email='grillad-'+digest('grillad:internal:'+native).slice(0,48)+'@accounts.grillad.invalid';
 const old=randomBytes(24).toString('base64url')+'Aa9!';
 const next='Aa1'+randomBytes(3).toString('hex').slice(0,5);
 const user=await authUser(email,old,{grillad_internal:true,grillad_username:native,control_client_request:request,grillad_central_phone_hash:digest('grillad:central:'+request+':'+phone),must_change_password:true});
 const vars={req:request,actor:admin,sess:adminSession,uid:user,phone,native};
 const created=JSON.parse(sql("select public.grillad_central_provision(:'req',:'actor',:'uid',:'phone','Local IAM trial','Site local IAM','grillad_access_month');",vars));
 assert.equal(created.status,'billing_only');
 sql("insert into naxa_control_private.client_provision_requests(id,actor,phone,organization_name,site_name,plan_code,state,target_user,result) values(:'req',:'actor',:'phone','Local IAM trial','Site local IAM','grillad_access_month','complete',:'uid',:'result'::jsonb);",{...vars,result:JSON.stringify(created)});
 const alias=sql("set role service_role; select public.naxa_control_assign_client_login_alias('grillad',:'native','RECETTE-LOCALE',:'actor',:'sess');",vars);
 assert.equal(alias,'GR-RECETTE-LOCALE');
 const details={...vars,sub:created.subscription,org:created.org,site:created.site,alias};
 assert.equal(sql("select count(*) from grillad_private.central_trials where request_id=:'req';",details),'0');
 assert.equal(sql("select status from famille_core.subscriptions where id=:'sub';",details),'expired');
 const lookup=await call('/rest/v1/rpc/naxa_control_resolve_client_login_alias',{p_app:'grillad',p_login:alias},service);
 assert.equal(lookup.status,200,'service RPC');assert.equal(lookup.result,native);
 const denied=await call('/rest/v1/rpc/naxa_control_resolve_client_login_alias',{p_app:'grillad',p_login:alias});
 assert.ok([401,403,404].includes(denied.status),'public resolver access');
 const installation=randomUUID();
 const login=(phone,password)=>({action:'login',phone,password,installation,platform:'web'});
 const pre=await gateway(login(alias,old));
 assert.equal(pre.status,403,'provisional login must not open workspace');assert.equal(pre.body.error,'ACCOUNT_SETUP_REQUIRED');
 assert.equal('access' in pre.body,false);
 assert.equal(closed.length,1,'provisional login grant must be closed');
 assert.equal(sql("select count(*) from auth.sessions where user_id=:'uid';",details),'0','denied provisional session remains');
 const first={action:'first_use',phone:alias,password:old,new_password:next};
 const rotated=await gateway(first);
 assert.equal(rotated.status,200,'rotation HTTP '+rotated.status+' '+(rotated.body.error??''));
 assert.equal(rotated.body.result?.state,'complete');assert.equal('access' in rotated.body,false);
 assert.equal(closed.length,3,'one denied login and two proof sessions closed');
 for(const sid of closed)assert.equal(sql("select count(*) from auth.sessions where id=:'sid';",{sid}),'0','proof session still present');
 assert.equal(sql("select count(*) from grillad_private.first_use_rotation where request_id=:'req' and user_id=:'uid' and completed_at is not null;",details),'1');
 assert.equal(sql("select count(*) from grillad_private.central_trials t join famille_core.subscriptions s on s.id=t.subscription_id join grillad_private.first_use_rotation f on f.request_id=t.request_id where t.request_id=:'req' and t.user_id=:'uid' and t.starts_at=f.completed_at and t.ends_at=t.starts_at+interval '72 hours' and s.starts_at=t.starts_at and s.ends_at=t.ends_at and s.status='active';",details),'1','trial must start once on completed rotation');
 assert.equal(sql("select count(*) from famille_core.payment_intents where subscription_id=:'sub';",details),'0');
 const before=sql("select starts_at::text||'|'||ends_at::text from grillad_private.central_trials where request_id=:'req';",details);
 const replay=await gateway(first);
 assert.equal(replay.status,200,'safe uncertain-response replay');
 assert.equal(sql("select starts_at::text||'|'||ends_at::text from grillad_private.central_trials where request_id=:'req';",details),before,'replay extended trial');
 assert.equal((await grant(email,old)).ok,false,'old password still works');
 for(const name of [alias,native]){
  const signed=await gateway(login(name,next));
  assert.equal(signed.status,200,'real workspace login '+signed.status+' '+(signed.body.error??''));
  const s=signed.body.result;
  assert.equal(s.user_id,user);assert.equal(s.renewal_only,false);
  assert.ok(s.sites.some(x=>x.site===created.site&&x.org===created.org&&x.role==='owner'));
  const sid=sessionId(s.access);
  assert.equal(sql("select tag from auth.sessions where id=:'sid' and user_id=:'uid';",{sid,uid:user}),'famille:grillad');
  const bye=await call('/auth/v1/logout?scope=local',{},s.access);assert.equal(bye.ok,true);
 }
 assert.equal(sql("select count(*) from famille_core.payment_intents where subscription_id=:'sub';",details),'0');
 const recovery=await gateway({action:'recovery',phone:alias});assert.equal(recovery.status,200);
 assert.equal(sql("select count(*) from famille_private.recovery_requests where app_code='grillad' and login_hash=:'hash';",{hash:digest('grillad:internal:'+native)}),'1');
 // Repeat the same central contact in a different legitimate local identity.
 const request2=randomUUID(),native2='gr-'+request2.replaceAll('-','').slice(0,20);
 const email2='grillad-'+digest('grillad:internal:'+native2).slice(0,48)+'@accounts.grillad.invalid';
 const old2=randomBytes(24).toString('base64url')+'Aa9!',next2='Bb2'+randomBytes(3).toString('hex').slice(0,5);
 const user2=await authUser(email2,old2,{grillad_internal:true,grillad_username:native2,control_client_request:request2,grillad_central_phone_hash:digest('grillad:central:'+request2+':'+phone),must_change_password:true});
 const second={req:request2,actor:admin,sess:adminSession,uid:user2,phone,native:native2};
 const created2=JSON.parse(sql("select public.grillad_central_provision(:'req',:'actor',:'uid',:'phone','Local IAM duplicate','Site local duplicate','grillad_access_month');",second));
 assert.equal(created2.status,'billing_only');
 sql("insert into naxa_control_private.client_provision_requests(id,actor,phone,organization_name,site_name,plan_code,state,target_user,result) values(:'req',:'actor',:'phone','Local IAM duplicate','Site local duplicate','grillad_access_month','complete',:'uid',:'result'::jsonb);",{...second,result:JSON.stringify(created2)});
 const alias2=sql("set role service_role; select public.naxa_control_assign_client_login_alias('grillad',:'native','RECETTE-LOCALE',:'actor',:'sess');",second);
 assert.equal(alias2,'GR-RECETTE-LOCALE-2');
 assert.equal((await gateway({action:'first_use',phone:alias2,password:old2,new_password:next2})).status,200,'second identity rotation may succeed without a new trial');
 assert.equal(sql("select count(*) from grillad_private.central_trials where request_id=:'req' or user_id=:'uid';",second),'0','same contact cannot receive second trial');
 assert.equal(sql("select status from famille_core.subscriptions where id=:'sub';",{sub:created2.subscription}),'expired');
 const signed2=await gateway({...login(alias2,next2),installation:randomUUID()});
 assert.equal(signed2.status,200);assert.equal(signed2.body.result.user_id,user2);assert.equal(signed2.body.result.renewal_only,true);
 assert.ok(signed2.body.result.sites.every(x=>x.org===created2.org&&x.org!==created.org));
 assert.equal((await gateway({action:'snapshot',org:created.org,site:created.site,from:'2026-12-06',to:'2026-12-06'},{},signed2.body.result.access)).status,403,'homonym must not access first organization');
 assert.equal((await call('/auth/v1/logout?scope=local',{},signed2.body.result.access)).ok,true);
 assert.equal(sql("select count(*) from famille_core.payment_intents where subscription_id=:'sub';",{sub:created2.subscription}),'0');
 // Advance ONLY the disposable subscription clock: preserve the historical 72h grant row.
 // This exercises the expired entitlement boundary, not a simulated elapsed physical 72h.
 const active=await gateway(login(alias,next));assert.equal(active.status,200);assert.equal(active.body.result.renewal_only,false);
 const token=active.body.result.access;
 const day=new Date().toISOString().slice(0,10);
 const snapshot={action:'snapshot',org:created.org,site:created.site,from:day,to:day};
 assert.equal((await gateway(snapshot,{},token)).status,200,'active trial snapshot');
 sql("update famille_core.subscriptions set status='expired',ends_at=now()-interval '1 second',starts_at=now()-interval '72 hours 1 second' where id=:'sub';",details);
 assert.equal((await gateway(snapshot,{},token)).status,403,'existing session loses business access on expiry');
 const expired=await gateway(login(alias,next));assert.equal(expired.status,200);assert.equal(expired.body.result.renewal_only,true);
 assert.equal(expired.body.result.user_id,user);
 assert.ok(expired.body.result.sites.some(x=>x.org===created.org&&x.site===created.site));
 assert.equal((await gateway(snapshot,{},expired.body.result.access)).status,403);
 const renewed=await gateway({action:'renewal_status',org:created.org,site:created.site},{},expired.body.result.access);
 assert.equal(renewed.status,200,'renewal-only remains reachable');
 assert.equal((await call('/auth/v1/logout?scope=local',{},expired.body.result.access)).ok,true);
 assert.equal((await gateway(first)).status,200,'reconciliation of a completed rotation after expiration');
 assert.equal(sql("select starts_at::text||'|'||ends_at::text from grillad_private.central_trials where request_id=:'req';",details),before,'historical trial unchanged');
 assert.equal(sql("select status from famille_core.subscriptions where id=:'sub';",details),'expired','rotation replay cannot reactivate expired subscription');
 assert.equal(sql("select count(*) from famille_core.payment_intents where subscription_id=:'sub';",details),'0');
 // A denied grant must not leave a newly minted session or revoke other sessions.
 const preserved=await gateway(login(alias,next));assert.equal(preserved.status,200);
 const sidPreserved=sessionId(preserved.body.result.access);
 const countBefore=sql("select count(*) from auth.sessions where user_id=:'uid';",details);
 const closeBefore=closed.length;
 sql("update famille_private.account_app_access set status='revoked' where user_id=:'uid' and app_code='grillad';",details);
 const deniedGrant=await gateway({...login(alias,next),installation:randomUUID()});
 assert.equal(deniedGrant.status,403);assert.equal(deniedGrant.body.error,'DEVICE_OR_GRANT_DENIED');
 assert.equal(closed.length,closeBefore+1);
 assert.equal(sql("select count(*) from auth.sessions where user_id=:'uid';",details),countBefore);
 assert.equal(sql("select count(*) from auth.sessions where id=:'sid';",{sid:sidPreserved}),'1','another session was revoked');
 // Existing session refresh must be denied when the grant is no longer eligible.
 const refreshed=await gateway({action:'refresh',refresh:preserved.body.result.refresh});
 assert.equal(refreshed.status,403);assert.equal(refreshed.body.error,'NO_WORKSPACE');
 assert.equal(sql("select count(*) from auth.sessions where id=:'sid';",{sid:sidPreserved}),'0','denied refresh session remains');
 console.log('GRILLAD_DENIED_SESSION_LOCAL_REVOCATION_PASS');
 console.log('GRILLAD_REAL_ALIAS_EXPIRY_HOMONYM_NO_SECOND_TRIAL_PASS');
 console.log('GRILLAD_REAL_ALIAS_ROTATION_72H_PASS');
});

test('pending central reset preserves alias and authorizes only the issued generation in real local Auth',async()=>{
 const staffEmail='reset-operator-'+randomUUID()+'@example.invalid',staffPass=randomBytes(24).toString('base64url')+'Aa9!';
 const actor=await authUser(staffEmail,staffPass,{app_code:'naxa-control'}),staff=await grant(staffEmail,staffPass);
 assert.equal(staff.ok,true);
 const sess=sessionId(staff.result.access_token);
 sql("insert into naxa_control_private.operators(user_id,role_code,active) values(:'actor','administrator',true);",{actor});
 const req=randomUUID(),native='gr-'+req.replaceAll('-','').slice(0,20),phone='+10000000002';
 const email='grillad-'+digest('grillad:internal:'+native).slice(0,48)+'@accounts.grillad.invalid';
 const old=randomBytes(24).toString('base64url')+'Aa9!',temporary=randomBytes(24).toString('base64url')+'Bb8!',personal='Cc3'+randomBytes(3).toString('hex').slice(0,5);
 const metadata={grillad_internal:true,grillad_username:native,control_client_request:req,grillad_central_phone_hash:digest('grillad:central:'+req+':'+phone),must_change_password:true};
 const uid=await authUser(email,old,metadata),vars={req,native,phone,uid,actor,sess};
 const created=JSON.parse(sql("select public.grillad_central_provision(:'req',:'actor',:'uid',:'phone','Local reset fixture','Local reset outlet','grillad_access_month');",vars));
 sql("insert into naxa_control_private.client_provision_requests(id,actor,phone,organization_name,site_name,plan_code,state,target_user,result) values(:'req',:'actor',:'phone','Local reset fixture','Local reset outlet','grillad_access_month','complete',:'uid',:'result'::jsonb);",{...vars,result:JSON.stringify(created)});
 const alias=sql("set role service_role; select public.naxa_control_assign_client_login_alias('grillad',:'native','RESET-LOCAL',:'actor',:'sess');",vars);assert.equal(alias,'GR-RESET-LOCAL');
 // Central reset contract accepts the canonical native identity, never arbitrary client UUIDs.
 const gen=randomUUID(),reason='Verified disposable test fixture';
 const reserve={p_app:'grillad',p_login:native,p_id:gen,p_actor:actor,p_session:sess,p_reason:reason};
 const reservePath='/rest/v1/rpc/naxa_control_client_access_reset_reserve',finishPath='/rest/v1/rpc/naxa_control_client_access_reset_finish';
 const publicDenied=await call(reservePath,reserve);assert.ok([401,403,404].includes(publicDenied.status));
 const badActor=await call(reservePath,{...reserve,p_actor:uid},service);assert.equal(badActor.status,200);assert.equal(badActor.result,null);
 const reserved=await call(reservePath,reserve,service);assert.equal(reserved.status,200);assert.equal(reserved.result.user_id,uid);
 const beginPath='/rest/v1/rpc/grillad_first_use_begin_generation';
 const attempt={p_user:uid,p_request:req,p_attempt:randomUUID(),p_generation:gen};
 assert.equal((await call(beginPath,attempt,service)).result,false,'reserved generation cannot rotate');
 assert.equal((await call(finishPath,{p_id:gen,p_actor:actor,p_session:sess,p_success:true},service)).result,false,'no metadata proof');
 const changed=await call('/auth/v1/admin/users/'+uid,{password:temporary,app_metadata:{...metadata,grillad_reset_generation:gen}},service,'PUT');assert.equal(changed.ok,true);
 assert.equal((await call(finishPath,{p_id:gen,p_actor:actor,p_session:sess,p_success:true},service)).result,true);
 assert.equal((await call(beginPath,{...attempt,p_generation:randomUUID()},service)).result,false,'foreign generation refused');
 assert.equal((await call(beginPath,{...attempt,p_generation:null},service)).result,false,'legacy generation refused');
 assert.equal((await call(reservePath,{...reserve,p_id:randomUUID()},service)).result,null,'second reset refused');
 assert.equal((await grant(email,old)).ok,false,'superseded provisional password refused');
 const rotated=await gateway({action:'first_use',phone:alias,password:temporary,new_password:personal});assert.equal(rotated.status,200,'reset rotation '+rotated.status+' '+(rotated.body.error??''));
 assert.equal(rotated.body.result.state,'complete');
 assert.equal((await grant(email,temporary)).ok,false,'issued provisional password refused after rotation');
 const signed=await gateway({action:'login',phone:alias,password:personal,installation:randomUUID(),platform:'web'});assert.equal(signed.status,200);assert.equal(signed.body.result.user_id,uid);assert.equal(signed.body.result.renewal_only,false);
 assert.equal(sql("select count(*) from grillad_private.central_trials where request_id=:'req' and user_id=:'uid' and ends_at=starts_at+interval '72 hours';",vars),'1');
 assert.equal(sql("select count(*) from famille_core.payment_intents where subscription_id=:'sub';",{sub:created.subscription}),'0');
 assert.equal((await call(reservePath,{...reserve,p_id:randomUUID()},service)).result,null,'activated identity cannot reset');
 assert.equal((await call('/auth/v1/logout?scope=local',{},signed.body.result.access)).ok,true);
 assert.equal((await call('/auth/v1/logout?scope=local',{},staff.result.access_token)).ok,true);
 console.log('GRILLAD_REAL_PENDING_RESET_ALIAS_GENERATION_PASS');
});
