// Real GoTrue + REST + PostgreSQL, disposable local stack only.
import assert from "node:assert/strict";import {createHmac} from "node:crypto";import {createLoyableAuth} from "./adapter.mjs";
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
// Only approved synthetic legal documents are inserted on this disposable stack.
const legalDevice=crypto.randomUUID();
let lr=await req("login",{identifier:"LY-TEST01",password:"Local-New!1234567",remember_device:true},"",legalDevice);assert.equal(lr.status,200);let ls=await lr.json();
assert.equal((await req("get_legal_documents",{locale:"fr"},ls.access_token,legalDevice)).status,503);
assert.equal((await req("complete_onboarding_step",{step:"discovery"},ls.access_token,legalDevice)).status,401);
for(const kind of ["terms","privacy"])await call("/rest/v1/ly_auth_legal_documents",{kind,version:"2026-11-v1",locale:"fr",body:"Synthetic fixture "+kind,approved:true});
assert.equal((await req("get_legal_documents",{locale:"fr"},ls.access_token,legalDevice)).status,200);
for(const kind of ["terms","privacy"])assert.equal((await req("accept_legal_document",{kind,version:"2026-11-v1",locale:"fr",accepted:true},ls.access_token,legalDevice)).status,200);
assert.equal((await req("complete_onboarding_step",{step:"tour"},ls.access_token,legalDevice)).status,401);
assert.equal((await req("complete_onboarding_step",{step:"discovery"},ls.access_token,legalDevice)).status,200);
assert.equal((await req("complete_onboarding_step",{step:"tour"},ls.access_token,legalDevice)).status,200);
assert.equal((await req("verify_pin_reset",{current_password:"wrong"},ls.access_token,legalDevice)).status,401);
assert.equal((await req("verify_pin_reset",{current_password:"Local-New!1234567"},ls.access_token,otherDevice)).status,401);
const pinProof=await req("verify_pin_reset",{current_password:"Local-New!1234567"},ls.access_token,legalDevice);assert.equal(pinProof.status,200);assert.deepEqual(await pinProof.json(),{verified:true});
const provision=await req("provision_member",{role_code:"manager",organization_id:org,display_name:"Fixture manager",site_ids:[site]},ls.access_token,legalDevice);assert.equal(provision.status,200);const memberAccess=await provision.json();assert.ok(memberAccess.temporary_password&&memberAccess.require_password_change);
const managerDevice=crypto.randomUUID();let mr=await req("login",{identifier:memberAccess.login_id,password:memberAccess.temporary_password,remember_device:true},"",managerDevice);assert.equal(mr.status,200);let ms=await mr.json();assert.deepEqual(ms.account.active_site_ids,[site]);assert.equal(ms.require_password_change,true);
assert.equal((await req("provision_member",{role_code:"support",organization_id:org,display_name:"Escalation",site_ids:[]},ls.access_token,legalDevice)).status,401);
assert.equal((await req("request_recovery",{identifier:memberAccess.login_id,request_note:"Fixture"}, "",managerDevice)).status,200);
const queue=await (await req("list_recovery_requests",{},ls.access_token,legalDevice)).json();assert.equal(queue.requests.length,1);
const reset=await req("complete_recovery",{request_id:queue.requests[0].id,identity_check_note:"Fixture identity verified"},ls.access_token,legalDevice);assert.equal(reset.status,200);const resetAccess=await reset.json();assert.equal((await req("refresh",{refresh_token:ms.refresh_token},"",managerDevice)).status,401);
assert.equal((await req("login",{identifier:memberAccess.login_id,password:memberAccess.temporary_password},"",managerDevice)).status,401);
const recovered=await req("login",{identifier:memberAccess.login_id,password:resetAccess.temporary_password},"",managerDevice);assert.equal(recovered.status,200);assert.equal((await recovered.json()).require_password_change,true);
// N1 operator uses actual GoTrue TOTP, never unsigned JWT fixtures.
const opOrg=crypto.randomUUID(),opId=crypto.randomUUID(),opDevice=crypto.randomUUID(),opAlias="ly-"+crypto.randomUUID()+"@example.invalid",opPass="Operator!"+crypto.randomUUID();
const opUser=await call("/auth/v1/admin/users",{email:opAlias,password:opPass,email_confirm:true});
await call("/rest/v1/ly_auth_orgs",{id:opOrg,name:"Support fixture"});
await call("/rest/v1/ly_auth_accounts",{id:opId,auth_user_id:opUser.id,login_id:"LY-OPTEST",auth_alias:opAlias,org_id:opOrg,display_name:"Support fixture",role_code:"support",password_change_required:false,discovery_completed:true,tour_completed:true,accepted_legal_documents:["terms:2026-11-v1","privacy:2026-11-v1"]});
await call("/rest/v1/ly_auth_operators",{account_id:opId});
const opLogin=await req("login",{identifier:"LY-OPTEST",password:opPass,remember_device:true},"",opDevice);assert.equal(opLogin.status,200);const op=await opLogin.json();
const ownerInput={organization_name:"Fixture new landlord organization",display_name:"Fixture new landlord",identity_check_note:"Identity checked fixture only"};
assert.equal((await req("provision_owner",ownerInput,op.access_token,opDevice)).status,401);
assert.equal((await req("provision_owner",ownerInput,ls.access_token,legalDevice)).status,401);
const enrollment=await req("operator_mfa_setup",{},op.access_token,opDevice);assert.equal(enrollment.status,200);const e=await enrollment.json();assert.equal(e.enrollment_required,true);
function totp(secret){let bits=0,value=0;const out=[];for(const ch of secret.toUpperCase().replace(/=+$/,"")){const n="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(ch);assert.ok(n>=0);value=(value<<5)|n;bits+=5;if(bits>=8){out.push((value>>>(bits-8))&255);bits-=8}}const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));const digest=createHmac("sha1",Buffer.from(out)).update(counter).digest();const off=digest[digest.length-1]&15;return String((digest.readUInt32BE(off)&0x7fffffff)%1000000).padStart(6,"0")}
const mfa=await req("operator_mfa_verify",{factor_id:e.factors[0].id,code:totp(e.secret)},op.access_token,opDevice);assert.equal(mfa.status,200,"real operator TOTP");const m=await mfa.json();
assert.equal((await req("provision_owner",ownerInput,m.access_token,otherDevice)).status,401);
assert.equal((await req("provision_owner",ownerInput,op.access_token,opDevice)).status,401);
const newOwner=await req("provision_owner",ownerInput,m.access_token,opDevice);assert.equal(newOwner.status,200);const newCred=await newOwner.json();
const ownerLogin=await req("login",{identifier:newCred.login_id,password:newCred.temporary_password},"",crypto.randomUUID());assert.equal(ownerLogin.status,200);const ownerSession=await ownerLogin.json();assert.equal(ownerSession.account.role_code,"owner");assert.notEqual(ownerSession.account.organization_id,org);assert.equal(ownerSession.require_password_change,true);
console.log("LOYABLE_OPERATOR_REAL_MFA_PASS: actual AAL2 TOTP, denied AAL1 and other device, isolated owner bootstrap");
 // N2 uses a real server-side organization projection; no self-declared client amount or quantity.
await call("/rest/v1/ly_bill_subscription",{org_id:org,room_count:3,paid_rooms:0});
const stat=await req("billing_status",{},ls.access_token,legalDevice);assert.equal(stat.status,200);const bs=await stat.json();assert.equal(bs.monthly_amount,3000);assert.equal(bs.active,false);
assert.equal((await req("billing_status",{organization_id:crypto.randomUUID()},ls.access_token,legalDevice)).status,401);
assert.equal((await req("billing_status",{},ls.access_token,otherDevice)).status,401);
assert.equal((await req("billing_create_intent",{request_id:crypto.randomUUID(),cadence:"monthly",channel:"mtn_momo",amount:1},ls.access_token,legalDevice)).status,401);
const reqId=crypto.randomUUID();const bi=await req("billing_create_intent",{request_id:reqId,cadence:"monthly",channel:"mtn_momo"},ls.access_token,legalDevice);assert.equal(bi.status,200);const intent=(await bi.json()).intent;assert.equal(intent.amount,3000);assert.equal(intent.status,"pending");
const br=await req("billing_create_intent",{request_id:reqId,cadence:"monthly",channel:"mtn_momo"},ls.access_token,legalDevice);assert.equal((await br.json()).intent.id,intent.id);
assert.equal((await (await req("billing_status",{},ls.access_token,legalDevice)).json()).active,false);
assert.equal((await req("billing_referral_code",{},ls.access_token,legalDevice)).status,200);
assert.equal((await req("billing_confirm",{intent_id:intent.id},ls.access_token,legalDevice)).status,400);
// Tenant entry is independent of billing suspension after issuance.
await call("/rest/v1/ly_bill_subscription?org_id=eq."+org,{valid_until:new Date(Date.now()+3600000).toISOString()},key,"PATCH");
const tc=await req("tenant_create",{display_name:"Fixture tenant",site_id:site},ls.access_token,legalDevice);assert.equal(tc.status,200);const tenant=await tc.json();
const td=crypto.randomUUID();const tenantInput={identifier:tenant.login_id,password:tenant.temporary_password,remember_device:true};
assert.equal((await req("login",tenantInput,"",td)).status,401);
assert.equal((await req("login",{...tenantInput,entry_token:"a".repeat(64)},"",td)).status,401);
const tr=await req("login",{...tenantInput,entry_token:tenant.entry_token},"",td);assert.equal(tr.status,200);const ts=await tr.json();assert.equal(ts.account.role_code,"tenant");assert.deepEqual(ts.account.active_site_ids,[site]);assert.equal(ts.require_password_change,true);
assert.equal((await req("tenant_list",{},ts.access_token,td)).status,401);
await call("/rest/v1/ly_bill_subscription?org_id=eq."+org,{valid_until:new Date(Date.now()-1000).toISOString()},key,"PATCH");
const suspended=await req("refresh",{refresh_token:ts.refresh_token},"",td);assert.equal(suspended.status,200);const tenantRestored=await suspended.json();
assert.equal((await req("tenant_link_rotate",{tenant_id:tenant.tenant_id},ls.access_token,legalDevice)).status,401);
await call("/rest/v1/ly_bill_subscription?org_id=eq."+org,{valid_until:new Date(Date.now()+3600000).toISOString()},key,"PATCH");
const revoke=await req("tenant_link_revoke",{tenant_id:tenant.tenant_id},ls.access_token,legalDevice);assert.equal(revoke.status,200);
assert.equal((await req("refresh",{refresh_token:tenantRestored.refresh_token},"",td)).status,401);
assert.equal((await req("login",{...tenantInput,entry_token:tenant.entry_token},"",crypto.randomUUID())).status,401);
const rotated=await req("tenant_link_rotate",{tenant_id:tenant.tenant_id},ls.access_token,legalDevice);assert.equal(rotated.status,200);const newLink=(await rotated.json()).entry_token;assert.notEqual(newLink,tenant.entry_token);
const relog=await req("login",{...tenantInput,entry_token:newLink},"",crypto.randomUUID());assert.equal(relog.status,200);
assert.equal((await req("tenant_link_revoke",{tenant_id:tenant.tenant_id},m.access_token,opDevice)).status,401);
await call("/rest/v1/ly_bill_subscription?org_id=eq."+org,{valid_until:null},key,"PATCH");
console.log("LOYABLE_TENANT_ENTRY_PASS: account-bound QR token, wrong token denied, suspended landlord preserves tenant entry, revoke sessions and rotate");
console.log("LOYABLE_N2_REAL_AUTH_PASS: JWT scoped quote, server amount, pending denies access, replay and client confirmation denied");
console.log("LOYABLE_REAL_LOCAL_ONBOARDING_PASS: versioned legal gate, discovery, provisioning, escalation denial, internal recovery, revoked device");
console.log("LOYABLE_REAL_LOCAL_AUTH_PASS: internal alias, foreign app, wrong password, real signed token, device rotation, replay denial, recovery indistinguishable, private tables and logout");

if(process.env.LOYABLE_REAL_BROWSER==="1"){
 const {launchRealBrowserJourney}=await import("./real-browser.mjs");
 await launchRealBrowserJourney({handler:h,anonKey:anon,identifier:memberAccess.login_id,password:resetAccess.temporary_password,ownerIdentifier:"LY-TEST01",ownerPassword:"Local-New!1234567",activateTenantFixture:async()=>{await call("/rest/v1/ly_bill_subscription?org_id=eq."+org,{valid_until:new Date(Date.now()+3600000).toISOString()},key,"PATCH")}});
}
