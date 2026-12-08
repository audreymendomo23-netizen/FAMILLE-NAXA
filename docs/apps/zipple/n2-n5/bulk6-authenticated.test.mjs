// Actual isolated Auth, Edge, PostgREST, not UI or production certification.
import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import {randomUUID as id} from "node:crypto";
const base=process.env.API_URL, dbUrl=process.env.DB_URL, service=process.env.SERVICE_ROLE_KEY;
assert.match(base??"",/^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
assert.ok(["127.0.0.1","localhost"].includes(new URL(dbUrl).hostname));
assert.ok(service);
const db=new pg.Pool({connectionString:dbUrl});
async function request(fn,action,body,token,guest=false){
 const res=await fetch(base+"/functions/v1/"+fn+"/"+action,{method:"POST",redirect:"error",signal:AbortSignal.timeout(20000),headers:{origin:"https://zipple.test","content-type":"application/json",...(token?{authorization:(guest?"Guest ":"Bearer ")+token}:{})},body:JSON.stringify({app_id:"ZIPPLE",...body})});
 return {status:res.status,body:await res.json()};
}
function good(x,label){assert.equal(x.status,200,label+" HTTP "+x.status+" "+(x.body.error??""));return x.body.data}
function denied(x,label){assert.equal(x.status,403,label)}
test("authenticated API role-context and QR access boundaries",async()=>{
 try{
 const org=id(),r=id(),s=id(),foreignOrg=id(),foreignSite=id();
 await db.query("insert into zp_organizations values($1,'Bulk6 fixture',true),($2,'Foreign fixture',true)",[org,foreignOrg]);
 await db.query("insert into zp_sites values($1,$2,'Restaurant fixture',true),($3,$2,'Snack fixture',true),($4,$5,'Foreign fixture',true)",[r,org,s,foreignSite,foreignOrg]);
 await db.query("insert into zp_subscription_periods(org_id,plan,cadence,starts_at,ends_at,source_ref) values($1,'PREMIUM','monthly',now()-interval '1 day',now()+interval '1 day',$2)",[org,id()]);
 async function account(role,sites){
  const member=id(),email=id()+"@example.test",login="zipple-"+id().slice(0,12),password="Fixture-"+id()+"-Aa9!";
  const response=await fetch(base+"/auth/v1/admin/users",{method:"POST",redirect:"error",signal:AbortSignal.timeout(20000),headers:{apikey:service,authorization:"Bearer "+service,"content-type":"application/json"},body:JSON.stringify({email,password,email_confirm:true})});
  assert.ok(response.ok,"local Auth user fixture");
  await db.query("insert into zp_members(id,org_id,auth_user_id,login_id,auth_alias,role_code) values($1,$2,$3,$4,$5,$6)",[member,org,(await response.json()).id,login,email,role]);
  for(const site of sites)await db.query("insert into zp_site_scopes values($1,$2,$3)",[member,org,site]);
  const auth=await request("zipple-n1","login",{identifier:login,password});
  assert.equal(auth.status,200,"real login "+role);assert.ok(auth.body.access_token);
  return {member,token:auth.body.access_token};
 }
 const owner=await account("promoteur",[r,s]);
 const call=(a,site,action,body={})=>request("zipple-business",action,{site_id:site,...body},a.token);
 good(await call(owner,r,"mode",{space:"restaurant",bar:true,delivery:true}),"restaurant mode");
 good(await call(owner,s,"mode",{space:"snack_bar",bar:false,delivery:false}),"snack mode");
 const date=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Douala",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()), period={from:date,to:date};
 // Normative 13 R + 8 S; Snack bar uses the existing snack station, NOT evidence of a distinct barmaid UI.
 const R=[["promoteur","promoteur"],["responsable","manager"],["serveur","staff","operation","server"],["caisse","staff","operation","cashier"],["cuisine","staff","station","kitchen"],["bar","staff","station","bar"],["livreur","staff","courier","courier"],["plonge","staff","specialist","plonge"],["securite","staff","specialist","security"],["stock","staff","specialist","stock"],["multi-site","promoteur","multi"],["comptable","staff","specialist","accountant"],["commercial","staff","specialist","sales"]];
 const S=[["promoteur","promoteur"],["responsable","manager"],["serveur","staff","operation","server"],["caisse","staff","operation","cashier"],["bar","staff","station","snack"],["securite","staff","specialist","security"],["stock","staff","specialist","stock"],["comptable","staff","specialist","accountant"]];
 assert.equal(R.length,13);assert.equal(S.length,8);
 for(const [space,site,other,cases] of [["restaurant",r,s,R],["snack_bar",s,r,S]]){
  for(const [name,role,kind,grant] of cases){
   const label=space+":"+name,a=await account(role,kind==="multi"?[r,s]:[site]);
   if(kind==="operation")good(await call(owner,site,"operational_grant",{member_id:a.member,role:grant,enabled:true}),label+" grant");
   if(kind==="station")good(await call(owner,site,"station_grant",{member_id:a.member,post:grant,enabled:true}),label+" grant");
   if(kind==="specialist")good(await call(owner,site,"specialist_grant",{member_id:a.member,role:grant,enabled:true}),label+" grant");
   if(kind==="courier")good(await call(owner,site,"connection_write",{operation:"courier_set",request_id:id(),payload:{member_id:a.member,enabled:true}}),label+" grant");
   const c=good(await call(a,site,"experience_context"),label);
   assert.equal(c.space,space,label);assert.equal(c.role,role,label);assert.equal(c.configured,true,label);assert.equal(c.business_access,true,label);
   if(kind==="operation"){assert.deepEqual(c.operation_roles,[grant],label);good(await call(a,site,"snapshot"),label)}
   if(kind==="station"){const v=good(await call(a,site,"station_snapshot"),label);assert.deepEqual(v.posts,[grant],label)}
   if(kind==="courier"){const v=good(await call(a,site,"connection_snapshot",{page:"missions"}),label);assert.equal(v.can_courier,true,label)}
   if(kind==="specialist"){
    const p=good(await call(a,site,"specialist_workspace"),label);assert.deepEqual(p.roles,[grant],label);
    if(grant==="accountant")good(await call(a,site,"accountant_workspace",period),label);
    if(grant==="sales")good(await call(a,site,"sales_workspace"),label);
    if(grant==="stock")good(await call(a,site,"specialist_count_snapshot"),label);
   }
   if(kind==="multi"){const p=good(await call(a,site,"experience_multisite",period),label);assert.deepEqual(p.sites.map(x=>x.id).sort(),[r,s].sort())}
   if(role!=="staff")good(await call(a,site,"snapshot"),label);
   denied(await call(a,foreignSite,"experience_context"),label+" foreign organization");
   if(kind!=="multi")denied(await call(a,other,"experience_context"),label+" other site");
   if(role==="staff"){denied(await call(a,site,"erp_snapshot"),label+" ERP owner boundary");denied(await call(a,site,"experience_multisite",period),label+" multisite")}
   if(space==="snack_bar"&&role==="staff")denied(await call(owner,site,"specialist_grant",{member_id:a.member,role:"sales",enabled:true}),label+" no snack sales");
   if(kind==="specialist"){
    good(await call(owner,site,"specialist_grant",{member_id:a.member,role:grant,enabled:false}),label+" revoke");
    const v=good(await call(a,site,"specialist_workspace"),label);assert.ok(!v.roles.includes(grant),label);
   }
   console.log("ZIPPLE_BULK6_API_CONTEXT_PASS "+label);
  }
 }
 for(const [site,label] of [[r,"restaurant"],[s,"snack_bar"]]){
  const t=good(await call(owner,site,"table_create",{label:"Bulk6 "+label}),label);
  good(await call(owner,site,"table_open",{table_id:t.id}),label);
  const open=await request("zipple-business","guest_open",{qr:t.qr});assert.equal(open.status,200,label);assert.ok(open.body.guest_token);
  good(await request("zipple-business","guest_menu",{},open.body.guest_token,true),label);
  assert.equal((await request("zipple-business","experience_context",{site_id:site},open.body.guest_token,true)).status,401,label);
  console.log("ZIPPLE_BULK6_API_QR_PASS "+label);
 }
 }finally{await db.end()}
});
