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
let simulatedAuthReadFailures=0,simulatedAuthReads=0;
const h=createLoyableAuth({url,anonKey:anon,serviceKey:key,marketAiSecret:"local-ci-only-market-gateway-secret-2026",diagnostic:stage=>console.log("LOYABLE_AUTH_STAGE",stage),fetcher:async(target,init)=>{
 if(new URL(target).pathname==="/auth/v1/user"&&init?.method==="GET"&&simulatedAuthReadFailures>0){simulatedAuthReadFailures--;simulatedAuthReads++;return new Response(JSON.stringify({message:"Synthetic transient failure"}),{status:500,headers:{"Content-Type":"application/json"}})}
 return fetch(target,init);
}});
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
// Decoupled legal contract: account without approval, no fabricated consent; optional owner onboarding still testable.
const legalDevice=crypto.randomUUID();
let lr=await req("login",{identifier:"LY-TEST01",password:"Local-New!1234567",remember_device:true},"",legalDevice);assert.equal(lr.status,200);let ls=await lr.json();
assert.deepEqual(ls.account.accepted_legal_documents,[]);
assert.equal((await req("get_legal_documents",{locale:"fr"},ls.access_token,legalDevice)).status,400);
assert.equal((await req("accept_legal_document",{kind:"terms",version:"2026-11-v1",locale:"fr",accepted:true},ls.access_token,legalDevice)).status,400);
const initialBilling=await req("billing_status",{},ls.access_token,legalDevice);assert.equal(initialBilling.status,200,"owner billing independent of legal and optional onboarding");
const initialBill=await initialBilling.json();assert.equal(initialBill.free_available,true);assert.equal(initialBill.setup_open,true);assert.equal(initialBill.configured,false);
assert.equal((await req("complete_onboarding_step",{step:"tour"},ls.access_token,legalDevice)).status,401);
// Inject a transient identity-provider error on an authenticated onboarding operation.
simulatedAuthReadFailures=1;
assert.equal((await req("complete_onboarding_step",{step:"discovery"},ls.access_token,legalDevice)).status,200);
assert.equal(simulatedAuthReads,1);assert.equal(simulatedAuthReadFailures,0);
simulatedAuthReadFailures=3;
assert.equal((await req("complete_onboarding_step",{step:"tour"},ls.access_token,legalDevice)).status,503);
assert.equal(simulatedAuthReadFailures,0);
const afterOutage=(await call("/rest/v1/ly_auth_accounts?id=eq."+member+"&select=tour_completed",undefined,key,"GET"))[0];assert.equal(afterOutage.tour_completed,false);
console.log("LOYABLE_AUTH_TRANSIENT_READ_PASS: bounded real identity re-verification, persistent outage denied, no unauthorized onboarding write");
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
let o08cPostBulkCheck;
// O08c: isolated disposable FREE landlord; real GoTrue, adapter and PostgreSQL.
// No hosted or existing customer accounts. No credential material in logs.
{
 const qOrg=crypto.randomUUID(),qOwner=crypto.randomUUID(),qSite=crypto.randomUUID(),qDevice=crypto.randomUUID();
 const qAlias="ly-"+crypto.randomUUID()+"@example.invalid",qPassword="Local-Free!"+crypto.randomUUID(),qLogin="LY-Q"+crypto.randomUUID().replaceAll("-","").slice(0,10).toUpperCase();
 const qUser=await call("/auth/v1/admin/users",{email:qAlias,password:qPassword,email_confirm:true});
 await call("/rest/v1/ly_auth_orgs",{id:qOrg,name:"O08c local FREE fixture"});
 await call("/rest/v1/ly_auth_accounts",{id:qOwner,auth_user_id:qUser.id,login_id:qLogin,auth_alias:qAlias,org_id:qOrg,display_name:"O08c fixture owner",role_code:"owner",password_change_required:false,discovery_completed:true,tour_completed:true});
 await call("/rest/v1/ly_auth_sites",{id:qSite,org_id:qOrg,name:"O08c test site"});
 const ownerReply=await req("login",{identifier:qLogin,password:qPassword,remember_device:true},"",qDevice);assert.equal(ownerReply.status,200);
 const qSession=await ownerReply.json();assert.equal(qSession.account.member_id,qOwner);assert.equal(qSession.account.organization_id,qOrg);
 const own=(action,body={})=>req(action,body,qSession.access_token,qDevice);
 assert.equal((await own("billing_enable_free")).status,200,"O08c FREE activation");
 const offer=await own("billing_status");assert.equal(offer.status,200);assert.equal((await offer.json()).free_active,true);
 const make=async name=>{const r=await own("tenant_create",{display_name:name,site_id:qSite});assert.equal(r.status,200,"O08c scoped tenant creation");const x=await r.json();assert.ok(x.login_id&&x.temporary_password);return x};
 const a1=await make("O08c synthetic tenant A"),a2=await make("O08c synthetic tenant B");assert.notEqual(a1.login_id,a2.login_id);
 const rows=async()=>{const r=await own("tenant_list");assert.equal(r.status,200);return (await r.json()).memberships};
 const occupied=x=>x.filter(m=>["active","pending"].includes(m.state));
 const full=await rows();assert.equal(occupied(full).length,2);
 const first=full.find(x=>x.login_id===a1.login_id);assert.equal(first?.state,"pending");
 const denied=await own("tenant_create",{display_name:"O08c synthetic quota denial",site_id:qSite});assert.ok([401,403,409].includes(denied.status),"O08c third tenant denied at FREE quota");assert.deepEqual((await rows()).map(x=>x.id).sort(),full.map(x=>x.id).sort());

 // A controlled persistent identity-provider outage must fail closed before the mutation.
 // Compare real database state through the isolated test administrator, not a synthetic response.
 const beforeOutageMembership=await call("/rest/v1/ly_auth_tenant_memberships?id=eq."+first.id+"&landlord_org_id=eq."+qOrg+"&select=id,state",undefined,key,"GET");
 assert.equal(beforeOutageMembership.length,1);assert.equal(beforeOutageMembership[0].state,"pending");
 assert.equal(simulatedAuthReadFailures,0);
 const readsBefore=simulatedAuthReads;simulatedAuthReadFailures=3;
 const unavailable=await own("tenant_membership_end",{membership_id:first.id});
 assert.equal(unavailable.status,503,"O08c persistent identity outage must deny mutation");
 assert.equal(simulatedAuthReadFailures,0);assert.equal(simulatedAuthReads-readsBefore,3);
 const afterOutageMembership=await call("/rest/v1/ly_auth_tenant_memberships?id=eq."+first.id+"&landlord_org_id=eq."+qOrg+"&select=id,state",undefined,key,"GET");
 assert.deepEqual(afterOutageMembership,beforeOutageMembership,"O08c no mutation during identity outage");
 assert.deepEqual((await rows()).map(x=>x.id).sort(),full.map(x=>x.id).sort());
 console.log("LOYABLE_FREE_QUOTA_AUTH_OUTAGE_PASS: 503 fail-closed, membership unchanged, authoritative read recovered");
 // Deliberate second request after recovery; never automatically replay a mutation with unknown outcome.
 assert.equal((await own("tenant_membership_end",{membership_id:first.id})).status,200);
 const afterEnd=await rows();assert.equal(afterEnd.find(x=>x.id===first.id)?.state,"ended");assert.equal(occupied(afterEnd).length,1);
 const oldLogin=await req("login",{identifier:a1.login_id,password:a1.temporary_password},"",crypto.randomUUID());assert.equal(oldLogin.status,200,"O08c ended membership preserves personal account");
 const replacement=await make("O08c synthetic replacement");assert.notEqual(replacement.login_id,a1.login_id);assert.notEqual(replacement.login_id,a2.login_id);
 const restored=await rows();assert.equal(occupied(restored).length,2);const pending=restored.find(x=>x.login_id===replacement.login_id);assert.equal(pending?.state,"pending");assert.equal(restored.find(x=>x.id===first.id)?.state,"ended");
 const replacementDevice=crypto.randomUUID(),rLogin=await req("login",{identifier:replacement.login_id,password:replacement.temporary_password,remember_device:true},"",replacementDevice);assert.equal(rLogin.status,200);const rSession=await rLogin.json();assert.equal(rSession.account.role_code,"tenant");assert.equal(rSession.require_password_change,true);
 const changed=await req("change_password",{current_password:replacement.temporary_password,new_password:"Replacement!"+crypto.randomUUID(),refresh_token:rSession.refresh_token,remember_device:true},rSession.access_token,replacementDevice);assert.equal(changed.status,200);const personal=await changed.json();assert.equal(personal.require_password_change,false);
 for(const step of ["discovery","tour"])assert.equal((await req("complete_onboarding_step",{step},personal.access_token,replacementDevice)).status,200);
 const membership=await req("tenant_memberships",{},personal.access_token,replacementDevice);assert.equal(membership.status,200);assert.ok((await membership.json()).memberships.some(x=>x.id===pending.id&&x.state==="pending"));
 assert.equal((await req("tenant_membership_accept",{membership_id:pending.id},personal.access_token,replacementDevice)).status,200);
 const final=await rows();assert.equal(final.find(x=>x.id===pending.id)?.state,"active");assert.equal(occupied(final).length,2);
 assert.equal((await req("logout",{},personal.access_token,replacementDevice)).status,200);
 console.log("LOYABLE_FREE_QUOTA_REPLACEMENT_E2E_PASS: two pending, third denied, cancellation frees one, old account preserved, replacement login/password/onboarding/acceptance, quota restored; disposable local Supabase only");
 // Retain a read-only identity and state check after the unrelated bulk workloads.
 o08cPostBulkCheck=async()=>{
  const end=await rows();assert.equal(occupied(end).length,2);assert.equal(end.find(x=>x.id===pending.id)?.state,"active");assert.equal(end.find(x=>x.id===first.id)?.state,"ended");
  console.log("LOYABLE_FREE_QUOTA_POST_BULK_READ_PASS");
 };
}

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
const stat=await req("billing_status",{},ls.access_token,legalDevice);assert.equal(stat.status,200);const bs=await stat.json();assert.equal(bs.monthly_amount,3000);assert.equal(bs.active,false);assert.equal(bs.setup_open,true);
assert.equal((await req("billing_status",{organization_id:crypto.randomUUID()},ls.access_token,legalDevice)).status,401);
assert.equal((await req("billing_status",{},ls.access_token,otherDevice)).status,401);
assert.equal((await req("billing_create_intent",{request_id:crypto.randomUUID(),cadence:"monthly",channel:"mtn_momo",amount:1},ls.access_token,legalDevice)).status,401);
const reqId=crypto.randomUUID();const bi=await req("billing_create_intent",{request_id:reqId,cadence:"monthly",channel:"mtn_momo"},ls.access_token,legalDevice);assert.equal(bi.status,200);const intent=(await bi.json()).intent;assert.equal(intent.amount,3000);assert.equal(intent.status,"pending");
const br=await req("billing_create_intent",{request_id:reqId,cadence:"monthly",channel:"mtn_momo"},ls.access_token,legalDevice);assert.equal((await br.json()).intent.id,intent.id);
assert.equal((await (await req("billing_status",{},ls.access_token,legalDevice)).json()).active,false);
assert.equal((await req("billing_referral_code",{},ls.access_token,legalDevice)).status,200);
assert.equal((await req("billing_confirm",{intent_id:intent.id},ls.access_token,legalDevice)).status,400);
// Universal account and independent memberships across two verified landlords.
await call("/rest/v1/ly_bill_subscription?org_id=eq."+org,{valid_until:new Date(Date.now()+3600000).toISOString()},key,"PATCH");
const paidSetup=(await (await req("billing_status",{},ls.access_token,legalDevice)).json());assert.equal(paidSetup.setup_open,false);console.log("LOYABLE_BILLING_SETUP_OPEN_PASS: unconfigured, configured unpaid, and previously activated account");
const tc=await req("tenant_create",{display_name:"Fixture tenant",site_id:site},ls.access_token,legalDevice);assert.equal(tc.status,200);const tenant=await tc.json();assert.ok(!("entry_token" in tenant));
const td=crypto.randomUUID();const tr=await req("login",{identifier:tenant.login_id,password:tenant.temporary_password,remember_device:true},"",td);assert.equal(tr.status,200);const ts=await tr.json();assert.equal(ts.account.role_code,"tenant");assert.notEqual(ts.account.organization_id,org);assert.deepEqual(ts.account.active_site_ids,[]);assert.equal(ts.require_password_change,true);
assert.equal((await req("tenant_memberships",{},ts.access_token,td)).status,401);
const tenantPassword="Tenant-Only!"+crypto.randomUUID();
const changedTenant=await req("change_password",{current_password:tenant.temporary_password,new_password:tenantPassword,refresh_token:ts.refresh_token,remember_device:true},ts.access_token,td);assert.equal(changedTenant.status,200);let personal=await changedTenant.json();
assert.deepEqual(personal.account.accepted_legal_documents,[]);assert.equal((await req("accept_legal_document",{kind:"terms",version:"2026-11-v1",locale:"fr",accepted:true},personal.access_token,td)).status,400);
for(const step of ["discovery","tour"])assert.equal((await req("complete_onboarding_step",{step},personal.access_token,td)).status,200);
const list=async(token,dev,action="tenant_memberships")=>{const r=await req(action,{},token,dev);assert.equal(r.status,200);return (await r.json()).memberships};
const first=(await list(personal.access_token,td))[0];assert.equal(first.state,"pending");
assert.equal((await req("tenant_membership_accept",{membership_id:first.id},ls.access_token,legalDevice)).status,401);
assert.equal((await req("tenant_membership_accept",{membership_id:first.id},personal.access_token,td)).status,200);
const bucket="loyable-private-staging";
await call("/storage/v1/bucket",{id:bucket,name:bucket,public:false,file_size_limit:2097152,allowed_mime_types:["application/pdf","image/jpeg","image/png"]});
const attachmentId=crypto.randomUUID(),attachmentBody={membership_id:first.id,attachment_id:attachmentId},pdf=Buffer.from("%PDF-1.4\nsynthetic private qualification\n%%EOF"),putBody={...attachmentBody,mime:"application/pdf",content:pdf.toString("base64")};
const privatePut=await req("private_attachment_put",putBody,personal.access_token,td);assert.equal(privatePut.status,200);assert.equal((await privatePut.json()).stored,true);
assert.equal((await req("private_attachment_put",putBody,personal.access_token,td)).status,200);
assert.equal((await req("private_attachment_put",{...putBody,content:Buffer.from("%PDF-1.4 changed").toString("base64")},personal.access_token,td)).status,409);
assert.equal((await req("private_attachment_put",{...putBody,attachment_id:crypto.randomUUID(),content:"bm90IGEgcGRm"},personal.access_token,td)).status,401);
const privateGet=await req("private_attachment_get",attachmentBody,personal.access_token,td);assert.equal(privateGet.status,200);assert.equal((await privateGet.json()).content,pdf.toString("base64"));
assert.equal((await req("private_attachment_get",attachmentBody,ls.access_token,legalDevice)).status,401);
assert.equal((await req("private_attachment_get",attachmentBody,personal.access_token,otherDevice)).status,401);
assert.equal((await req("private_attachment_get",{...attachmentBody,membership_id:crypto.randomUUID()},personal.access_token,td)).status,401);
const path=personal.account.organization_id+"/"+personal.account.member_id+"/"+first.id+"/"+attachmentId;
const publicRead=await fetch(url+"/storage/v1/object/public/"+bucket+"/"+path);assert.ok(!publicRead.ok);
const directRead=await fetch(url+"/storage/v1/object/authenticated/"+bucket+"/"+path,{headers:{apikey:anon,Authorization:"Bearer "+personal.access_token}});assert.ok(!directRead.ok);
assert.equal((await req("private_attachment_delete",attachmentBody,personal.access_token,td)).status,200);
assert.equal((await req("private_attachment_get",attachmentBody,personal.access_token,td)).status,404);
console.log("LOYABLE_N3_PRIVATE_STORAGE_PASS: actual private bytes, identical replay, conflicting replay refused, MIME validation, cross-role/device/membership denial, no public/direct read, deletion");

