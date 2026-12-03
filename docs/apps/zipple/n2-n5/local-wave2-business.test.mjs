import test,{after} from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import {randomUUID as id} from "node:crypto";
const base=process.env.API_URL,dbUrl=process.env.DB_URL,service=process.env.SERVICE_ROLE_KEY;
assert.match(base??"",/^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
assert.ok(["127.0.0.1","localhost"].includes(new URL(dbUrl).hostname));
const db=new pg.Pool({connectionString:dbUrl});
after(()=>db.end());
const scalar=async(sql,args=[])=>Object.values((await db.query(sql,args)).rows[0]??{})[0];
async function call(fn,action,body,token){
 const response=await fetch(base+"/functions/v1/"+fn+"/"+action,{method:"POST",redirect:"error",signal:AbortSignal.timeout(20000),headers:{origin:"https://zipple.test","content-type":"application/json",...(token?{authorization:"Bearer "+token}:{})},body:JSON.stringify({app_id:"ZIPPLE",...body})});
 return {status:response.status,body:await response.json()};
}
async function fixture(){
 const org=id(),site=id(),member=id(),login="qa-"+id(),email=id()+"@example.test",password="Fixture-"+id()+"-Aa9!";
 const created=await fetch(base+"/auth/v1/admin/users",{method:"POST",headers:{apikey:service,authorization:"Bearer "+service,"content-type":"application/json"},body:JSON.stringify({email,password,email_confirm:true})});assert.ok(created.ok,"local Auth fixture");
 const user=(await created.json()).id;
 await db.query("insert into zp_organizations values($1,'QA wave 2',true)",[org]);
 await db.query("insert into zp_members(id,org_id,auth_user_id,login_id,auth_alias,role_code) values($1,$2,$3,$4,$5,'promoteur')",[member,org,user,login,email]);
 await db.query("insert into zp_sites values($1,$2,'QA restaurant',true)",[site,org]);await db.query("insert into zp_site_scopes values($1,$2,$3)",[member,org,site]);
 const auth=await call("zipple-n1","login",{identifier:login,password});assert.equal(auth.status,200);
 const b=(action,body={})=>call("zipple-business",action,{site_id:site,...body},auth.body.access_token);
 const ok=async(action,body={})=>{const response=await b(action,body);assert.equal(response.status,200,action+" "+String(response.body.error??""));return response.body.data};
 const premium=await ok("quote",{plan:"PREMIUM",cadence:"monthly",provider:"mtn_momo",request_id:id()});
 await scalar("select zp_confirm_subscription($1,'mtn_momo',$2,18000,'XAF')",[premium.id,id()]);
 await ok("mode",{space:"restaurant",bar:true,delivery:false});
 const makeOrder=async()=>{const item=await ok("menu_add",{name:"QA plat "+id(),post:"kitchen",price_xaf:500,qty:3});const order=await ok("order_create",{channel:"counter",request_id:id(),lines:[{item_id:item,qty:1}]});return {item,order:order.id}};
 return {org,site,member,b,ok,makeOrder};
}
async function denied(b,action,body,code){const r=await b(action,body);assert.equal(r.status,409,action);assert.equal(r.body.error,code)}
test("B3-016 FEFO then FIFO, actual production trace and concurrent shortage",async()=>{
 const {ok,b}=await fixture();
 const ingredient=await ok("ingredient_add",{name:"Matière FEFO",sku:"QA-FEFO",unit:"kg",reorder_milli:0,supplier_whatsapp:""});
 const date=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10);
 const receive=async(label,qty,cost,expires)=>ok("lot_receive",{ingredient_id:ingredient,request_id:id(),label,supplier:"Fournisseur QA",qty_milli:qty,cost_xaf:cost,expires_on:expires});
 const later=await receive("LOT-TARDIF",1000,800,date(30)),early=await receive("LOT-PROCHE",1000,400,date(10)),fifo=await receive("LOT-SANS-DATE-1",1000,900,null),fifo2=await receive("LOT-SANS-DATE-2",1000,1000,null);
 const item=await ok("menu_add",{name:"Plat FEFO",post:"kitchen",price_xaf:2000,qty:0});
 await ok("recipe_define",{item_id:item,components:[{ingredient_id:ingredient,qty_milli:1000}]});
 const first=await ok("produce",{item_id:item,request_id:id(),servings:2});
 const rows=(await db.query("select lot_id,qty_milli,cost_xaf from zp_production_consumption where batch_id=$1",[first.id])).rows;
 assert.deepEqual(rows.map(x=>x.lot_id).sort(),[early,later].sort());assert.equal(Number(first.cost_xaf),1200);
 const second=await ok("produce",{item_id:item,request_id:id(),servings:1});assert.equal(await scalar("select lot_id from zp_production_consumption where batch_id=$1",[second.id]),fifo);
 const concurrent=await Promise.all([b("produce",{item_id:item,request_id:id(),servings:1}),b("produce",{item_id:item,request_id:id(),servings:1})]);
 assert.equal(concurrent.filter(x=>x.status===200).length,1);assert.equal(concurrent.filter(x=>x.status===409).length,1);
 const success=concurrent.find(x=>x.status===200).body.data;
 assert.equal(await scalar("select lot_id from zp_production_consumption where batch_id=$1",[success.id]),fifo2);
 assert.equal(Number(await scalar("select sum(remaining_milli) from zp_ingredient_lots where ingredient_id=$1",[ingredient])),0);
 assert.equal(Number(await scalar("select sum(cost_xaf) from zp_production_consumption where lot_id=any($1::uuid[])",[[early,later,fifo,fifo2]])),3100);
 console.log("ZIPPLE_QA_CASE_PARTIAL B3-016 FEFO_FIFO_TRACE_CONCURRENCY_PASS");
});
test("B3-019 concurrent physical counts, losses and idempotent replay",async()=>{
 const {ok,b}=await fixture();
 const ingredient=await ok("ingredient_add",{name:"Matière comptage",sku:"QA-COUNT",unit:"kg",reorder_milli:0,supplier_whatsapp:""});
 const receive=label=>ok("lot_receive",{ingredient_id:ingredient,request_id:id(),label,supplier:"Fournisseur QA",qty_milli:1000,cost_xaf:500,expires_on:null});
 const first=await receive("QA-COUNT-1"),second=await receive("QA-COUNT-2");
 const payload={lot_id:first,request_id:id(),expected_milli:1000,counted_milli:600,reason:"Perte constatée"};
 const replies=await Promise.all([b("count_lot",payload),b("count_lot",{...payload,request_id:id(),counted_milli:800})]);
 assert.deepEqual(replies.map(x=>x.status).sort(),[200,409]);const winner=replies.findIndex(x=>x.status===200);const recorded=replies[winner].body.data;
 assert.equal(replies[1-winner].body.error,"STALE_INVENTORY_COUNT");
 const actual=winner===0?600:800;
 assert.equal(Number(await scalar("select remaining_milli from zp_ingredient_lots where id=$1",[first])),actual);
 assert.equal(Number(await scalar("select loss_cost from zp_inventory_counts where id=$1",[recorded])),(1000-actual)/2);
 // Reuse the successful persisted request, without fabricating a second key.
 const requestId=await scalar("select request_id from zp_inventory_counts where id=$1",[recorded]);
 assert.equal(await ok("count_lot",{...payload,request_id:requestId,counted_milli:actual}),recorded);
 await ok("count_lot",{lot_id:second,request_id:id(),expected_milli:1000,counted_milli:0,reason:"Lot détruit"});
 assert.equal(Number(await scalar("select remaining_cost from zp_ingredient_lots where id=$1",[second])),0);
 assert.equal(Number(await scalar("select count(*) from zp_inventory_counts where lot_id=any($1::uuid[])",[[first,second]])),2);
 console.log("ZIPPLE_QA_CASE_PARTIAL B3-019 COUNT_CONFLICT_LOSS_PASS");
});

