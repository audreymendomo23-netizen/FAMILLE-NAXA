// Disposable GoTrue fixture for native device qualification. No hosted endpoint or user data.
import assert from "node:assert/strict";
import {createServer} from "node:https";
import {readFile,writeFile} from "node:fs/promises";
import {createLoyableAuth} from "./adapter.mjs";
const url=process.env.API_URL,key=process.env.SERVICE_ROLE_KEY,anon=process.env.ANON_KEY;
assert.ok(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)&&key&&anon);
async function post(path,body){const r=await fetch(url+path,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify(body)});assert.ok(r.ok,path+" "+r.status);return r.json()}
async function member(role,login,name){const org=crypto.randomUUID(),id=crypto.randomUUID(),alias="ly-"+id+"@example.invalid",password="NativeFixture!"+crypto.randomUUID();const u=await post("/auth/v1/admin/users",{email:alias,password,email_confirm:true});await post("/rest/v1/ly_auth_orgs",{id:org,name});await post("/rest/v1/ly_auth_accounts",{id,org_id:org,auth_user_id:u.id,login_id:login,auth_alias:alias,display_name:name,role_code:role,password_change_required:false,discovery_completed:true,tour_completed:true,accepted_legal_documents:["terms:2026-11-v1","privacy:2026-11-v1"]});return {org,id,login,password}}
await post("/storage/v1/bucket",{id:"loyable-private-staging",name:"loyable-private-staging",public:false,file_size_limit:2097152,allowed_mime_types:["application/pdf","image/jpeg","image/png"]});
const operator=await member("support","LY-NATIVEOP","Native support fixture");await post("/rest/v1/ly_auth_operators",{account_id:operator.id});
const billOwner=await member("owner","LY-NATIVEBILL","Native billing fixture");
await post("/rest/v1/ly_bill_subscription",{org_id:billOwner.org,room_count:1,paid_rooms:1,valid_until:new Date(Date.now()+3600000).toISOString()});
const landlord=await member("owner","LY-NATIVEOW","Native owner fixture"),recovery=await member("owner","LY-NATIVEREC","Native recovery fixture"),site=crypto.randomUUID();
await post("/rest/v1/ly_auth_sites",{id:site,org_id:landlord.org,name:"Native fixture site"});
await post("/rest/v1/ly_bill_subscription",{org_id:landlord.org,room_count:1,paid_rooms:1,valid_until:new Date(Date.now()+3600000).toISOString()});
for(const kind of ["terms","privacy"])await post("/rest/v1/ly_auth_legal_documents",{kind,version:"2026-11-v1",locale:"fr",body:"Synthetic native fixture "+kind,approved:true});
const propertyOwner=await member("owner","LY-NATIVEPROP","Native property owner"),propertyTenant=await member("tenant","LY-NATIVEPT","Native property tenant"),propertySite=crypto.randomUUID(),propertyMembership=crypto.randomUUID();
await post("/rest/v1/ly_auth_sites",{id:propertySite,org_id:propertyOwner.org,name:"Native property site"});const emptySite=crypto.randomUUID();await post("/rest/v1/ly_auth_sites",{id:emptySite,org_id:propertyOwner.org,name:"Native empty site"});
await post("/rest/v1/ly_auth_personal_tenants",{account_id:propertyTenant.id,personal_org_id:propertyTenant.org});
await post("/rest/v1/ly_auth_tenant_memberships",{id:propertyMembership,tenant_id:propertyTenant.id,landlord_org_id:propertyOwner.org,site_id:propertySite,created_by:propertyOwner.id,state:"active"});
await post("/rest/v1/ly_bill_subscription",{org_id:propertyOwner.org,room_count:0,paid_rooms:0,valid_until:new Date(Date.now()+3600000).toISOString()});