const secondOrg=ownerSession.account.organization_id,secondId=ownerSession.account.member_id,secondSite=crypto.randomUUID(),secondDevice=crypto.randomUUID();
await call("/rest/v1/ly_auth_accounts?id=eq."+secondId,{password_change_required:false,discovery_completed:true,tour_completed:true,accepted_legal_documents:["terms:2026-11-v1","privacy:2026-11-v1"]},key,"PATCH");
await call("/rest/v1/ly_auth_sites",{id:secondSite,org_id:secondOrg,name:"Second site"});
await call("/rest/v1/ly_bill_subscription",{org_id:secondOrg,room_count:1,paid_rooms:1,valid_until:new Date(Date.now()+3600000).toISOString()});
const secondLogin=await req("login",{identifier:newCred.login_id,password:newCred.temporary_password,remember_device:true},"",secondDevice);assert.equal(secondLogin.status,200);const second=await secondLogin.json();
assert.equal((await req("tenant_invite",{identifier:tenant.login_id,site_id:site},second.access_token,secondDevice)).status,401);
for(let attempt=0;attempt<2;attempt++)assert.equal((await req("tenant_invite",{identifier:tenant.login_id,site_id:secondSite},second.access_token,secondDevice)).status,200);
// Real private Storage avatar qualification. Fixture bytes are editorial images, no customer data.
const {readFile}=await import("node:fs/promises");
const avatarA=(await readFile("apps/web/loyable/public/images/editorial/cuisine-bleue.jpg")).toString("base64"),avatarB=(await readFile("apps/web/loyable/public/images/editorial/facade-contemporaine.jpg")).toString("base64");
const avatarRequest=(operation,input={},token=ls.access_token,dev=legalDevice)=>req("property_workspace",{operation,input},token,dev);
const avatarRead=async(token=ls.access_token,dev=legalDevice)=>{const r=await avatarRequest("owner_profile_get",{},token,dev);assert.equal(r.status,200);return (await r.json()).data.photo};
assert.equal(await avatarRead(),null);
assert.notEqual((await avatarRequest("owner_profile_put",{content:"bm90YW5pbWFnZQ=="})).status,200);
assert.notEqual((await avatarRequest("owner_profile_put",{content:avatarA,account_id:secondId})).status,200);
assert.notEqual((await avatarRequest("owner_profile_get",{},personal.access_token,td)).status,200);
assert.notEqual((await avatarRequest("owner_profile_get",{},ls.access_token,otherDevice)).status,200);
let avatarPut=await avatarRequest("owner_profile_put",{content:avatarA});assert.equal(avatarPut.status,200);assert.equal((await avatarPut.json()).data.photo,avatarA);
assert.equal(await avatarRead(),avatarA);assert.equal(await avatarRead(second.access_token,secondDevice),null);
const avatarPath=org+"/"+member+"/owner-profile/avatar.jpg";
assert.ok(!(await fetch(url+"/storage/v1/object/public/"+bucket+"/"+avatarPath)).ok);
assert.ok(!(await fetch(url+"/storage/v1/object/authenticated/"+bucket+"/"+avatarPath,{headers:{apikey:anon,Authorization:"Bearer "+second.access_token}})).ok);
const photoDevice=crypto.randomUUID();const photoLogin=await req("login",{identifier:"LY-TEST01",password:"Local-New!1234567",remember_device:true},"",photoDevice);assert.equal(photoLogin.status,200);const photoSession=await photoLogin.json();
assert.equal(await avatarRead(photoSession.access_token,photoDevice),avatarA);
avatarPut=await avatarRequest("owner_profile_put",{content:avatarB});assert.equal(avatarPut.status,200);assert.equal((await avatarPut.json()).data.photo,avatarB);assert.equal(await avatarRead(),avatarB);
const avatarDelete=await avatarRequest("owner_profile_delete");assert.equal(avatarDelete.status,200);assert.equal((await avatarDelete.json()).data.photo,null);assert.equal(await avatarRead(),null);assert.equal(await avatarRead(second.access_token,secondDevice),null);
console.log("LOYABLE_OWNER_PROFILE_PRIVATE_STORAGE_PASS: actual bytes, replacement, cross-device persistence, owner/tenant/cross-org denial, removal");
const tenantAvatar=(op,input={},token=personal.access_token,dev=td)=>avatarRequest("tenant_profile_"+op,input,token,dev);
const readTenantAvatar=async(token=personal.access_token,dev=td)=>{const r=await tenantAvatar("get",{},token,dev);assert.equal(r.status,200);return (await r.json()).data.photo};
assert.equal(await readTenantAvatar(),null);
assert.notEqual((await tenantAvatar("get",{},ls.access_token,legalDevice)).status,200);
assert.notEqual((await tenantAvatar("get",{},personal.access_token,otherDevice)).status,200);
assert.notEqual((await tenantAvatar("put",{content:avatarA,account_id:member})).status,200);
assert.notEqual((await tenantAvatar("put",{content:"bm90YW5pbWFnZQ=="})).status,200);
const tAvatarPut=await tenantAvatar("put",{content:avatarA});assert.equal(tAvatarPut.status,200);assert.equal((await tAvatarPut.json()).data.photo,avatarA);assert.equal(await readTenantAvatar(),avatarA);
const tAvatarPath=personal.account.organization_id+"/"+personal.account.member_id+"/tenant-profile/avatar.jpg";
assert.ok(!(await fetch(url+"/storage/v1/object/public/"+bucket+"/"+tAvatarPath)).ok);
assert.ok(!(await fetch(url+"/storage/v1/object/authenticated/"+bucket+"/"+tAvatarPath,{headers:{apikey:anon,Authorization:"Bearer "+ls.access_token}})).ok);
const tAvatarDevice=crypto.randomUUID(),tAvatarLogin=await req("login",{identifier:tenant.login_id,password:tenantPassword,remember_device:true},"",tAvatarDevice);assert.equal(tAvatarLogin.status,200);assert.equal(await readTenantAvatar((await tAvatarLogin.json()).access_token,tAvatarDevice),avatarA);
assert.equal((await tenantAvatar("put",{content:avatarB})).status,200);assert.equal(await readTenantAvatar(),avatarB);
assert.equal((await tenantAvatar("delete")).status,200);assert.equal(await readTenantAvatar(),null);assert.equal(await avatarRead(),null);
console.log("LOYABLE_TENANT_PROFILE_PRIVATE_STORAGE_PASS: tenant-only scope, real storage, cross-device, replacement and deletion");
const invitations=await list(personal.access_token,td);assert.equal(invitations.length,2);const other=invitations.find(x=>x.id!==first.id);assert.equal(other.state,"pending");
assert.equal((await list(second.access_token,secondDevice,"tenant_list")).length,1);
assert.equal((await req("tenant_membership_end",{membership_id:first.id},second.access_token,secondDevice)).status,401);
assert.equal((await req("tenant_membership_accept",{membership_id:other.id},personal.access_token,td)).status,200);
const qrAction=async(action,token,dev)=>{const r=await req(action,{},token,dev);assert.equal(r.status,200);return (await r.json()).code};
const firstCode=await qrAction("landlord_qr_generate",ls.access_token,legalDevice);
assert.equal(await qrAction("landlord_qr_generate",ls.access_token,legalDevice),firstCode);
assert.equal(await qrAction("landlord_qr_status",ls.access_token,legalDevice),firstCode);
const profile=async(token,dev)=>{const r=await req("landlord_qr_status",{},token,dev);assert.equal(r.status,200);return r.json()};
assert.equal((await profile(second.access_token,secondDevice)).funding_mode,"unconfirmed");
const fundingBody={identifier:newCred.login_id,funding_mode:"owner",verification_note:"Synthetic verified funding reference"};
assert.equal((await req("sticker_funding_set",fundingBody,second.access_token,secondDevice)).status,401);
assert.equal((await req("sticker_funding_set",fundingBody,m.access_token,opDevice)).status,200);
const named=await profile(second.access_token,secondDevice);assert.equal(named.funding_mode,"owner");assert.ok(named.sticker_name?.length>0);assert.equal((await profile(ls.access_token,legalDevice)).sticker_name,null);
assert.equal((await req("sticker_funding_set",{...fundingBody,funding_mode:"naxa"},m.access_token,opDevice)).status,200);
assert.equal((await profile(second.access_token,secondDevice)).sticker_name,null);
console.log("LOYABLE_STICKER_FUNDING_PASS: verified operator attestation, owner denied, tenant-specific name only when owner-funded");
const secondCode=await qrAction("landlord_qr_generate",second.access_token,secondDevice);assert.notEqual(firstCode,secondCode);
const operatorSticker={identifier:newCred.login_id};
assert.equal((await req("operator_sticker_status",operatorSticker,op.access_token,opDevice)).status,401);
assert.equal((await req("operator_sticker_status",operatorSticker,second.access_token,secondDevice)).status,401);
assert.equal((await req("operator_sticker_status",operatorSticker,personal.access_token,td)).status,401);
const operatorStickerRead=await req("operator_sticker_status",operatorSticker,m.access_token,opDevice);assert.equal(operatorStickerRead.status,200);
assert.deepEqual(await operatorStickerRead.json(),{code:secondCode,funding_mode:"naxa",sticker_name:null});
console.log("LOYABLE_OPERATOR_STICKER_STATUS_PASS: exact existing QR, AAL2 operator only, no owner or tenant delegation");
const focused=async(code)=>{const r=await req("tenant_memberships",{landlord_code:code},personal.access_token,td);assert.equal(r.status,200);return r.json()};
assert.deepEqual((await focused(firstCode)).memberships.map(x=>x.id),[first.id]);assert.deepEqual((await focused(secondCode)).memberships.map(x=>x.id),[other.id]);assert.deepEqual(await focused(crypto.randomUUID()),{memberships:[],focused:false});
assert.equal((await req("landlord_qr_generate",{},personal.access_token,td)).status,401);
const renewed=await qrAction("landlord_qr_rotate",ls.access_token,legalDevice);assert.notEqual(renewed,firstCode);assert.deepEqual(await focused(firstCode),{memberships:[],focused:false});
assert.equal(await qrAction("landlord_qr_revoke",ls.access_token,legalDevice),null);assert.deepEqual(await focused(renewed),{memberships:[],focused:false});assert.equal((await list(personal.access_token,td)).length,2);
console.log("LOYABLE_LANDLORD_QR_PASS: distinct stable public codes, authenticated focus, role denial, rotation and revocation preserve personal memberships");

