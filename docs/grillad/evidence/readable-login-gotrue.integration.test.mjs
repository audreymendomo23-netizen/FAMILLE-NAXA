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
const {handle}=await import(pathToFileURL(join(dir,'handler.mjs')).href);
const digest=s=>createHash('sha256').update(s).digest('hex');
const origin='https://grillad.example.test';
const env={url,key,service,origins:[origin],firstUseEnabled:true,readableLoginEnabled:true};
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
async function gateway(body,overrides={}){
 const r=await handle(new Request(url,{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)}),{...env,...overrides},trackedFetch);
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
 const first={action:'first_use',phone:alias,password:old,new_password:next};
 const rotated=await gateway(first);
 assert.equal(rotated.status,200,'rotation HTTP '+rotated.status+' '+(rotated.body.error??''));
 assert.equal(rotated.body.result?.state,'complete');assert.equal('access' in rotated.body,false);
 assert.equal(closed.length,2,'two proof sessions closed');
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
 console.log('GRILLAD_REAL_ALIAS_ROTATION_72H_PASS');
});
