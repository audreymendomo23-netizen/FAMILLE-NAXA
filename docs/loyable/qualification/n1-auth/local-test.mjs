// Real GoTrue + REST + PostgreSQL, disposable local stack only.
import assert from "node:assert/strict";import {createLoyableAuth} from "./adapter.mjs";
const url=process.env.API_URL,key=process.env.SERVICE_ROLE_KEY,anon=process.env.ANON_KEY;
assert.ok(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url));assert.ok(key&&anon);
async function call(path,body,k=key,method="POST"){const r=await fetch(url+path,{method,headers:{apikey:k,Authorization:"Bearer "+k,"Content-Type":"application/json",Prefer:"return=representation"},...(body===undefined?{}:{body:JSON.stringify(body)})});assert.ok(r.ok,path+" "+r.status);return r.json()}
const org=crypto.randomUUID(),member=crypto.randomUUID(),site=crypto.randomUUID(),device=crypto.randomUUID(),otherDevice=crypto.randomUUID();
const alias="ly-"+crypto.randomUUID()+"@example.invalid",password="Local-Only!123456";
const user=await call("/auth/v1/admin/users",{email:alias,password,email_confirm:true});
await call("/rest/v1/ly_auth_orgs",{id:org,name:"Fixture"});
await call("/rest/v1/ly_auth_accounts",{id:member,auth_user_id:user.id,login_id:"LY-TEST01",auth_alias:alias,org_id:org,display_name:"Fixture",role_code:"owner"});
await call("/rest/v1/ly_auth_sites",{id:site,org_id:org,name:"Fixture site"});
const h=createLoyableAuth({url,anonKey:anon,serviceKey:key,diagnostic:stage=>console.log("LOYABLE_AUTH_STAGE",stage)});
const req=(action,body={},token="",installation=device)=>h(new Request("http://localhost/loyable-auth",{method:"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:JSON.stringify({app_code:"loyable",action,device:{installation_id:installation,platform:"android"},...body})}));
assert.equal((await req("login",{identifier:"NS-TEST01",password})).status,401);
assert.equal((await req("login",{app_code:"naxa-services",identifier:"LY-TEST01",password})).status,403);
assert.equal((await req("login",{identifier:"LY-TEST01",password:"wrong"})).status,401);
let r=await req("login",{identifier:"LY-TEST01",password,remember_device:true});assert.equal(r.status,200);let s=await r.json();assert.equal(s.account.member_id,member);assert.deepEqual(s.account.active_site_ids,[site]);assert.equal(s.require_password_change,true);assert.ok(!JSON.stringify(s).includes(alias));console.log("AUTH_LOGIN_OK; opaque refresh length",s.refresh_token.length);
assert.equal((await req("refresh",{refresh_token:s.refresh_token},"",otherDevice)).status,401);
r=await req("refresh",{refresh_token:s.refresh_token});assert.equal(r.status,200);let next=await r.json();assert.equal(next.device_id,s.device_id);
assert.equal((await req("refresh",{refresh_token:s.refresh_token})).status,401);
assert.equal((await req("logout",{},next.access_token,otherDevice)).status,401);
const known=await (await req("request_recovery",{identifier:"LY-TEST01",request_note:"test"})).json();const unknown=await (await req("request_recovery",{identifier:"LY-UNKNOWN"})).json();assert.deepEqual(known,unknown);
const direct=await fetch(url+"/rest/v1/ly_auth_accounts",{headers:{apikey:anon,Authorization:"Bearer "+next.access_token}});assert.ok(!direct.ok||!(await direct.json()).length);
const changed=await req("change_password",{current_password:password,new_password:"Local-New!1234567",refresh_token:next.refresh_token},next.access_token);assert.equal(changed.status,200,"password change");const updated=await changed.json();assert.equal(updated.require_password_change,false);assert.equal(updated.account.member_id,member);assert.equal((await req("logout",{},next.access_token)).status,401);assert.equal((await req("logout",{},updated.access_token)).status,200);assert.equal((await req("refresh",{refresh_token:updated.refresh_token})).status,401);
assert.equal((await req("refresh",{refresh_token:next.refresh_token})).status,401);
console.log("LOYABLE_REAL_LOCAL_AUTH_PASS: internal alias, foreign app, wrong password, real signed token, device rotation, replay denial, recovery indistinguishable, private tables and logout");