async function actor(org,site,role){
 const member=id(),login="qa-"+id(),email=id()+"@example.test",password="Fixture-"+id()+"-Aa9!";
 const created=await fetch(base+"/auth/v1/admin/users",{method:"POST",headers:{apikey:service,authorization:"Bearer "+service,"content-type":"application/json"},body:JSON.stringify({email,password,email_confirm:true})});assert.ok(created.ok);
 await db.query("insert into zp_members(id,org_id,auth_user_id,login_id,auth_alias,role_code) values($1,$2,$3,$4,$5,$6)",[member,org,(await created.json()).id,login,email,role]);
 await db.query("insert into zp_site_scopes values($1,$2,$3)",[member,org,site]);
 const auth=await call("zipple-n1","login",{identifier:login,password});assert.equal(auth.status,200);
 const b=(action,body={})=>call("zipple-business",action,{site_id:site,...body},auth.body.access_token);
 const ok=async(action,body={})=>{const res=await b(action,body);assert.equal(res.status,200,action+" "+String(res.body.error??""));return res.body.data};
 return {member,b,ok};
}

test("B4-017 owner-only delivery draft changes and courier scope",async()=>{
 const {org,site,member,b,ok}=await fixture();const manager=await actor(org,site,"manager");
 const write=(operation,payload,request_id=id())=>({operation,payload,request_id});
 const zone=write("zone_save",{label:"QA zone",instructions:"Secteur de test",fee_xaf:500,enabled:true});
 assert.equal((await manager.b("connection_write",zone)).status,403);
 const initial=await ok("connection_write",zone);assert.equal((await ok("connection_write",zone)).id,initial.id);
 const updated=await ok("connection_write",write("zone_save",{...zone.payload,fee_xaf:750,enabled:false}));assert.equal(updated.id,initial.id);
 await ok("connection_write",write("courier_set",{member_id:member,enabled:true}));
 await ok("connection_write",write("courier_set",{member_id:member,enabled:false}));
 assert.equal((await b("connection_write",write("courier_set",{member_id:id(),enabled:true}))).status,403);
 const snapshot=await ok("connection_snapshot",{page:"delivery"});assert.equal(snapshot.service_active,false);
 assert.equal(snapshot.zones.length,1);assert.equal(snapshot.zones[0].fee_xaf,750);assert.equal(snapshot.zones[0].active,false);
 assert.equal(snapshot.members.find(x=>x.id===member).enabled,false);
 assert.equal(await scalar("select delivery_enabled from zp_site_modes where site_id=$1",[site]),false);
 console.log("ZIPPLE_QA_CASE_PARTIAL B4-017 DELIVERY_DRAFT_SCOPE_PASS");
});


test("B4-020 B4-022 B4-023 rehearsal fee, scoped courier transitions and immutable history",async()=>{
 const {org,site,b,ok}=await fixture();const courier=await actor(org,site,"staff"),other=await actor(org,site,"staff");const write=(operation,payload,request_id=id())=>({operation,payload,request_id});
 const zone=await ok("connection_write",write("zone_save",{label:"QA mission zone",instructions:"Secteur test",fee_xaf:500,enabled:true}));await ok("connection_write",write("courier_set",{member_id:courier.member,enabled:true}));await ok("connection_write",write("courier_set",{member_id:other.member,enabled:true}));
 const request=write("mission_create",{zone_id:zone.id,reference:"QA-"+id(),subtotal_xaf:2500,fee_xaf:500});assert.equal((await courier.b("connection_write",request)).status,403);assert.notEqual((await b("connection_write",write("mission_create",{...request.payload,fee_xaf:1}))).status,200);
 const mission=await ok("connection_write",request);assert.equal((await ok("connection_write",request)).id,mission.id);
 const initial=(await ok("connection_snapshot",{page:"missions"})).missions.find(x=>x.id===mission.id);assert.equal(Number(initial.total_xaf),3000);assert.equal(initial.state,"draft");
 const assign=write("mission_assign",{mission_id:mission.id,courier_id:courier.member});assert.notEqual((await b("connection_write",assign)).status,200,"not ready");
 for(const next of ["preparing","ready"]){const op=write("mission_prepare",{mission_id:mission.id,next});await ok("connection_write",op);assert.equal((await ok("connection_write",op)).id,mission.id)}
 assert.equal((await courier.ok("connection_snapshot",{page:"missions"})).offers.some(x=>x.id===mission.id),true);assert.equal((await other.ok("connection_snapshot",{page:"missions"})).offers.some(x=>x.id===mission.id),true);
 await ok("connection_write",assign);assert.equal((await other.ok("connection_snapshot",{page:"missions"})).offers.length,0);assert.notEqual((await b("connection_write",write("courier_set",{member_id:courier.member,enabled:false}))).status,200,"open mission blocks revocation");
 assert.equal((await other.ok("connection_snapshot",{page:"missions"})).missions.length,0);assert.equal((await courier.ok("connection_snapshot",{page:"missions"})).missions[0].mine,true);
 assert.equal((await other.b("connection_write",write("mission_step",{mission_id:mission.id,next:"accepted"}))).status,403);assert.notEqual((await courier.b("connection_write",write("mission_step",{mission_id:mission.id,next:"en_route"}))).status,200);
 for(const next of ["accepted","picked_up","en_route","handed_over"]){const op=write("mission_step",{mission_id:mission.id,next});assert.equal((await courier.ok("connection_write",op)).id,mission.id);assert.equal((await courier.ok("connection_write",op)).id,mission.id);if(next==="picked_up")assert.notEqual((await b("connection_write",write("mission_assign",{mission_id:mission.id,courier_id:other.member,reason:"Réaffectation interdite après collecte"}))).status,200)}
 assert.notEqual((await b("connection_write",write("mission_close",{mission_id:mission.id}))).status,200);await ok("connection_write",write("mission_close",{mission_id:mission.id,reason:"Contrôle indépendant de la remise simulée"}));const row=(await ok("connection_snapshot",{page:"missions"})).missions.find(x=>x.id===mission.id);assert.equal(row.state,"closed");assert.equal(row.events.length,9);assert.equal(Number(await scalar("select count(*) from zp_delivery_missions where id=$1",[mission.id])),1);assert.equal(Number(await scalar("select count(*) from zp_cash_receipts where site_id=$1",[site])),0);
 await ok("connection_write",write("courier_set",{member_id:courier.member,enabled:false}));assert.equal((await courier.ok("connection_snapshot",{page:"missions"})).missions.length,0);
 console.log("ZIPPLE_QA_CASE_PARTIAL B4-020 SIMULATED_FEE_PASS");console.log("ZIPPLE_QA_CASE_PARTIAL B4-022 REHEARSAL_LIFECYCLE_PASS");console.log("ZIPPLE_QA_CASE_PARTIAL B4-023 COURIER_SCOPE_PASS");
});


