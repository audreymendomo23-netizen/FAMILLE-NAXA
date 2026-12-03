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
console.log('MANAGED_PASSWORD_GATE_REAL_AUTH_PASS');