assert.equal((await req("tenant_membership_end",{membership_id:first.id},ls.access_token,legalDevice)).status,200);
assert.equal((await req("private_attachment_get",attachmentBody,personal.access_token,td)).status,401);
assert.equal((await req("private_attachment_put",putBody,personal.access_token,td)).status,401);
const remaining=await list(personal.access_token,td);assert.equal(remaining.find(x=>x.id===first.id).state,"ended");assert.equal(remaining.find(x=>x.id===other.id).state,"active");
await call("/rest/v1/ly_bill_subscription?org_id=eq."+secondOrg,{valid_until:null},key,"PATCH");
const suspended=await req("refresh",{refresh_token:personal.refresh_token},"",td);assert.equal(suspended.status,200);personal=await suspended.json();assert.equal((await list(personal.access_token,td)).find(x=>x.id===other.id).state,"active");assert.deepEqual((await focused(secondCode)).memberships.map(x=>x.id),[other.id]);assert.equal((await req("landlord_qr_rotate",{},second.access_token,secondDevice)).status,401);
assert.equal((await req("tenant_membership_end",{membership_id:other.id},personal.access_token,td)).status,200);
const relog=await req("login",{identifier:tenant.login_id,password:tenantPassword},"",crypto.randomUUID());assert.equal(relog.status,200);assert.equal((await relog.json()).account.member_id,personal.account.member_id);
assert.equal((await req("tenant_link_revoke",{tenant_id:personal.account.member_id},ls.access_token,legalDevice)).status,400);
// An expired previously activated subscription must retain its historical expiration.
await call("/rest/v1/ly_bill_subscription?org_id=eq."+org,{valid_until:new Date(Date.now()-3600000).toISOString()},key,"PATCH");
const expiredBill=await req("billing_status",{},ls.access_token,legalDevice);assert.equal(expiredBill.status,200);const expiredState=await expiredBill.json();assert.equal(expiredState.active,false);assert.equal(expiredState.setup_open,false);console.log("LOYABLE_BILLING_EXPIRED_RENEWAL_FIXTURE_PASS");
console.log("LOYABLE_TENANT_UNIVERSAL_PASS: one personal identity, two landlords, acceptance, idempotency, isolation, end one relation, suspension and permanent account");
console.log("LOYABLE_N2_REAL_AUTH_PASS: JWT scoped quote, server amount, pending denies access, replay and client confirmation denied");
console.log("LOYABLE_REAL_LOCAL_ONBOARDING_PASS: versioned legal gate, discovery, provisioning, escalation denial, internal recovery, revoked device");
console.log("LOYABLE_REAL_LOCAL_AUTH_PASS: internal alias, foreign app, wrong password, real signed token, device rotation, replay denial, recovery indistinguishable, private tables and logout");