test("B4-018 B4-019 public delivery QR, geofence and unpaid request isolation",async()=>{
 const {org,site,ok,b}=await fixture();const courier=await actor(org,site,"staff");const write=(operation,payload)=>({operation,payload,request_id:id()});const {createHash,randomBytes}=await import("node:crypto");const raw=randomBytes(32).toString("hex"),hash=createHash("sha256").update(raw).digest("hex");const zone=await ok("connection_write",write("zone_save",{label:"QA public zone",instructions:"Zone test",fee_xaf:500,enabled:true}));await ok("connection_write",write("zone_public",{zone_id:zone.id,centre_lat:4.05,centre_lng:9.77,radius_m:1000,qr_hash:hash}));const item=await ok("menu_add",{name:"QA public delivery",post:"kitchen",price_xaf:2500,qty:3});await ok("catalog_channels",{item_id:item,channels:["takeaway"]});
 const guest=async(action,body,token)=>{const response=await fetch(base+"/functions/v1/zipple-business/"+action,{method:"POST",headers:{origin:"https://zipple.test","content-type":"application/json",...(token?{authorization:"Guest "+token}:{})},body:JSON.stringify({app_id:"ZIPPLE",delivery:true,...body})});return {status:response.status,body:await response.json()}};
 const opened=await guest("guest_open",{qr:raw});assert.equal(opened.status,200,JSON.stringify(opened.body));const token=opened.body.guest_token;assert.equal(opened.body.menu.menu.find(x=>x.id===item).price_xaf,2500);
 const payload={request_id:id(),lines:[{item_id:item,qty:1}],lat:4.05,lng:9.77,accuracy_m:20,location_method:"gps",expected_subtotal_xaf:2500,expected_fee_xaf:500,consent:true};assert.notEqual((await guest("guest_order_create",{...payload,lat:5},token)).status,200);assert.notEqual((await guest("guest_order_create",{...payload,expected_fee_xaf:1},token)).status,200);
 const request=await guest("guest_order_create",payload,token);assert.equal(request.status,200,JSON.stringify(request.body));assert.equal(request.body.data.total_xaf,3000);assert.equal(request.body.data.payment_status,"not_paid");assert.equal((await guest("guest_order_create",payload,token)).body.data.id,request.body.data.id);const second=await guest("guest_open",{qr:raw});assert.equal((await guest("guest_order_read",{order_id:request.body.data.id},second.body.guest_token)).status,403);assert.notEqual((await guest("guest_served",{order_id:request.body.data.id},token)).status,200);assert.equal(Number(await scalar("select count(*) from zp_cash_receipts where site_id=$1",[site])),0);assert.equal(Number(await scalar("select count(*) from zp_orders where site_id=$1",[site])),0);assert.equal(Number(await scalar("select available_qty from zp_menu_items where id=$1",[item])),3);
 await ok("connection_write",write("courier_set",{member_id:courier.member,enabled:true}));
 const link=write("mission_from_request",{public_request_id:request.body.data.id});const mission=await ok("connection_write",link);assert.equal((await ok("connection_write",link)).id,mission.id);
 for(const next of ["preparing","ready"])await ok("connection_write",write("mission_prepare",{mission_id:mission.id,next}));
 await ok("connection_write",write("mission_assign",{mission_id:mission.id,courier_id:courier.member}));
 for(const next of ["accepted","picked_up","en_route","handed_over"])await courier.ok("connection_write",write("mission_step",{mission_id:mission.id,next}));
 assert.equal((await guest("guest_order_read",{order_id:request.body.data.id},token)).body.data.status,"handed_over");
 const close=write("mission_close",{mission_id:mission.id,reason:"Contrôle indépendant QA"});assert.notEqual((await b("connection_write",close)).status,200);
 const confirm=await guest("guest_served",{order_id:request.body.data.id},token);assert.equal(confirm.status,200,JSON.stringify(confirm.body));assert.ok(confirm.body.data.received_at);assert.equal((await guest("guest_served",{order_id:request.body.data.id},token)).body.data.received_at,confirm.body.data.received_at);
 await ok("connection_write",close);assert.equal((await guest("guest_order_read",{order_id:request.body.data.id},token)).body.data.status,"closed");
 // Refusal is terminal, scoped and replayable; no commercial order or stock mutation.
 const declined=await guest("guest_order_create",{...payload,request_id:id()},token);assert.equal(declined.status,200);
 const refusal=write("request_decline",{public_request_id:declined.body.data.id,reason:"capacity"});
 assert.equal((await courier.b("connection_write",refusal)).status,403);
 assert.equal((await ok("connection_write",refusal)).id,declined.body.data.id);
 assert.equal((await ok("connection_write",refusal)).id,declined.body.data.id);
 assert.equal((await guest("guest_order_read",{order_id:declined.body.data.id},token)).body.data.status,"declined");
 assert.notEqual((await b("connection_write",write("mission_from_request",{public_request_id:declined.body.data.id}))).status,200);
 const pending=await guest("guest_order_create",{...payload,request_id:id()},token);assert.equal(pending.status,200);
 await ok("catalog_channels",{item_id:item,channels:["counter"]});
 assert.notEqual((await b("connection_write",write("mission_from_request",{public_request_id:pending.body.data.id}))).status,200);
 await ok("catalog_channels",{item_id:item,channels:["takeaway"]});
 await ok("connection_write",write("zone_public_off",{zone_id:zone.id}));assert.notEqual((await guest("guest_open",{qr:raw})).status,200);
 assert.notEqual((await b("connection_write",write("mission_from_request",{public_request_id:pending.body.data.id}))).status,200);
 assert.equal(Number(await scalar("select count(*) from zp_orders where site_id=$1",[site])),0);
 assert.equal(Number(await scalar("select available_qty from zp_menu_items where id=$1",[item])),3);
 console.log("ZIPPLE_QA_CASE_PARTIAL B4-018 DELIVERY_PUBLIC_REQUEST_PASS");console.log("ZIPPLE_QA_CASE_PARTIAL B4-019 DELIVERY_GEOFENCE_PASS");
});

