// Bulk 6 P2: six independent local Auth/Edge/SQL journeys; no real funds.
import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import {randomUUID as id} from "node:crypto";
const base=process.env.API_URL,dbUrl=process.env.DB_URL,service=process.env.SERVICE_ROLE_KEY;
assert.match(base??"",/^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
assert.ok(["127.0.0.1","localhost"].includes(new URL(dbUrl).hostname));assert.ok(service);
const db=new pg.Pool({connectionString:dbUrl});
async function request(fn,action,body,token,guest=false){
 const res=await fetch(base+"/functions/v1/"+fn+"/"+action,{method:"POST",redirect:"error",signal:AbortSignal.timeout(20000),headers:{origin:"https://zipple.test","content-type":"application/json",...(token?{authorization:(guest?"Guest ":"Bearer ")+token}:{})},body:JSON.stringify({app_id:"ZIPPLE",...body})});
 return {status:res.status,body:await res.json()};
}
function ok(x,label){assert.equal(x.status,200,label+" HTTP "+x.status+" "+(x.body.error??""));return x.body.data}
function refused(x,label,status=403){assert.equal(x.status,status,label+" "+(x.body.error??""))}
const scalar=async(sql,args)=>(await db.query(sql,args)).rows[0].v;
async function fixture(space){
 const org=id(),site=id(),foreignOrg=id(),foreignSite=id();
 await db.query("insert into zp_organizations(id,name) values($1,'P2 fixture'),($2,'Foreign fixture')",[org,foreignOrg]);
 await db.query("insert into zp_sites(id,org_id,name) values($1,$2,'P2 site'),($3,$4,'Foreign site')",[site,org,foreignSite,foreignOrg]);
 await db.query("insert into zp_subscription_periods(org_id,plan,cadence,starts_at,ends_at,source_ref) values($1,'PREMIUM','monthly',now()-interval '1 day',now()+interval '1 day',$2)",[org,id()]);
 async function account(role){
  const member=id(),email=id()+"@example.test",login="zipple-"+id().slice(0,12),password="Fixture-"+id()+"-Aa9!";
  const response=await fetch(base+"/auth/v1/admin/users",{method:"POST",redirect:"error",signal:AbortSignal.timeout(20000),headers:{apikey:service,authorization:"Bearer "+service,"content-type":"application/json"},body:JSON.stringify({email,password,email_confirm:true})});
  assert.ok(response.ok,"local Auth fixture");
  await db.query("insert into zp_members(id,org_id,auth_user_id,login_id,auth_alias,role_code) values($1,$2,$3,$4,$5,$6)",[member,org,(await response.json()).id,login,email,role]);
  await db.query("insert into zp_site_scopes(member_id,org_id,site_id) values($1,$2,$3)",[member,org,site]);
  const auth=await request("zipple-n1","login",{identifier:login,password});
  assert.equal(auth.status,200,"real login");assert.ok(auth.body.access_token);
  return auth.body.access_token;
 }
 const owner=await account("promoteur"),staff=await account("staff");
 const pro=(action,body={},token=owner,scope=site)=>request("zipple-business",action,{site_id:scope,...body},token);
 ok(await pro("mode",{space,bar:space==="restaurant",delivery:false}),"mode");
 const item=ok(await pro("menu_add",{name:"P2 meal",post:space==="restaurant"?"kitchen":"snack",price_xaf:1500,qty:20}),"menu");
 const table=ok(await pro("table_create",{label:"P2 table"}),"table");
 const session=ok(await pro("table_open",{table_id:table.id}),"open table");
 const cash=ok(await pro("cash_open",{opening_xaf:0}),"open cash");
 const guest=async()=>{const x=await request("zipple-business","guest_open",{qr:table.qr});assert.equal(x.status,200,"guest open");assert.ok(x.body.guest_token);return x.body.guest_token};
 const guestCall=(token,action,body={})=>request("zipple-business",action,body,token,true);
 return {site,foreignSite,item,session,cash,staff,pro,guest,guestCall};
}
for(const space of ["restaurant","snack_bar"])for(const mode of ["M1","M2","M3"])test(space+" "+mode+" — admission, isolation, stock, settlement and replay",async()=>{
 const {site,foreignSite,item,session,cash,staff,pro,guest,guestCall:g}=await fixture(space);
 const scope={table_session_id:session};
 const a=await guest(),b=await guest(),c=await guest();
 const order=(token,request_id=id(),site_id=site)=>g(token,"guest_order_create",{site_id,channel:"table",table_session_id:session,request_id,lines:[{item_id:item,qty:1}]});
 refused(await pro("collaboration_activate",scope,staff),"ungranted activation");
 ok(await pro("collaboration_activate",scope),"activation");
 const admission=async token=>ok(await g(token,"guest_collaboration_admission"),"admission");
 const aa=await admission(a),bb=await admission(b);assert.notEqual(aa.challenge,bb.challenge);
 assert.equal(aa.approved,false);assert.equal((await admission(a)).challenge,aa.challenge);
 refused(await order(a),"unapproved order");
 refused(await g(c,"guest_collaboration_bill"),"unapproved bill");
 refused(await pro("collaboration_approve",{...scope,challenge:aa.challenge},staff),"ungranted approval");
 ok(await pro("collaboration_approve",{...scope,challenge:aa.challenge}),"approve A");
 ok(await pro("collaboration_approve",{...scope,challenge:bb.challenge}),"approve B");
 refused(await order(a),"mode not selected");
 const chosen=ok(await g(a,"guest_collaboration_select",{mode}),"select mode");
 assert.equal(chosen.mode,mode);assert.equal(chosen.organizer,mode==="M3");
 const second=ok(await g(b,"guest_collaboration_select",{mode:mode==="M1"?"M2":"M1"}),"immutable mode");
 assert.equal(second.mode,mode);assert.equal(second.can_order,mode!=="M3");
 if(mode==="M3")refused(await order(b),"non organizer order");
 refused(await order(a,id(),foreignSite),"cross-site order");
 const key=id(),duplicates=await Promise.all([order(a,key),order(a,key)]);
 const first=ok(duplicates[0],"first order"),retry=ok(duplicates[1],"same request replay");
 assert.equal(first.id,retry.id,"same id after concurrent submission");
 const other=ok(await order(mode==="M3"?a:b),"second order");
 assert.notEqual(first.id,other.id);
 assert.equal(Number(await scalar("select count(*) v from zp_orders where table_session_id=$1",[session])),2);
 assert.equal(Number(await scalar("select available_qty v from zp_menu_items where id=$1",[item])),18);
 for(const o of [first,other])for(const next of ["preparing","ready","served"])ok(await pro("line_advance",{order_id:o.id,item_id:item,next}),"advance "+next);
 assert.equal(ok(await g(a,"guest_receipt",{order_id:first.id}),"unpaid receipt").available,false);
 if(mode!=="M3")refused(await g(a,"guest_receipt",{order_id:other.id}),"foreign receipt");
 const bill=ok(await g(a,"guest_collaboration_bill"),"bill");
 assert.equal(Number(bill.paid_count),0);assert.equal(Number(bill.ordered_total_xaf),mode==="M2"?1500:3000);
 const collect={...scope,cash_id:cash,request_id:id(),method:"cash",amount_xaf:3000,reference:null,order_ids:[first.id,other.id].sort()};
 refused(await pro("collaboration_bill",scope,staff),"ungranted bill");
 const individual={cash_id:cash,order_id:first.id,request_id:id(),method:"cash",amount_xaf:1500,reference:null};
 if(mode==="M2"){
  refused(await pro("collaboration_collect",collect),"M2 group blocked",409);
  ok(await pro("cash_record",individual),"individual settlement");
  assert.equal(Number(ok(await g(b,"guest_collaboration_bill"),"B unpaid").paid_count),0);
  ok(await pro("cash_record",{...individual,order_id:other.id,request_id:id()}),"second settlement");
 }else{
  refused(await pro("cash_record",individual),"common settlement mandatory");
  const quote=ok(await pro("collaboration_bill",scope),"cash quote");
  assert.equal(quote.group_ready,true);assert.equal(Number(quote.group_due_xaf),3000);
  assert.equal(ok(await pro("collaboration_collection_status",{request_id:collect.request_id}),"unknown").status,"unknown");
  ok(await pro("collaboration_intent_prepare",collect),"durable payment intent");
  const competing={...collect,request_id:id()};
  const conflict=await pro("collaboration_intent_prepare",competing);refused(conflict,"second unresolved intent",409);assert.equal(conflict.body.error,"COLLABORATION_REVIEW_REQUIRED");
  for(const candidate of [competing,collect]){
   const legacy=await pro("group_pay",candidate);refused(legacy,"legacy group path cannot bypass durable intent",409);assert.equal(legacy.body.error,"COLLABORATION_REVIEW_REQUIRED");
  }
  assert.equal(Number(await scalar("select count(*) v from zp_cash_receipts where order_id=any($1::uuid[])",[[first.id,other.id]])),0,"no money written by rejected legacy group");
  const group=ok(await pro("collaboration_intent_resume",{request_id:collect.request_id}),"resume settlement");
  assert.equal(ok(await pro("collaboration_collect",collect),"idempotent settlement"),group);
  const status=ok(await pro("collaboration_collection_status",{request_id:collect.request_id}),"confirmed settlement");
  assert.equal(status.status,"confirmed");assert.equal(status.group_id,group);assert.equal(Number(status.amount_xaf),3000);
  refused(await pro("collaboration_collect",competing),"second collection with distinct request",409);
 }
 assert.equal(Number(await scalar("select count(*) v from zp_cash_receipts where order_id=any($1::uuid[])",[[first.id,other.id]])),2);
 assert.equal(Number(await scalar("select coalesce(sum(amount_xaf),0) v from zp_cash_receipts where order_id=any($1::uuid[])",[[first.id,other.id]])),3000);
 assert.equal(ok(await g(a,"guest_receipt",{order_id:first.id}),"confirmed receipt").available,true);
 const bv=ok(await g(b,"guest_collaboration_bill"),"B final bill");
 if(mode==="M3"){assert.equal(bv.ordered_total_xaf,null);assert.deepEqual(bv.own_orders,[]);assert.deepEqual(bv.groups,[])}
 else if(mode==="M2")assert.equal(Number(bv.ordered_total_xaf),1500);
 assert.equal(Number(await scalar("select available_qty v from zp_menu_items where id=$1",[item])),18);
 // Revocation of an admitted guest without a purchase is exercised separately.
 const cc=await admission(c);ok(await pro("collaboration_approve",{...scope,challenge:cc.challenge}),"approve C");
 ok(await pro("collaboration_revoke",{...scope,guest_id:cc.participant_reference,reason:"Fixture revoked"}),"revoke C");
 refused(await g(c,"guest_collaboration_bill"),"revoked bill");refused(await order(c),"revoked order");
 console.log("ZIPPLE_BULK6_COLLAB_PASS "+space+" "+mode);
});
test.after(async()=>{await db.end()});