if(process.env.LOYABLE_REAL_BROWSER==="1"){
const n4org=crypto.randomUUID(),n4id=crypto.randomUUID(),n4site=crypto.randomUUID(),n4login="LY-N4BROWSER",n4pass="Fixture-N4!"+crypto.randomUUID(),n4alias="ly-"+n4id+"@example.invalid";
const n4user=await call("/auth/v1/admin/users",{email:n4alias,password:n4pass,email_confirm:true});
await call("/rest/v1/ly_auth_orgs",{id:n4org,name:"N4 property fixture"});
await call("/rest/v1/ly_auth_accounts",{id:n4id,auth_user_id:n4user.id,login_id:n4login,auth_alias:n4alias,org_id:n4org,display_name:"N4 owner",role_code:"owner",password_change_required:false,discovery_completed:true,tour_completed:true,accepted_legal_documents:["terms:2026-11-v1","privacy:2026-11-v1"]});
await call("/rest/v1/ly_auth_sites",{id:n4site,org_id:n4org,name:"N4 site"});const n4empty=crypto.randomUUID();await call("/rest/v1/ly_auth_sites",{id:n4empty,org_id:n4org,name:"N4 empty site"});
await call("/rest/v1/ly_bill_subscription",{org_id:n4org,room_count:0,paid_rooms:0,valid_until:new Date(Date.now()+3600000).toISOString()});
const n4membership=crypto.randomUUID();await call("/rest/v1/ly_auth_tenant_memberships",{id:n4membership,tenant_id:personal.account.member_id,landlord_org_id:n4org,site_id:n4site,created_by:n4id,state:"active"});

 // Independent real HTTP qualification before the historical browser journey.
 const arcOrg=crypto.randomUUID(),arcOwnerId=crypto.randomUUID(),arcSite=crypto.randomUUID(),arcEmpty=crypto.randomUUID(),arcAlias="ly-"+arcOwnerId+"@example.invalid",arcPw="Arc-owner!"+crypto.randomUUID(),arcUser=await call("/auth/v1/admin/users",{email:arcAlias,password:arcPw,email_confirm:true});
 await call("/rest/v1/ly_auth_orgs",{id:arcOrg,name:"ARC isolated fixture"});
 await call("/rest/v1/ly_auth_accounts",{id:arcOwnerId,auth_user_id:arcUser.id,login_id:"LY-ARCOWNER",auth_alias:arcAlias,org_id:arcOrg,display_name:"ARC owner",role_code:"owner",password_change_required:false,discovery_completed:true,tour_completed:true,accepted_legal_documents:["terms:2026-11-v1","privacy:2026-11-v1"]});
 await call("/rest/v1/ly_auth_sites",[{id:arcSite,org_id:arcOrg,name:"ARC site"},{id:arcEmpty,org_id:arcOrg,name:"ARC private site"}]);
 await call("/rest/v1/ly_bill_subscription",{org_id:arcOrg,room_count:0,paid_rooms:0,valid_until:new Date(Date.now()+3600000).toISOString()});
 const arcDevice=crypto.randomUUID(),arcLogin=await req("login",{identifier:"LY-ARCOWNER",password:arcPw},"",arcDevice);assert.equal(arcLogin.status,200);const arcOwner=await arcLogin.json();
 const arcReq=(session,installation,operation,input={})=>req("property_workspace",{operation,input},session.access_token,installation);
 const arcEvent=input=>({...input,event_id:crypto.randomUUID()});
 const setup=arcEvent({multisite:true,multi_owner:true,multi_associate:true});
 assert.notEqual((await arcReq(arcOwner,arcDevice,"architecture_save",setup)).status,200);
 // Synthetic entitlement, only on disposable stack. Production entitlement still requires support authorization.
 await call("/rest/v1/ly_architecture",{org_id:arcOrg,premium_entitled:true});
 assert.equal((await arcReq(arcOwner,arcDevice,"architecture_save",setup)).status,200);
 async function fixtureRole(role,suffix){const id=crypto.randomUUID(),alias="ly-"+id+"@example.invalid",pw="Arc-fixture!"+crypto.randomUUID(),login="LY-ARC"+suffix,installation=crypto.randomUUID();const user=await call("/auth/v1/admin/users",{email:alias,password:pw,email_confirm:true});
 await call("/rest/v1/ly_auth_accounts",{id,auth_user_id:user.id,login_id:login,auth_alias:alias,org_id:arcOrg,display_name:"ARC "+suffix,role_code:role,password_change_required:false,discovery_completed:true,tour_completed:true,accepted_legal_documents:["terms:2026-11-v1","privacy:2026-11-v1"]});
 await call("/rest/v1/ly_auth_scopes",{account_id:id,org_id:arcOrg,site_id:arcSite});
 const r=await req("login",{identifier:login,password:pw},"",installation);assert.equal(r.status,200);const session=await r.json();assert.equal(session.account.role_code,role);return {id,login,pw,installation,session};}
 const arcManager=await fixtureRole("manager","MANAGER"),arcAssociate=await fixtureRole("associate","ASSOC");
 assert.notEqual((await arcReq(arcAssociate.session,arcAssociate.installation,"architecture_members")).status,200);
 const arcUnit=crypto.randomUUID();
 const create={event_id:arcUnit,site_id:arcSite,label:"ARC qualification unit"};
 assert.notEqual((await arcReq(arcManager.session,arcManager.installation,"create_unit",create)).status,200);
 assert.equal((await arcReq(arcOwner,arcDevice,"manager_grant",arcEvent({account_id:arcManager.id,site_id:arcSite,capability:"property",read:true,write:true}))).status,200);
 assert.equal((await arcReq(arcManager.session,arcManager.installation,"create_unit",create)).status,200);
 assert.notEqual((await arcReq(arcManager.session,arcManager.installation,"create_unit",arcEvent({site_id:arcEmpty,label:"Forbidden"}))).status,200);
 const arcMonth=new Date(Date.now()+3600000).toISOString().slice(0,7)+"-01";
 const participation=arcEvent({account_id:arcAssociate.id,scope_kind:"unit",scope_id:arcUnit,month:arcMonth,bps:2500,basis:"net_collected_rent",convention:"ARC fixture agreement",confirmed:true});
 assert.equal((await arcReq(arcOwner,arcDevice,"associate_share",participation)).status,200);
 const arcReport=await arcReq(arcAssociate.session,arcAssociate.installation,"associate_view",{month:arcMonth});assert.equal(arcReport.status,200);assert.equal((await arcReport.json()).data.units[0].bps,2500);
 assert.notEqual((await arcReq(arcAssociate.session,arcAssociate.installation,"rename_unit",arcEvent({unit_id:arcUnit,label:"Forbidden"}))).status,200);
 assert.notEqual((await arcReq(arcManager.session,arcManager.installation,"list")).status,200);
 assert.equal((await arcReq(arcOwner,arcDevice,"associate_scope_revoke",arcEvent({account_id:arcAssociate.id,unit_id:arcUnit}))).status,200);
 const revoked=await arcReq(arcAssociate.session,arcAssociate.installation,"associate_view",{month:arcMonth});assert.equal(revoked.status,200);assert.equal((await revoked.json()).data.units.length,0);
 console.log("LOYABLE_ARC_RES_ASC_REAL_HTTP_PASS: authenticated roles, Premium, site-scoped mutation, read-only associate and revocation");


 

// Separate real tenant and landlord; no existing browser fixture state is altered.
const n5Actor=crypto.randomUUID(),n5Org=crypto.randomUUID(),n5Owner=crypto.randomUUID(),n5Land=crypto.randomUUID(),n5Site=crypto.randomUUID(),n5Unit=crypto.randomUUID(),n5Member=crypto.randomUUID(),n5Lease=crypto.randomUUID(),n5Dev=crypto.randomUUID(),n5Pw="N5-fixture!"+crypto.randomUUID();
await call("/rest/v1/ly_auth_orgs",[{id:n5Org,name:"N5 personal"},{id:n5Land,name:"N5 landlord"}]);
for(const [id,orgId,role,login] of [[n5Actor,n5Org,"tenant","LY-N5TENANT"],[n5Owner,n5Land,"owner","LY-N5OWNER"]]){
 const email="ly-"+id+"@example.invalid",u=await call("/auth/v1/admin/users",{email,password:n5Pw,email_confirm:true});
 await call("/rest/v1/ly_auth_accounts",{id,auth_user_id:u.id,login_id:login,auth_alias:email,org_id:orgId,display_name:login,role_code:role,password_change_required:false,discovery_completed:true,tour_completed:true,accepted_legal_documents:["terms:2026-11-v1","privacy:2026-11-v1"]});
}
await call("/rest/v1/ly_auth_personal_tenants",{account_id:n5Actor,personal_org_id:n5Org});
await call("/rest/v1/ly_auth_sites",{id:n5Site,org_id:n5Land,name:"N5 site"});
await call("/rest/v1/ly_auth_tenant_memberships",{id:n5Member,tenant_id:n5Actor,landlord_org_id:n5Land,site_id:n5Site,created_by:n5Owner,state:"active"});
await call("/rest/v1/ly_property_unit",{id:n5Unit,org_id:n5Land,site_id:n5Site,label:"Studio N5"});
await call("/rest/v1/ly_property_lease",{id:n5Lease,org_id:n5Land,unit_id:n5Unit,membership_id:n5Member,starts_on:new Date(Date.now()-3*86400000).toISOString().slice(0,10),ends_on:new Date(Date.now()+30*86400000).toISOString().slice(0,10),monthly_rent:10000});
await call("/rest/v1/ly_bill_subscription",{org_id:n5Land,room_count:1,paid_rooms:1,valid_until:new Date(Date.now()+3600000).toISOString()});
const n5Login=await req("login",{identifier:"LY-N5TENANT",password:n5Pw},"",n5Dev);assert.equal(n5Login.status,200);const n5S=await n5Login.json();
const n5Req=(operation,input={},token=n5S.access_token,dev=n5Dev)=>req("property_workspace",{operation,input},token,dev);
const n5Rows=await n5Req("n5_dossiers");assert.equal(n5Rows.status,200);assert.deepEqual((await n5Rows.json()).data.rows.map(x=>x.lease_id),[n5Lease]);
const n5Event={event_id:crypto.randomUUID(),lease_id:n5Lease,title:"Fixture API",description:"Diagnostic synthétique du logement"};
const n5Create=await n5Req("n5_maintenance_create",n5Event);assert.equal(n5Create.status,200);const n5Saved=await n5Create.json();assert.equal(n5Saved.data.state,"received");assert.deepEqual(await (await n5Req("n5_maintenance_create",n5Event)).json(),n5Saved);
assert.notEqual((await n5Req("n5_maintenance_create",{...n5Event,title:"Collision"})).status,200);
assert.notEqual((await n5Req("n5_maintenance_list",{lease_id:crypto.randomUUID()})).status,200);
assert.notEqual((await n5Req("n5_dossiers",{},n5S.access_token,crypto.randomUUID())).status,200);
assert.notEqual((await n5Req("n5_dossiers",{},"")).status,200);
assert.equal((await (await n5Req("n5_maintenance_list",{lease_id:n5Lease})).json()).data.rows.length,1);
console.log("LOYABLE_N5_AUTHENTICATED_HTTP_PASS");

const n5OwnerDev=crypto.randomUUID(),n5OwnerLogin=await req("login",{identifier:"LY-N5OWNER",password:n5Pw},"",n5OwnerDev);assert.equal(n5OwnerLogin.status,200);const n5OS=await n5OwnerLogin.json();
const n5Own=(operation,input={})=>n5Req(operation,input,n5OS.access_token,n5OwnerDev);
const n5Publisher=crypto.randomUUID(),n5PublisherOrg=crypto.randomUUID(),n5PublisherDev=crypto.randomUUID(),n5PublisherEmail="ly-"+n5Publisher+"@example.invalid";
const n5PU=await call("/auth/v1/admin/users",{email:n5PublisherEmail,password:n5Pw,email_confirm:true});
await call("/rest/v1/ly_auth_orgs",{id:n5PublisherOrg,name:"N5 publisher"});
await call("/rest/v1/ly_auth_accounts",{id:n5Publisher,auth_user_id:n5PU.id,login_id:"LY-N5PUB",auth_alias:n5PublisherEmail,org_id:n5PublisherOrg,display_name:"Publisher fixture",role_code:"publisher",password_change_required:false,discovery_completed:true,tour_completed:true,accepted_legal_documents:["terms:2026-11-v1","privacy:2026-11-v1"]});
const n5PubLogin=await req("login",{identifier:"LY-N5PUB",password:n5Pw},"",n5PublisherDev);assert.equal(n5PubLogin.status,200);const n5PS=await n5PubLogin.json();
const n5Pub=(operation,input={})=>n5Req(operation,input,n5PS.access_token,n5PublisherDev);
const n5Vacant=crypto.randomUUID(),n5BrowserVacant=crypto.randomUUID();await call("/rest/v1/ly_property_unit",{id:n5Vacant,org_id:n5Land,site_id:n5Site,label:"N5 vacant fixture"});await call("/rest/v1/ly_property_unit",{id:n5BrowserVacant,org_id:n5Land,site_id:n5Site,label:"N5 vacant browser fixture"});
const journalEvent={event_id:crypto.randomUUID(),kind:"unit",record_id:n5Vacant,decision:"approved",site_id:n5Site,record_date:null,amount:null};
const journalSaved=await n5Own("n6_owner_decision_record",journalEvent);assert.equal(journalSaved.status,200);const journalReceipt=await journalSaved.json();assert.equal(journalReceipt.data.saved,true);assert.deepEqual(await (await n5Own("n6_owner_decision_record",journalEvent)).json(),journalReceipt);
assert.notEqual((await n5Own("n6_owner_decision_record",{...journalEvent,decision:"dismissed"})).status,200);
assert.notEqual((await n5Own("n6_owner_decision_record",{...journalEvent,event_id:crypto.randomUUID(),record_id:crypto.randomUUID()})).status,200);
assert.notEqual((await n5Req("n6_owner_decision_record",journalEvent)).status,200);
assert.notEqual((await n5Req("n6_owner_decision_history",{},n5OS.access_token,crypto.randomUUID())).status,200);
assert.notEqual((await n5Req("n6_owner_decision_history",{})).status,200);
const journalHistory=await n5Own("n6_owner_decision_history",{site_id:n5Site,offset:0});assert.equal(journalHistory.status,200);assert.deepEqual((await journalHistory.json()).data.rows.map(x=>x.event_id),[journalEvent.event_id]);
assert.notEqual((await n5Own("n6_owner_decision_history",{site_id:crypto.randomUUID(),offset:0})).status,200);
assert.notEqual((await arcReq(arcOwner,arcDevice,"n6_owner_decision_record",{...journalEvent,event_id:crypto.randomUUID()})).status,200);const foreignHistory=await arcReq(arcOwner,arcDevice,"n6_owner_decision_history",{offset:0});assert.equal(foreignHistory.status,200);assert.deepEqual((await foreignHistory.json()).data.rows,[]);
assert.notEqual((await n5Own("n6_owner_decision_record",{...journalEvent,event_id:crypto.randomUUID(),amount:1000})).status,200);
console.log("LOYABLE_OWNER_DECISION_JOURNAL_HTTP_PASS: append, replay, collision, missing record, role/device/site denial, scoped history");
const n5List=crypto.randomUUID(), n5Confirm=(data={})=>({event_id:crypto.randomUUID(),confirmed:true,...data});
const n5Read=["n5_marketplace_search","n5_listing_list","n5_provider_search","n5_maintenance_inbox","n5_mission_list","n5_conversation_list","n5_camera_list"];
for(const operation of n5Read){const res=await n5Own(operation);assert.equal(res.status,200,operation);assert.ok(Array.isArray((await res.json()).data.rows));assert.notEqual((await n5Req(operation,{},n5OS.access_token,crypto.randomUUID())).status,200,operation+" wrong device")}
const draft=n5Confirm({event_id:n5List,unit_id:n5Vacant,title:"N5 public fixture",description:"Public synthetic property description",city:"Douala",neighborhood:"Akwa",property_type:"studio",rent:20000});
assert.equal((await n5Own("n5_listing_create",draft)).status,200);
assert.equal((await n5Own("n5_listing_publish",n5Confirm({record_id:n5List}))).status,200);
// The same unit must never have two published listings; exercise real HTTP denial before the browser success fixture.
const n5Duplicate=n5Confirm({...draft,event_id:crypto.randomUUID(),title:"N5 duplicate fixture"});assert.equal((await n5Own("n5_listing_create",n5Duplicate)).status,200);assert.notEqual((await n5Own("n5_listing_publish",n5Confirm({record_id:n5Duplicate.event_id}))).status,200);assert.equal((await n5Own("n5_listing_withdraw",n5Confirm({record_id:n5Duplicate.event_id,note:"Synthetic duplicate denied"}))).status,200);console.log("LOYABLE_MARKETPLACE_DUPLICATE_PUBLICATION_DENIED");
const n5Public=await req("n5_marketplace_public",{input:{city:"Douala"}});assert.equal(n5Public.status,200);const n5PublicData=(await n5Public.json()).data.rows;assert.ok(n5PublicData.some(x=>x.id===n5List));assert.ok(n5PublicData.every(x=>!x.org_id&&!x.unit_id&&!x.actor&&!x.address));
const n5Assisted=n5Confirm({title:"N5 assisted fixture",description:"Assisted synthetic listing description",city:"Douala",neighborhood:"Akwa",property_type:"studio",rent:21000,duration_days:7});
assert.equal((await n5Pub("n5_assisted_listing_create",n5Assisted)).status,200);assert.equal((await n5Pub("n5_assisted_listing_submit",n5Confirm({record_id:n5Assisted.event_id}))).status,200);
assert.equal((await n5Pub("n5_assisted_listing_list")).status,200);assert.notEqual((await n5Own("n5_assisted_listing_list")).status,200);
for(const operation of n5Read.filter(x=>x!=="n5_marketplace_search"))assert.notEqual((await n5Req(operation)).status,200,operation+" tenant isolation");
console.log("LOYABLE_N5_APPLICATION_HTTP_PASS: public listings, real authenticated owner/publisher reads and writes, tenant/device boundaries");

const n5Staff=crypto.randomUUID(),n5StaffDev=crypto.randomUUID(),n5StaffEmail="ly-"+n5Staff+"@example.invalid",n5StaffAuth=await call("/auth/v1/admin/users",{email:n5StaffEmail,password:n5Pw,email_confirm:true});
await call("/rest/v1/ly_auth_accounts",{id:n5Staff,auth_user_id:n5StaffAuth.id,login_id:"LY-N5STAFF",auth_alias:n5StaffEmail,org_id:n5Land,display_name:"N5 concierge",role_code:"concierge",password_change_required:false,discovery_completed:true,tour_completed:true,accepted_legal_documents:["terms:2026-11-v1","privacy:2026-11-v1"]});
await call("/rest/v1/ly_auth_scopes",{account_id:n5Staff,org_id:n5Land,site_id:n5Site});
const n5StaffLogin=await req("login",{identifier:"LY-N5STAFF",password:n5Pw},"",n5StaffDev);assert.equal(n5StaffLogin.status,200);const n5CS=await n5StaffLogin.json();
const n5Support=crypto.randomUUID(),n5SupportDev=crypto.randomUUID(),n5SupportOrg=crypto.randomUUID(),n5SupportEmail="ly-"+n5Support+"@example.invalid",n5SupportAuth=await call("/auth/v1/admin/users",{email:n5SupportEmail,password:n5Pw,email_confirm:true});
await call("/rest/v1/ly_auth_orgs",{id:n5SupportOrg,name:"N5 support fixture"});
await call("/rest/v1/ly_auth_accounts",{id:n5Support,auth_user_id:n5SupportAuth.id,login_id:"LY-N5SUPPORT",auth_alias:n5SupportEmail,org_id:n5SupportOrg,display_name:"N5 support",role_code:"support",password_change_required:false,discovery_completed:true,tour_completed:true,accepted_legal_documents:["terms:2026-11-v1","privacy:2026-11-v1"]});
await call("/rest/v1/ly_auth_operators",{account_id:n5Support});
const n5SupportLogin=await req("login",{identifier:"LY-N5SUPPORT",password:n5Pw},"",n5SupportDev);assert.equal(n5SupportLogin.status,200);const n5SS=await n5SupportLogin.json();
const n5SupportVerified=await (await import("./b5-positive-interactions.mjs")).qualifyB5Positive({req,call,key,owner:{token:n5OS.access_token,device:n5OwnerDev},tenant:{token:n5S.access_token,device:n5Dev},staff:{token:n5CS.access_token,device:n5StaffDev,id:n5Staff},publisher:{token:n5PS.access_token,device:n5PublisherDev},support:{token:n5SS.access_token,device:n5SupportDev},org:n5Land,site:n5Site,lease:n5Lease,listing:n5List,assisted:n5Assisted.event_id,requestId:n5Event.event_id,totp});

// Run the full HTTP stress matrix and full Chromium journey on independent disposable stacks in CI.
 // Default "all" preserves the existing local developer invocation.
 const phase=process.env.LOYABLE_AUTH_PHASE||"all";assert.ok(["all","http","browser","interaction"].includes(phase));
 if(phase==="all"||phase==="http"){
 await (await import("./interaction-matrix.mjs")).qualifyInteractions({req,owner:{token:arcOwner.access_token,device:arcDevice},manager:{token:arcManager.session.access_token,device:arcManager.installation},associate:{token:arcAssociate.session.access_token,device:arcAssociate.installation,id:arcAssociate.id},additionalAccounts:{tenant:{token:n5S.access_token,device:n5Dev},publisher:{token:n5PS.access_token,device:n5PublisherDev},concierge:{token:n5CS.access_token,device:n5StaffDev},support:n5SupportVerified},site:arcSite,unit:arcUnit,month:arcMonth});
await (await import("./b5-interaction-matrix.mjs")).qualifyB5Interactions({req,accounts:{owner:{token:n5OS.access_token,device:n5OwnerDev},tenant:{token:n5S.access_token,device:n5Dev},publisher:{token:n5PS.access_token,device:n5PublisherDev},manager:{token:arcManager.session.access_token,device:arcManager.installation},associate:{token:arcAssociate.session.access_token,device:arcAssociate.installation},concierge:{token:n5CS.access_token,device:n5StaffDev},support:n5SupportVerified},lease:n5Lease,listing:n5List,site:n5Site});
 }
 if(phase==="interaction"){
 const {launchRealBrowserJourney}=await import("./real-browser.mjs");
 await launchRealBrowserJourney({handler:h,anonKey:anon,matrixAccounts:{owner:{login:"LY-N5OWNER",password:n5Pw},tenant:{login:"LY-N5TENANT",password:n5Pw},publisher:{login:"LY-N5PUB",password:n5Pw},concierge:{login:"LY-N5STAFF",password:n5Pw},support:{login:"LY-N5SUPPORT",password:n5Pw},manager:{login:arcManager.login,password:arcManager.pw},associate:{login:arcAssociate.login,password:arcAssociate.pw}}});
 }
 if(phase==="all"||phase==="browser"){
 const {launchRealBrowserJourney}=await import("./real-browser.mjs");
 await launchRealBrowserJourney({handler:h,anonKey:anon,n5Fixture:{login:"LY-N5TENANT",password:n5Pw,lease:n5Lease,ownerLogin:"LY-N5OWNER",publisherLogin:"LY-N5PUB",site:n5Site,vacant:n5BrowserVacant,requestId:n5Event.event_id},arcFixture:{manager:arcManager,associate:arcAssociate},identifier:memberAccess.login_id,password:resetAccess.temporary_password,ownerIdentifier:"LY-TEST01",ownerPassword:"Local-New!1234567",propertyFixture:{login:n4login,password:n4pass,site:n4site,emptySite:n4empty,membership:n4membership,tenantLogin:tenant.login_id,tenantPassword},activateTenantFixture:async()=>{await call("/rest/v1/ly_bill_subscription?org_id=eq."+org,{valid_until:new Date(Date.now()+3600000).toISOString(),paid_rooms:3},key,"PATCH")}});
 }
}