test("B3-022 concurrent transfer receipt and cost conservation",async()=>{
 const {org,site,member,b,ok}=await fixture(),dest=id();
 await db.query("insert into zp_sites values($1,$2,'QA destination',true)",[dest,org]);
 await db.query("insert into zp_site_scopes values($1,$2,$3)",[member,org,dest]);
 await ok("mode",{site_id:dest,space:"restaurant",bar:false,delivery:false});
 const ingredient={name:"QA transfert",sku:"QA-TRANSFER",unit:"kg",reorder_milli:0,supplier_whatsapp:""};
 const src=await ok("ingredient_add",ingredient),dst=await ok("ingredient_add",{...ingredient,site_id:dest});
 const lot=await ok("lot_receive",{ingredient_id:src,request_id:id(),label:"QA-TRANS",supplier:"QA",qty_milli:3000,cost_xaf:1000,expires_on:null});
 const req={destination_site:dest,source_lot:lot,destination_ingredient:dst,qty_milli:2000,request_id:id()};
 const cancelled=await ok("transfer_request",req);assert.equal(await ok("transfer_decide",{transfer_id:cancelled,decision:"cancelled"}),"cancelled");
 assert.equal(Number(await scalar("select remaining_milli from zp_ingredient_lots where id=$1",[lot])),3000);
 const payload={...req,request_id:id()},transfer=await ok("transfer_request",payload);
 assert.equal(await ok("transfer_request",payload),transfer);
 await denied(b,"transfer_dispatch",{transfer_id:transfer},"INVALID_TRANSITION");
 await ok("transfer_decide",{transfer_id:transfer,decision:"approved"});
 const sent=await Promise.all([b("transfer_dispatch",{transfer_id:transfer}),b("transfer_dispatch",{transfer_id:transfer})]);assert.ok(sent.every(x=>x.status===200&&x.body.data==="in_transit"));
 assert.equal(Number(await scalar("select remaining_cost from zp_ingredient_lots where id=$1",[lot])),334);
 const received={site_id:dest,transfer_id:transfer,qty_milli:1500,reason:"Perte de transit"};
 assert.equal((await b("transfer_receive",{...received,site_id:site})).status,403);
 await denied(b,"transfer_receive",{...received,reason:""},"TRANSFER_COUNT_REVIEW");
 const results=await Promise.all([b("transfer_receive",received),b("transfer_receive",received)]);assert.ok(results.every(x=>x.status===200));assert.deepEqual(results[0].body.data,results[1].body.data);
 assert.equal(Number(results[0].body.data.received_cost),499);assert.equal(Number(results[0].body.data.loss_cost),167);
 assert.equal(Number(await scalar("select sum(remaining_milli) from zp_ingredient_lots where ingredient_id=$1",[dst])),1500);
 console.log("ZIPPLE_QA_CASE_PARTIAL B3-022 TRANSFER_CONCURRENT_COST_PASS");
});
test("B4-004 B4-006 referral uniqueness and first receipt",async()=>{
 const {ok,b}=await fixture();
 const write=(operation,payload,request_id=id())=>ok("loyalty_write",{operation,payload,request_id});
 await write("configure",{expected_version:0,step_xaf:100,points_per_step:1,referrer_points:10,new_customer_points:5,enabled:true,reason:"Politique synthétique QA"});
 const sponsor=await ok("customer_add",{name:"Parrain QA",phone:""}),child=await ok("customer_add",{name:"Filleul QA",phone:""}),other=await ok("customer_add",{name:"Autre QA",phone:""});
 const code=(await write("issue_code",{customer_id:sponsor})).id,second=(await write("issue_code",{customer_id:other})).id;
 await denied(b,"loyalty_write",{operation:"apply_code",request_id:id(),payload:{customer_id:sponsor,code}},"INVALID_REFERRAL");
 const key=id();const link=await write("apply_code",{customer_id:child,code},key);assert.deepEqual(await write("apply_code",{customer_id:child,code},key),link);
 await denied(b,"loyalty_write",{operation:"apply_code",request_id:id(),payload:{customer_id:child,code:second}},"INVALID_REFERRAL");
 const childCode=(await write("issue_code",{customer_id:child})).id;
 await denied(b,"loyalty_write",{operation:"apply_code",request_id:id(),payload:{customer_id:sponsor,code:childCode}},"INVALID_REFERRAL");
 const item=await ok("menu_add",{name:"QA fidélité",post:"kitchen",price_xaf:1000,qty:3});
 const order=(await ok("order_create",{channel:"counter",request_id:id(),lines:[{item_id:item,qty:1}]})).id;
 await ok("customer_attach",{customer_id:child,order_id:order});
 assert.equal((await ok("loyalty_snapshot")).awards.length,0);
 for(const next of ["preparing","ready","served"])await ok("line_advance",{order_id:order,item_id:item,next});
 const cash=await ok("cash_open",{opening_xaf:0}),receipt=await ok("cash_record",{cash_id:cash,order_id:order,request_id:id(),method:"cash",amount_xaf:1000,reference:null});
 const claim=id(),award=await write("claim_receipt",{receipt_id:receipt},claim);assert.deepEqual(await write("claim_receipt",{receipt_id:receipt},claim),award);
 await write("claim_receipt",{receipt_id:receipt});
 const snap=await ok("loyalty_snapshot");assert.equal(snap.awards.length,3);assert.equal(Number(snap.customers.find(x=>x.id===sponsor).points),10);assert.equal(Number(snap.customers.find(x=>x.id===child).points),15);
 console.log("ZIPPLE_QA_CASE_PARTIAL B4-004 REFERRAL_UNIQUE_SCOPE_PASS");console.log("ZIPPLE_QA_CASE_PARTIAL B4-006 FIRST_RECEIPT_IDEMPOTENT_PASS");
});