// Dedicated service qualification accounts; never share the property/recovery fixtures.
const serviceOwner=await member("owner","LY-NATIVESVO","Native service owner"),serviceTenant=await member("tenant","LY-NATIVESVT","Native service tenant"),serviceAgent=await member("support","LY-NATIVESVA","Native support agent");
const serviceSite=crypto.randomUUID(),serviceUnit=crypto.randomUUID(),serviceMembership=crypto.randomUUID(),serviceLease=crypto.randomUUID(),serviceStaffId=crypto.randomUUID(),serviceStaffPassword="ServiceFixture!"+crypto.randomUUID(),serviceStaffAlias="ly-"+serviceStaffId+"@example.invalid";
await post("/rest/v1/ly_auth_operators",{account_id:serviceAgent.id});
await post("/rest/v1/ly_auth_sites",{id:serviceSite,org_id:serviceOwner.org,name:"Native service site"});
await post("/rest/v1/ly_auth_personal_tenants",{account_id:serviceTenant.id,personal_org_id:serviceTenant.org});
await post("/rest/v1/ly_auth_tenant_memberships",{id:serviceMembership,tenant_id:serviceTenant.id,landlord_org_id:serviceOwner.org,site_id:serviceSite,created_by:serviceOwner.id,state:"active"});
await post("/rest/v1/ly_bill_subscription",{org_id:serviceOwner.org,room_count:1,paid_rooms:1,valid_until:new Date(Date.now()+3600000).toISOString()});
await post("/rest/v1/ly_property_unit",{id:serviceUnit,org_id:serviceOwner.org,site_id:serviceSite,label:"Native service unit"});
await post("/rest/v1/ly_property_lease",{id:serviceLease,org_id:serviceOwner.org,unit_id:serviceUnit,membership_id:serviceMembership,starts_on:new Date(Date.now()-86400000*30).toISOString().slice(0,10),ends_on:new Date(Date.now()+86400000*365).toISOString().slice(0,10),monthly_rent:50000});
const serviceStaffUser=await post("/auth/v1/admin/users",{email:serviceStaffAlias,password:serviceStaffPassword,email_confirm:true});
await post("/rest/v1/ly_auth_accounts",{id:serviceStaffId,org_id:serviceOwner.org,auth_user_id:serviceStaffUser.id,login_id:"LY-NATIVESVC",auth_alias:serviceStaffAlias,display_name:"Native service concierge",role_code:"concierge",password_change_required:false,discovery_completed:true,tour_completed:true,accepted_legal_documents:["terms:2026-11-v1","privacy:2026-11-v1"]});
await post("/rest/v1/ly_auth_scopes",{account_id:serviceStaffId,org_id:serviceOwner.org,site_id:serviceSite});
// Independent recovery case: no writes to the long property journey's fixture.
const propertyRecovery=await member("owner","LY-NATIVEREP","Native mutation recovery fixture"),recoverySite=crypto.randomUUID();
await post("/rest/v1/ly_auth_sites",{id:recoverySite,org_id:propertyRecovery.org,name:"Recovery site"});
await post("/rest/v1/ly_bill_subscription",{org_id:propertyRecovery.org,room_count:0,paid_rooms:0,valid_until:new Date(Date.now()+3600000).toISOString()});
const recoveryFaults=new Map();
// Dedicated dashboard owner prevents cross-journey account/device mutation.
const dashboardOwner=await member("owner","LY-NATIVEDASH","Native dashboard owner fixture"),dashboardSite=crypto.randomUUID();
await post("/rest/v1/ly_auth_sites",{id:dashboardSite,org_id:dashboardOwner.org,name:"Native dashboard site"});
await post("/rest/v1/ly_bill_subscription",{org_id:dashboardOwner.org,room_count:1,paid_rooms:1,valid_until:new Date(Date.now()+3600000).toISOString()});
const architectureOwner=await member("owner","LY-NATIVEARC","Native architecture fixture"),arcSite=crypto.randomUUID(),arcOther=crypto.randomUUID();
await post("/rest/v1/ly_auth_sites",[{id:arcSite,org_id:architectureOwner.org,name:"ARC site"},{id:arcOther,org_id:architectureOwner.org,name:"ARC private site"}]);
await post("/rest/v1/ly_bill_subscription",{org_id:architectureOwner.org,room_count:0,paid_rooms:0,valid_until:new Date(Date.now()+3600000).toISOString()});
await post("/rest/v1/ly_architecture",{org_id:architectureOwner.org,premium_entitled:true,multisite:true,multi_associate:true,multi_owner:true});
async function staff(role,login,name){const id=crypto.randomUUID(),alias="ly-"+id+"@example.invalid",password="ArcNative!"+crypto.randomUUID(),u=await post("/auth/v1/admin/users",{email:alias,password,email_confirm:true});await post("/rest/v1/ly_auth_accounts",{id,org_id:architectureOwner.org,auth_user_id:u.id,login_id:login,auth_alias:alias,display_name:name,role_code:role,password_change_required:false,discovery_completed:true,tour_completed:true,accepted_legal_documents:["terms:2026-11-v1","privacy:2026-11-v1"]});await post("/rest/v1/ly_auth_scopes",{account_id:id,org_id:architectureOwner.org,site_id:arcSite});return {id,login,password}}
const arcManager=await staff("manager","LY-NATIVEARM","Native manager"),arcAssociate=await staff("associate","LY-NATIVEASC","Native associate");
// A public listing and a deliberately unpublished image exist only in the disposable emulator fixture.
const marketFixture=crypto.randomUUID(),marketPhoto=crypto.randomUUID(),marketUnpublished=crypto.randomUUID();
await post("/rest/v1/ly_n5_listing",{id:marketFixture,org_id:landlord.org,actor:landlord.id,title:"Maison témoin LOYABLE",description:"Annonce et photo synthétiques de qualification.",city:"Douala",neighborhood:"Bonapriso",property_type:"Maison",rent:95000,partner:false,state:"published",duration_days:1,expires_at:new Date(Date.now()+3600000).toISOString()});
const marketPng="\\x"+Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAKAAAABgCAIAAAAVRe7OAAACG0lEQVR4nO3aMUoDQRhA4Y3kBLmFlZdIJ8RTqGCRSgieIAhWFoLaegEFOxsPYGXhLTyDRSAsMZGV7O7/z9v3yhDY2XxMMjPZ0fzpozJuB9EDsG4TGJ7A8ASGJzA8geEJDE9geALDExiewPAEhicwPIHhCQxPYHgCwxsE8OPtMnoIYY3Yj+xs0J7Or6JGEhUZeNfEHRQzE7jJd/JAmGnA//25xTNzgPdZSYGZIcCtrJORzMUDt74FgjEXDNzp7hbDXCRwbwcXAObygPs/liqauSTg2BPHQpnLAM5zmFwcc3bgPLQblSKdGjit7rr8zMHA19Ptr09m2Wnrfb9sZ1689TyQLY2jB7BZWbSrVmPexRxbIuASaevlZM7yREfpuusms2Wqe4mfwak+jrZa3VSGJVjkIiv/IrmVYpljgAdCWy+KOQB4gLrr+mfuFXjItPX6ZO4JWNrf9cOc9CSLUYaTrCz7YOsogeEJDE9gePFHlX93/PDV8J2vZ4eA67aeMxiewPAEhicwPIHhCQwv+zZpn54vL5q87eTmruuRBOYMhicwPIHhCQxv/P55H3n96Xnk1Tsu+LOtqsoZjE9geNn3wVF/xiX/E7B5zmB4AsMTGJ7A8ASGJzA8geEJDE9geALDExiewPAEhicwPIHhCQxPYHijo8VZ9Bisw5zB8ASGJzA8geEJDE9geALDExiewPAEhicwPIHhCQxPYHg/3MeKzOHLp7oAAAAASUVORK5CYII=","base64").toString("hex");
await post("/rest/v1/ly_n6_media",[{id:marketPhoto,org_id:landlord.org,object_id:marketFixture,kind:"listing_photo",actor:landlord.id,mime:"image/png",bytes:marketPng,published:true},{id:marketUnpublished,org_id:landlord.org,object_id:marketFixture,kind:"listing_photo",actor:landlord.id,mime:"image/png",bytes:marketPng,published:false}]);
const handler=createLoyableAuth({url,anonKey:anon,serviceKey:key,diagnostic:s=>console.log("NATIVE_AUTH_STAGE",s)});
const server=createServer({key:await readFile(process.env.LOYABLE_TEST_TLS_KEY),cert:await readFile(process.env.LOYABLE_TEST_TLS_CERT)},async(req,res)=>{
 try{if(req.url==="/ready"&&req.method==="GET"){res.end("ready");return}if(req.url!=="/auth"||req.method!=="POST"){res.statusCode=404;res.end();return}
  const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>3*1024*1024)throw Error();chunks.push(chunk)}
  const raw=Buffer.concat(chunks);let action="invalid",operation="",payload={};
  try{const body=JSON.parse(raw.toString("utf8"));const candidate=body.action;operation=body.operation;payload=body.input??{};action=["operator_mfa_setup","operator_mfa_verify","provision_owner","billing_referral_review","property_workspace","login","list_recovery_requests","complete_recovery"].includes(candidate)?candidate:"other"}catch{}
  const token=req.headers.authorization??"";
  const fault=recoveryFaults.get(token);
  if(action==="property_workspace"&&operation==="list"&&fault?.reads>0){
   fault.reads--;console.log("LOYABLE_RECOVERY_FIXTURE_READ_503");res.statusCode=503;res.end("{}");return;
  }
  const recoveryWrite=action==="property_workspace"&&operation==="create_unit"&&payload.site_id===recoverySite&&payload.label==="Studio reprise CI"&&typeof payload.event_id==="string"&&token.length>0;
  if(recoveryWrite&&fault&&fault.id!==payload.event_id){console.log("LOYABLE_RECOVERY_FIXTURE_EVENT_CHANGED");res.statusCode=409;res.end("{}");return;}
  if(recoveryWrite&&!fault)await new Promise(resolve=>setTimeout(resolve,650));
  const response=await handler(new Request("https://localhost:4444/auth",{method:"POST",headers:req.headers,body:raw}));
  if(recoveryWrite&&response.ok&&(await response.clone().json()).ok===true){
   if(!fault){
    recoveryFaults.set(token,{id:payload.event_id,reads:0,replayed:false});
    console.log("LOYABLE_RECOVERY_FIXTURE_COMMITTED_RESPONSE_503");
    res.statusCode=503;res.end("{}");return;
   }
   if(!fault.replayed){fault.replayed=true;fault.reads=2;console.log("LOYABLE_RECOVERY_FIXTURE_SAME_EVENT_REPLAY");}
  }
  const allowedOps=["list","create_unit","create_lease","create_due","confirm_payment","owner_profile_get","bulk_list","declare_rent"];
  const readKind=action==="property_workspace"?(allowedOps.includes(operation)?operation:"other-property"):"";
  console.log("NATIVE_AUTH_RESULT",action,response.status,readKind);res.statusCode=response.status;for(const [k,v] of response.headers)res.setHeader(k,v);res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.statusCode=400;res.end()}
});
await new Promise((ok,fail)=>{server.once("error",fail);server.listen(4444,"127.0.0.1",ok)});
await writeFile(process.env.LOYABLE_NATIVE_FIXTURE,JSON.stringify({anon,market:{listing:marketFixture,photo:marketPhoto,unpublished:marketUnpublished},dashboardOwner,architecture:{owner:architectureOwner,manager:arcManager,associate:arcAssociate,site:arcSite,other:arcOther},services:{owner:serviceOwner,tenant:serviceTenant,agent:serviceAgent,staff:{id:serviceStaffId,login:"LY-NATIVESVC",password:serviceStaffPassword},lease:serviceLease},propertyRecovery:{login:propertyRecovery.login,password:propertyRecovery.password,site:recoverySite},property:{login:propertyOwner.login,password:propertyOwner.password,site:propertySite,emptySite,membership:propertyMembership,tenantLogin:propertyTenant.login,tenantPassword:propertyTenant.password},billing:{login:billOwner.login,password:billOwner.password},operator:{login:operator.login,password:operator.password},landlord:{login:landlord.login,password:landlord.password},recovery:{login:recovery.login,password:recovery.password}}),{mode:0o600});
console.log("LOYABLE_NATIVE_FIXTURE_READY");