// N2 authenticated matching of synthetic carrier messages, on a disposable stack.
await call("/rest/v1/ly_bill_subscription?org_id=eq."+org,{valid_until:new Date(Date.now()+3600000).toISOString()},key,"PATCH");
const parentCode=(await (await req("billing_referral_code",{},ls.access_token,legalDevice)).json()).code;assert.match(parentCode,/^LYR-[A-F0-9]{24}$/);
assert.equal((await req("billing_attach_referral",{code:parentCode},second.access_token,secondDevice)).status,200);
assert.equal((await req("billing_attach_referral",{code:parentCode},second.access_token,secondDevice)).status,409);
let parentStatus=(await (await req("billing_status",{},ls.access_token,legalDevice)).json());assert.equal(parentStatus.referrals.members.length,1);assert.equal(parentStatus.referrals.members[0].state,"pending");
assert.equal(parentStatus.reminders[0].state,"sent");const deadline=parentStatus.reminders[0].deadline;
assert.equal((await req("billing_reminder_read",{deadline},second.access_token,secondDevice)).status,409);
assert.equal((await req("billing_reminder_read",{deadline},ls.access_token,legalDevice)).status,200);
assert.equal((await (await req("billing_status",{},ls.access_token,legalDevice)).json()).reminders[0].state,"read");
const receiver=(await call("/rest/v1/ly_auth_devices?id=eq."+m.device_id+"&select=id,session_id",undefined,key,"GET"))[0];assert.ok(receiver?.session_id);
for(const channel of ["mtn_momo","orange_money"]){
 await call("/rest/v1/ly_bill_beneficiary_device",{device_id:receiver.id,channel,session_id:receiver.session_id,destination:"699000001"});
 const quote=await req("billing_create_intent",{request_id:crypto.randomUUID(),cadence:"monthly",channel},second.access_token,secondDevice);assert.equal(quote.status,200);const pay=(await quote.json()).intent;assert.equal(pay.amount,1000);
 const nowAt=new Date();const occurred=new Date(Math.floor(nowAt.getTime()/1000)*1000).toISOString();const local=new Date(new Date(occurred).getTime()+3600000).toISOString().slice(0,19).replace("T"," ");
 const ref=channel==="mtn_momo"?"TESTMTN00001":"TESTOM000001";
 const sms=channel==="mtn_momo"?"Vous avez recu 1000 FCFA de Fixture (699000002) sur votre compte Mobile Money a "+local+". Financial transaction ID: "+ref:"Payment de 699000001 Fixture par 699000002 Fixture reussi. Informations detaillees: ID transaction: "+ref+", Montant transaction: 1000 FCFA";
 const declared=await req("billing_declare_credit",{intent_id:pay.id,reference:ref,payer:"699000002",occurred_at:occurred},second.access_token,secondDevice);assert.equal(declared.status,200);assert.equal((await declared.json()).status,"pending");
 const body={capture_source:"sms_receiver",channel,sender_origin_id:channel==="mtn_momo"?"MobileMoney":"OrangeMoney",sms,captured_at:occurred};
 assert.equal((await req("billing_capture_credit",body,second.access_token,secondDevice)).status,401);
 assert.equal((await req("billing_capture_credit",{...body,sender_origin_id:"FixtureWrongSender"},m.access_token,opDevice)).status,401);
 assert.equal((await req("billing_capture_credit",{...body,sms:sms+" OTP 123456"},m.access_token,opDevice)).status,401);
 const captured=await req("billing_capture_credit",body,m.access_token,opDevice);assert.equal(captured.status,200);assert.equal((await captured.json()).status,"confirmed");
 const replay=await req("billing_capture_credit",body,m.access_token,opDevice);assert.equal(replay.status,200);assert.equal((await replay.json()).status,"confirmed");
}
parentStatus=(await (await req("billing_status",{},ls.access_token,legalDevice)).json());assert.equal(parentStatus.referrals.qualified,1);assert.equal(parentStatus.referrals.members[0].state,"qualified");assert.equal(parentStatus.referrals.members[0].cadence,"monthly");assert.ok(!JSON.stringify(parentStatus.referrals).includes("699000002"));
const reviewBody={identifier:newCred.login_id};
assert.equal((await req("billing_referral_review",reviewBody,second.access_token,secondDevice)).status,401);
assert.equal((await req("billing_referral_review",reviewBody,op.access_token,opDevice)).status,401);
const reviewOk=await req("billing_referral_review",reviewBody,m.access_token,opDevice);assert.equal(reviewOk.status,200);const reviewJson=await reviewOk.json();assert.equal(reviewJson.state,"qualified");assert.deepEqual(reviewJson.reward_reviews,[]);assert.ok(!JSON.stringify(reviewJson).includes("699000002"));
console.log("LOYABLE_REFERRAL_REVIEW_ACL_PASS");
console.log("LOYABLE_N2_DUAL_CARRIER_PASS: local real Auth REST and synthetic MTN/Orange credit, denied client confirmation, referral qualification, inbox read and replay");

// Ensure the real identity provider still authorizes the isolated fixture after all bulk workloads.
assert.equal(typeof o08cPostBulkCheck,"function");await o08cPostBulkCheck();