test("B3-033 B6-019 credit followups scope, channels and append-only links",async()=>{
 const f=await fixture(),other=await fixture();
 const customer=await f.ok("customer_add",{name:"QA débiteur",phone:""});
 const account=await f.ok("credit_account_add",{customer_id:customer,limit_xaf:2000});
 const {item,order}=await f.makeOrder();
 for(const next of ["preparing","ready","served"])await f.ok("line_advance",{order_id:order,item_id:item,next});
 const cash=await f.ok("cash_open",{opening_xaf:0}),day=await scalar("select ((now() at time zone 'Africa/Douala')::date+1)::text");
 const sale=await f.ok("credit_authorize",{account_id:account,cash_id:cash,order_id:order,request_id:id(),due_on:day,reason:"Crédit validé QA"});
 for(const channel of ["telephone","whatsapp","in_person"]){
  const request={sale_id:sale,request_id:id(),channel,due_on:day};
  const followup=await f.ok("credit_followup",request);assert.equal(await f.ok("credit_followup",request),followup);
  const row=(await db.query("select sale_id,org_id,site_id,member_id,request_id from zp_credit_followups where followup_id=$1",[followup])).rows[0];
  assert.deepEqual(row,{sale_id:sale,org_id:f.org,site_id:f.site,member_id:f.member,request_id:request.request_id});
  await denied(f.b,"credit_followup",{...request,channel:channel==="telephone"?"whatsapp":"telephone"},"IDEMPOTENCY_CONFLICT");
  assert.equal((await other.b("credit_followup",{...request,request_id:id()})).status,403);
 }
 assert.equal(Number(await scalar("select count(*) from zp_credit_followups where sale_id=$1",[sale])),3);
 assert.equal(await scalar("select has_table_privilege('authenticated','public.zp_credit_followups','DELETE')"),false);
 await f.ok("credit_collect",{sale_id:sale,cash_id:cash,request_id:id(),amount_xaf:500,method:"cash",reference:null});
 await denied(f.b,"credit_followup",{sale_id:sale,request_id:id(),channel:"telephone",due_on:day},"INVALID_CREDIT_FOLLOWUP");
 console.log("ZIPPLE_QA_CASE_PARTIAL B3-033 CREDIT_FOLLOWUP_CHANNEL_SCOPE_PASS");
 console.log("ZIPPLE_QA_CASE_PARTIAL B6-019 CREDIT_FOLLOWUP_AUDIT_LINK_PASS");
});

test("B3-008 supplier return trace, distinct receipt lines, excess and dispute guard",async()=>{
 const f=await fixture(),foreign=await fixture();
 const supplier=await f.ok("supplier_add",{name:"QA trace fournisseur",phone:"",whatsapp:"",terms_days:0});
 const ingredient=await f.ok("ingredient_add",{name:"QA matière retour",sku:"QA-RETURN",unit:"kg",reorder_milli:0,supplier_whatsapp:""});
 const purchase=await f.ok("purchase_create",{supplier_id:supplier,ingredient_id:ingredient,request_id:id(),reference:"TRACE-QA",qty_milli:2000,total_xaf:2000});
 const receive=label=>f.ok("purchase_receive",{purchase_id:purchase,request_id:id(),qty_milli:1000,label,expires_on:null});
 const r1=await receive("RETURN-1"),r2=await receive("RETURN-2");
 const l1=await scalar("select lot_id from zp_purchase_receipts where id=$1",[r1]),l2=await scalar("select lot_id from zp_purchase_receipts where id=$1",[r2]);
 const row=receipt=>({receipt_id:receipt,request_id:id(),expected_milli:1000,qty_milli:250,reference:"LITIGE-"+id(),reason:"Litige fournisseur documenté"});
 const req=row(r1),done=await f.ok("supplier_return",req);assert.equal(await f.ok("supplier_return",req),done);
 assert.notEqual((await f.b("supplier_return",{...req,qty_milli:251})).status,200);
 assert.notEqual((await foreign.b("supplier_return",row(r1))).status,200);
 assert.equal(Number(await scalar("select remaining_milli from zp_ingredient_lots where id=$1",[l1])),750);
 assert.equal(Number(await scalar("select cost_xaf from zp_supplier_returns where id=$1",[done])),250);
 const gain=await f.ok("inventory_gain_request",{lot_id:l2,request_id:id(),expected_milli:1000,counted_milli:1100,reason:"Excédent physique contrôlé"});
 await f.ok("inventory_gain_decide",{gain_id:gain,decision:"approved",value_xaf:100,evidence:"Justificatif de valorisation QA"});
 const before=Number(await scalar("select remaining_milli from zp_ingredient_lots where id=$1",[l2]));assert.equal(before,1100);
 const blocked=await f.b("supplier_return",{...row(r2),expected_milli:before});assert.notEqual(blocked.status,200);
 assert.equal(Number(await scalar("select remaining_milli from zp_ingredient_lots where id=$1",[l2])),before);
 assert.equal(Number(await scalar("select count(*) from zp_supplier_returns where receipt_id=$1",[r2])),0);
 assert.equal(Number(await scalar("select count(*) from zp_supplier_returns where receipt_id=$1",[r1])),1);
 console.log("ZIPPLE_QA_CASE_PARTIAL B3-008 SUPPLIER_RETURN_TRACE_GUARD_PASS");
});
test("B4-025 SECURITY request, tenant isolation, replay and cancellation without external activation",async()=>{
 const f=await fixture(),foreign=await fixture(),manager=await actor(f.org,f.site,"manager");
 const request={operation:"request_link",request_id:id(),payload:{partner:"naxa_security",external_reference:"QA-SITE-"+id(),reason:"Demande locale de qualification"}};
 assert.equal((await manager.b("connection_write",request)).status,403);
 const link=await f.ok("connection_write",request);assert.deepEqual(await f.ok("connection_write",request),link);
 assert.notEqual((await f.b("connection_write",{...request,request_id:id()})).status,200);
 const own=(await f.ok("connection_snapshot",{page:"connections"})).rows.find(x=>x.id===link.id);assert.equal(own.state,"requested");assert.equal(own.partner,"naxa_security");
 assert.ok(!(await foreign.ok("connection_snapshot",{page:"connections"})).rows.some(x=>x.id===link.id));
 const cancel={operation:"cancel_link",request_id:id(),payload:{link_id:link.id}};
 assert.notEqual((await foreign.b("connection_write",cancel)).status,200);
 assert.equal((await f.ok("connection_write",cancel)).id,link.id);
 assert.deepEqual(await f.ok("connection_write",cancel),await f.ok("connection_write",cancel));
 assert.equal(await scalar("select state from zp_partner_link_requests where id=$1",[link.id]),"cancelled");
 assert.equal(Number(await scalar("select count(*) from zp_partner_link_requests where id=$1",[link.id])),1);
 console.log("ZIPPLE_QA_CASE_PARTIAL B4-025 SECURITY_REQUEST_SCOPE_PASS");
});

// NAXA-style readiness publication and atomic first eligible courier claim.
test("B4-022 NAXA ready offers: one winner and scoped withdrawal",async()=>{
 const {org,site,ok,b}=await fixture();const a=await actor(org,site,"staff"),c=await actor(org,site,"staff");const write=(operation,payload)=>({operation,payload,request_id:id()});
 const zone=await ok("connection_write",write("zone_save",{label:"QA ready offer",instructions:"Test",fee_xaf:500,enabled:true}));for(const u of [a,c])await ok("connection_write",write("courier_set",{member_id:u.member,enabled:true}));
 const mission=await ok("connection_write",write("mission_create",{zone_id:zone.id,reference:"QA-"+id(),subtotal_xaf:2000,fee_xaf:500}));
 assert.equal((await a.ok("connection_snapshot",{page:"missions"})).offers.length,0);
 assert.notEqual((await a.b("connection_write",write("mission_claim",{mission_id:mission.id}))).status,200);
 for(const next of ["preparing","ready"])await ok("connection_write",write("mission_prepare",{mission_id:mission.id,next}));
 const attempts=[write("mission_claim",{mission_id:mission.id}),write("mission_claim",{mission_id:mission.id})];
 const outcomes=await Promise.all([a.b("connection_write",attempts[0]),c.b("connection_write",attempts[1])]);assert.equal(outcomes.filter(x=>x.status===200).length,1);
 const winner=outcomes[0].status===200?a:c,loser=winner===a?c:a,idx=winner===a?0:1;
 assert.equal((await winner.ok("connection_write",attempts[idx])).id,mission.id);
 assert.equal((await loser.ok("connection_snapshot",{page:"missions"})).offers.length,0);assert.equal((await loser.ok("connection_snapshot",{page:"missions"})).missions.length,0);
 assert.equal((await winner.ok("connection_snapshot",{page:"missions"})).missions.find(x=>x.id===mission.id).state,"accepted");
 assert.equal(Number(await scalar("select count(*) from zp_delivery_mission_offers where mission_id=$1 and state='accepted'",[mission.id])),1);
 assert.equal(Number(await scalar("select count(*) from zp_orders where site_id=$1",[site])),0);
});

test("B4-022 candidate commercial link uses existing stock and real preparation, zero fee only",async()=>{
 const {org,site,ok,b}=await fixture();const courier=await actor(org,site,"staff");const write=(operation,payload)=>({operation,payload,request_id:id()});
 const {createHash,randomBytes}=await import("node:crypto");const raw=randomBytes(32).toString("hex"),hash=createHash("sha256").update(raw).digest("hex");
 const zone=await ok("connection_write",write("zone_save",{label:"QA zero fee",instructions:"Test",fee_xaf:0,enabled:true}));
 await ok("connection_write",write("zone_public",{zone_id:zone.id,centre_lat:4.05,centre_lng:9.77,radius_m:1000,qr_hash:hash}));
 await ok("connection_write",write("courier_set",{member_id:courier.member,enabled:true}));
 const item=await ok("menu_add",{name:"QA linked meal",post:"kitchen",price_xaf:2500,qty:3});await ok("catalog_channels",{item_id:item,channels:["takeaway"]});
 const guest=async(action,body,token)=>{const r=await fetch(base+"/functions/v1/zipple-business/"+action,{method:"POST",headers:{origin:"https://zipple.test","content-type":"application/json",...(token?{authorization:"Guest "+token}:{})},body:JSON.stringify({app_id:"ZIPPLE",delivery:true,...body})});return {status:r.status,body:await r.json()}};
 const opened=await guest("guest_open",{qr:raw});assert.equal(opened.status,200);const token=opened.body.guest_token;
 const req=await guest("guest_order_create",{request_id:id(),lines:[{item_id:item,qty:1}],lat:4.05,lng:9.77,accuracy_m:20,location_method:"gps",expected_subtotal_xaf:2500,expected_fee_xaf:0,consent:true},token);assert.equal(req.status,200);
 const accept=write("mission_accept_order",{public_request_id:req.body.data.id});const m=await ok("connection_write",accept);assert.equal((await ok("connection_write",accept)).id,m.id);
 const order=await scalar("select order_id from zp_delivery_missions where id=$1",[m.id]);assert.ok(order);assert.equal(Number(await scalar("select available_qty from zp_menu_items where id=$1",[item])),2);
 // Internal service-only matching contract: deliberately mismatched merchant proof never confirms.
 const intent=await scalar("insert into zp_delivery_payment_intents(mission_id,org_id,site_id,channel,expected_xaf,merchant_phone,merchant_code,expires_at) values($1,$2,$3,'mtn_momo',2500,'237699123456','123456',now()+interval '1 hour') returning id",[m.id,org,site]);
 const match=()=>scalar("select zp_delivery_match_sms_candidate($1)",[intent]);
 assert.equal((await match()).status,"waiting_for_payer_declaration");
 await db.query("insert into zp_delivery_payment_evidence(intent_id,source,channel,reference,amount_xaf,sms_sha256,payer_tail,merchant_tail,occurred_at) values($1,'shared_sms','mtn_momo',$2,2500,$3,'677123456','699123456',now())",[intent,id().replaceAll("-","").toUpperCase(),"a".repeat(64)]);
 assert.equal((await match()).status,"waiting_for_merchant_sms");
 await db.query("insert into zp_delivery_payment_evidence(intent_id,source,channel,reference,amount_xaf,sms_sha256,payer_tail,merchant_tail,occurred_at) select intent_id,'sms_receiver',channel,reference,2501,$2,payer_tail,merchant_tail,now() from zp_delivery_payment_evidence where intent_id=$1 and source='shared_sms'",[intent,"b".repeat(64)]);
 assert.equal((await match()).status,"manual_review");
 assert.equal(Number(await scalar("select count(*) from zp_delivery_payment_confirmations where intent_id=$1",[intent])),0);
 assert.equal(Number(await scalar("select count(*) from zp_cash_receipts where order_id=$1",[order])),0);

 assert.notEqual((await b("connection_write",write("mission_prepare",{mission_id:m.id,next:"preparing"}))).status,200);
 await ok("line_advance",{order_id:order,item_id:item,next:"preparing"});await ok("connection_write",write("mission_prepare",{mission_id:m.id,next:"preparing"}));
 assert.notEqual((await b("connection_write",write("mission_prepare",{mission_id:m.id,next:"ready"}))).status,200);
 await ok("line_advance",{order_id:order,item_id:item,next:"ready"});await ok("connection_write",write("mission_prepare",{mission_id:m.id,next:"ready"}));
 assert.notEqual((await b("line_advance",{order_id:order,item_id:item,next:"served"})).status,200);
 await courier.ok("connection_write",write("mission_claim",{mission_id:m.id}));
 const issue=write("mission_report_issue",{mission_id:m.id,code:"adresse_introuvable"});await courier.ok("connection_write",issue);await courier.ok("connection_write",issue);
 assert.notEqual((await courier.b("connection_write",write("mission_step",{mission_id:m.id,next:"picked_up"}))).status,200);
 assert.equal((await courier.b("connection_write",write("mission_resolve_issue",{mission_id:m.id,reason:"Contrôle indépendant"}))).status,403);
 await ok("connection_write",write("mission_resolve_issue",{mission_id:m.id,reason:"Contrôle indépendant"}));
 await courier.ok("connection_write",write("mission_step",{mission_id:m.id,next:"picked_up"}));
 const location=write("mission_location",{mission_id:m.id,lat:4.05123,lng:9.77123,accuracy_m:20,consent:true});await courier.ok("connection_write",location);await courier.ok("connection_write",location);
 const tracked=await guest("guest_order_read",{order_id:req.body.data.id},token);assert.equal(Number(tracked.body.data.last_position.lat),4.051);assert.equal(Number(tracked.body.data.last_position.lng),9.771);
 assert.equal(await scalar("select payload ? 'lat' from zp_workspace_requests where request_id=$1",[location.request_id]),false);
 for(const next of ["en_route","handed_over"])await courier.ok("connection_write",write("mission_step",{mission_id:m.id,next}));
 assert.equal((await guest("guest_order_read",{order_id:req.body.data.id},token)).body.data.last_position,null);
 assert.notEqual((await guest("guest_served",{order_id:req.body.data.id},token)).status,200);
 const proof={order_id:req.body.data.id,signature:[[{x:0.1,y:0.1},{x:0.5,y:0.8}]],signature_consent:true};
 assert.equal((await guest("guest_served",proof,token)).status,200);
 assert.equal((await guest("guest_served",proof,token)).body.data.signature_confirmed,true);
 assert.notEqual((await guest("guest_served",{...proof,signature:[[{x:0,y:0},{x:1,y:1}]]},token)).status,200);
 await ok("line_advance",{order_id:order,item_id:item,next:"served"});const cash=await ok("cash_open",{opening_xaf:0});
 assert.notEqual((await b("cash_record",{cash_id:cash,order_id:order,request_id:id(),method:"cash",amount_xaf:2500,reference:null})).status,200);
 await courier.ok("connection_write",write("mission_cash_declare",{mission_id:m.id,amount_xaf:2500}));
 await ok("cash_record",{cash_id:cash,order_id:order,request_id:id(),method:"cash",amount_xaf:2500,reference:null});
 await ok("connection_write",write("mission_close",{mission_id:m.id,reason:"Contrôle indépendant"}));
 assert.equal(await scalar("select state from zp_delivery_missions where id=$1",[m.id]),"closed");
});

test("B4-020 candidate delivery fee tax policy is versioned and fail-closed",async()=>{const {org,site,ok,b}=await fixture();const manager=await actor(org,site,"manager");const write=(operation,payload,request_id=id())=>({operation,payload,request_id});const today=await scalar("select (now() at time zone 'Africa/Douala')::date::text");const get=()=>scalar("select zp_delivery_fee_preview($1,$2,2500,500)",[org,site]);const before=await get();assert.equal(before.classified,false);assert.equal(before.fee_tax_xaf,null);assert.equal(before.commercial_enabled,false);const rule=write("fee_tax_rule_set",{expected_version:0,category:"QA service",rate_bps:1000,valid_from:today,validation_reference:"QA synthetic fiscal parameter"});assert.equal((await manager.b("connection_write",rule)).status,403);const saved=await ok("connection_write",rule);assert.equal((await ok("connection_write",rule)).id,saved.id);assert.notEqual((await b("connection_write",write("fee_tax_rule_set",rule.payload))).status,200);const after=await get();assert.equal(after.classified,true);assert.equal(Number(after.fee_tax_xaf),45);assert.equal(Number(after.fee_net_xaf),455);assert.equal(Number(after.total_xaf),3000);assert.equal(after.commercial_enabled,false);assert.equal((await ok("connection_snapshot",{page:"delivery"})).fee_tax_version,1);});

test("B4-021 candidate NAXA dual SMS coherent proof is idempotent, not POS payment",async()=>{
 const {org,site,member,ok,makeOrder}=await fixture();const {order}=await makeOrder();
 const zone=await ok("connection_write",{operation:"zone_save",payload:{label:"QA payment evidence",instructions:"Synthetic only",fee_xaf:0,enabled:true},request_id:id()});
 const m=await scalar("insert into zp_delivery_missions(org_id,site_id,zone_id,created_by,reference,zone_label,subtotal_xaf,fee_xaf,order_id) values($1,$2,$3,$4,$5,'QA',500,0,$6) returning id",[org,site,zone.id,member,"QA-"+id(),order]);
 const intent=await scalar("insert into zp_delivery_payment_intents(mission_id,org_id,site_id,channel,expected_xaf,merchant_phone,merchant_code,expires_at) values($1,$2,$3,'orange_money',500,'237699123456','123456',now()+interval '1 hour') returning id",[m,org,site]);
 const ref=id().replaceAll("-","").toUpperCase(),{createHash}=await import("node:crypto");
 for(const source of ["shared_sms","sms_receiver"])await db.query("insert into zp_delivery_payment_evidence(intent_id,source,channel,reference,amount_xaf,sms_sha256,payer_tail,merchant_tail,occurred_at) values($1,$2,'orange_money',$3,500,$4,'677123456','699123456',now())",[intent,source,ref,createHash("sha256").update(id()).digest("hex")]);
 const both=await Promise.all([scalar("select zp_delivery_match_sms_candidate($1)",[intent]),scalar("select zp_delivery_match_sms_candidate($1)",[intent])]);assert.equal(both[0].status,"financially_confirmed_waiting_pos");assert.equal(both[0].confirmation_id,both[1].confirmation_id);assert.equal(Number(await scalar("select count(*) from zp_delivery_payment_confirmations where intent_id=$1",[intent])),1);assert.equal(Number(await scalar("select count(*) from zp_cash_receipts where order_id=$1",[order])),0);
 assert.equal(await scalar("select has_function_privilege('anon','public.zp_delivery_match_sms_candidate(uuid)','EXECUTE')"),false);
});

test("B4-021 NAXA receiver authenticated merchant inbox, isolation and replay",async()=>{
 const {org,site}=await fixture();const foreign=await fixture();const {createHash,randomBytes}=await import("node:crypto"),secret=randomBytes(32).toString("hex"),hash=createHash("sha256").update(secret).digest("hex");
 const device=await scalar("insert into zp_delivery_sms_devices(org_id,site_id,channel,merchant_phone,merchant_code,token_hash,expires_at) values($1,$2,'orange_money','237699123456','123456',$3,now()+interval '1 hour') returning id",[org,site,hash]);
 const ref=id().replaceAll("-","").toUpperCase(),sms="Payment de 237699123456 Commerce par 237677123456 Client reussi. Informations detaillees: ID transaction: "+ref+", Montant transaction: 500 FCFA";
 const send=async(auth,raw=sms,sender="OrangeMoney")=>{const r=await fetch(base+"/functions/v1/zipple-business/sms_delivery_receive",{method:"POST",headers:{"content-type":"application/json",authorization:auth},body:JSON.stringify({app_id:"ZIPPLE",channel:"orange_money",sender,sms:raw})});return {status:r.status,body:await r.json()}};
 assert.equal((await send("Bearer "+secret)).status,401);assert.equal((await send("Receiver "+randomBytes(32).toString("hex"))).status,403);
 assert.equal((await send("Receiver "+secret,sms,"Unknown")).status,400);
 const a=await send("Receiver "+secret),b=await send("Receiver "+secret);assert.equal(a.status,200);assert.equal(a.body.data.evidence_id,b.body.data.evidence_id);assert.equal(a.body.data.status,"received");
 assert.equal(Number(await scalar("select count(*) from zp_delivery_sms_inbox where org_id=$1 and site_id=$2 and reference=$3",[org,site,ref])),1);
 assert.equal(Number(await scalar("select count(*) from zp_delivery_sms_inbox where org_id=$1",[foreign.org])),0);
 assert.equal((await send("Receiver "+secret,sms.replace("237699123456","237699999999"))).status,400);
 assert.equal(await scalar("select has_function_privilege('authenticated','public.zp_delivery_receive_sms(text,text,text,bigint,text,text,text,timestamptz)','EXECUTE')"),false);
 await db.query("update zp_delivery_sms_devices set revoked_at=now() where id=$1",[device]);assert.equal((await send("Receiver "+secret)).status,403);
});

test("B4-021 enrolled receiver credit first, guest debit, cash desk settlement and closure",async()=>{
 const {org,site,ok,b}=await fixture();const courier=await actor(org,site,"staff");const write=(operation,payload,request_id=id())=>({operation,payload,request_id});
 const {createHash,randomBytes}=await import("node:crypto"),raw=randomBytes(32).toString("hex"),hash=createHash("sha256").update(raw).digest("hex"),secret=randomBytes(32).toString("hex"),deviceHash=createHash("sha256").update(secret).digest("hex");
 const zone=await ok("connection_write",write("zone_save",{label:"QA payment",instructions:"Synthetic only",fee_xaf:0,enabled:true}));await ok("connection_write",write("zone_public",{zone_id:zone.id,centre_lat:4.05,centre_lng:9.77,radius_m:1000,qr_hash:hash}));await ok("connection_write",write("courier_set",{member_id:courier.member,enabled:true}));
 const item=await ok("menu_add",{name:"QA mobile payment",post:"kitchen",price_xaf:500,qty:2});await ok("catalog_channels",{item_id:item,channels:["takeaway"]});
 const guest=async(action,body,token)=>{const r=await fetch(base+"/functions/v1/zipple-business/"+action,{method:"POST",headers:{origin:"https://zipple.test","content-type":"application/json",...(token?{authorization:"Guest "+token}:{})},body:JSON.stringify({app_id:"ZIPPLE",delivery:true,...body})});return {status:r.status,body:await r.json()}};
 const opened=await guest("guest_open",{qr:raw}),token=opened.body.guest_token;assert.equal(opened.status,200);
 const req=await guest("guest_order_create",{request_id:id(),lines:[{item_id:item,qty:1}],lat:4.05,lng:9.77,accuracy_m:20,location_method:"gps",expected_subtotal_xaf:500,expected_fee_xaf:0,consent:true},token);assert.equal(req.status,200);
 const request=req.body.data.id,m=await ok("connection_write",write("mission_accept_order",{public_request_id:request})),order=await scalar("select order_id from zp_delivery_missions where id=$1",[m.id]);
 const payment=(operation,extra={},access=token)=>guest("guest_delivery_payment",{order_id:request,operation,...extra},access);
 assert.deepEqual((await payment("options")).body.data.channels,[]);
 await db.query("insert into zp_delivery_sms_devices(org_id,site_id,channel,merchant_phone,merchant_code,token_hash,expires_at) values($1,$2,'orange_money','237699123456','123456',$3,now()+interval '1 hour')",[org,site,deviceHash]);
 assert.deepEqual((await payment("options")).body.data.channels,["orange_money"]);
 const other=await guest("guest_open",{qr:raw});assert.equal((await payment("intent",{channel:"orange_money"},other.body.guest_token)).status,403);
 const p=await payment("intent",{channel:"orange_money"});assert.equal(p.status,200);const intent=p.body.data;assert.equal(Number(intent.amount_xaf),500);assert.equal(intent.merchant_code,"123456");
 const reference=id().replaceAll("-","").toUpperCase(),credit="Payment de 237699123456 Commerce par 237677123456 Client reussi. Informations detaillees: ID transaction: "+reference+", Montant transaction: 500 FCFA";
 const received=await fetch(base+"/functions/v1/zipple-business/sms_delivery_receive",{method:"POST",headers:{"content-type":"application/json",authorization:"Receiver "+secret},body:JSON.stringify({app_id:"ZIPPLE",channel:"orange_money",sender:"OrangeMoney",sms:credit})});assert.equal(received.status,200);
 assert.equal(Number(await scalar("select count(*) from zp_delivery_payment_confirmations where intent_id=$1",[intent.id])),0);
 const debit="Paiement de Commerce reussi par 237677123456 Client. ID transaction: "+reference+", Montant: 500 FCFA",proof={channel:"orange_money",intent_id:intent.id,sms:debit,consent:true};
 const declared=await payment("declare",proof);assert.equal(declared.status,200);assert.equal(declared.body.data.status,"financially_confirmed_waiting_pos");
 assert.equal((await payment("declare",proof)).body.data.status,"financially_confirmed_waiting_pos");assert.equal(Number(await scalar("select count(*) from zp_cash_receipts where order_id=$1",[order])),0);
 for(const next of ["preparing","ready"]){await ok("line_advance",{order_id:order,item_id:item,next});await ok("connection_write",write("mission_prepare",{mission_id:m.id,next}))}
 await courier.ok("connection_write",write("mission_claim",{mission_id:m.id}));for(const next of ["picked_up","en_route","handed_over"])await courier.ok("connection_write",write("mission_step",{mission_id:m.id,next}));
 assert.equal((await guest("guest_served",{order_id:request,signature:[[{x:0.1,y:0.1},{x:0.5,y:0.8}]],signature_consent:true},token)).status,200);await ok("line_advance",{order_id:order,item_id:item,next:"served"});
 assert.notEqual((await courier.b("connection_write",write("mission_cash_declare",{mission_id:m.id,amount_xaf:500}))).status,200);
 const cash=await ok("cash_open",{opening_xaf:0});assert.notEqual((await b("cash_record",{cash_id:cash,order_id:order,request_id:id(),method:"orange_money",amount_xaf:500,reference:"WRONG-REF"})).status,200);
 const settle={cash_id:cash,order_id:order,request_id:id(),method:"orange_money",amount_xaf:500,reference};const receipt=await ok("cash_record",settle);assert.equal(await ok("cash_record",settle),receipt);assert.equal(Number(await scalar("select count(*) from zp_cash_receipts where order_id=$1",[order])),1);
 await ok("connection_write",write("mission_close",{mission_id:m.id,reason:"QA paiement validé"}));assert.equal((await guest("guest_order_read",{order_id:request},token)).body.data.payment_status,"mobile_money_confirmed");
});
