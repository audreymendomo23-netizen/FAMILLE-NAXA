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
async function fixture({sponsorCode=null,cadence="monthly",paid=true}={}){
 const org=id(),site=id(),member=id(),login="qa-"+id(),email=id()+"@example.test",password="Fixture-"+id()+"-Aa9!";
 const created=await fetch(base+"/auth/v1/admin/users",{method:"POST",headers:{apikey:service,authorization:"Bearer "+service,"content-type":"application/json"},body:JSON.stringify({email,password,email_confirm:true})});assert.ok(created.ok,"local Auth fixture");
 const user=(await created.json()).id;
 await db.query("insert into zp_organizations values($1,'QA wave 1',true)",[org]);
 await db.query("insert into zp_members(id,org_id,auth_user_id,login_id,auth_alias,role_code) values($1,$2,$3,$4,$5,'promoteur')",[member,org,user,login,email]);
 await db.query("insert into zp_sites values($1,$2,'QA restaurant',true)",[site,org]);await db.query("insert into zp_site_scopes values($1,$2,$3)",[member,org,site]);
 const auth=await call("zipple-n1","login",{identifier:login,password});assert.equal(auth.status,200);
 const b=(action,body={})=>call("zipple-business",action,{site_id:site,...body},auth.body.access_token);
 const ok=async(action,body={})=>{const response=await b(action,body);assert.equal(response.status,200,action+" "+String(response.body.error??""));return response.body.data};
 if(sponsorCode)await ok("workspace_write",{operation:"professional_referral_attach",request_id:id(),payload:{code:sponsorCode}});
 const premium=await ok("quote",{plan:"PREMIUM",cadence,provider:"mtn_momo",request_id:id()});
 const confirm=async()=>scalar("select zp_confirm_subscription($1,'mtn_momo',$2,$3,'XAF')",[premium.id,id(),cadence==="annual"?180000:18000]);
 if(paid){await confirm();await ok("mode",{space:"restaurant",bar:true,delivery:false});}
 const makeOrder=async()=>{const item=await ok("menu_add",{name:"QA plat "+id(),post:"kitchen",price_xaf:500,qty:3});const order=await ok("order_create",{channel:"counter",request_id:id(),lines:[{item_id:item,qty:1}]});return {item,order:order.id}};
 return {org,site,member,login,password,token:auth.body.access_token,b,ok,makeOrder,premium,confirm};
}
async function denied(b,action,body,code){const r=await b(action,body);assert.equal(r.status,409,action);assert.equal(r.body.error,code)}
test("B2-019 legal and illegal line transitions, repeated action",async()=>{
 const {b,ok,makeOrder}=await fixture();const {item,order}=await makeOrder();
 const advance=next=>({order_id:order,item_id:item,next});
 await denied(b,"line_advance",advance("served"),"INVALID_TRANSITION");
 assert.equal(await ok("line_advance",advance("preparing")),"preparing");
 assert.equal(await ok("line_advance",advance("preparing")),"preparing");
 await denied(b,"line_advance",advance("served"),"INVALID_TRANSITION");
 assert.equal(await ok("line_advance",advance("ready")),"ready");
 await denied(b,"line_advance",advance("preparing"),"INVALID_TRANSITION");
 assert.equal(await ok("line_advance",advance("served")),"served");
 assert.equal(await scalar("select status from zp_orders where id=$1",[order]),"served");
 assert.equal(Number(await scalar("select count(*) from zp_order_events where order_id=$1 and event_type='line_state'",[order])),3);
 const k=await ok("menu_add",{name:"QA cuisine mixte",post:"kitchen",price_xaf:500,qty:2}),bar=await ok("menu_add",{name:"QA bar mixte",post:"bar",price_xaf:300,qty:2});
 const mixed=(await ok("order_create",{channel:"counter",request_id:id(),lines:[{item_id:k,qty:1},{item_id:bar,qty:1}]})).id;
 for(const next of ["preparing","ready","served"])assert.equal(await ok("line_advance",{order_id:mixed,item_id:k,next}),"preparing");
 assert.equal(await ok("line_advance",{order_id:mixed,item_id:bar,next:"preparing"}),"preparing");
 assert.equal(await ok("line_advance",{order_id:mixed,item_id:bar,next:"ready"}),"ready");
 assert.equal(await ok("line_advance",{order_id:mixed,item_id:bar,next:"served"}),"served");
 assert.equal(Number(await scalar("select count(*) from zp_order_events where order_id=$1 and event_type='line_state'",[mixed])),6);
 console.log("ZIPPLE_QA_CASE_PARTIAL B2-019 LINE_TRANSITIONS_PASS");
});
test("B2-022 repeated justified ETA changes preserve original and history",async()=>{
 const {b,ok,makeOrder}=await fixture();const {order}=await makeOrder();
 const initial=await scalar("select initial_promised_at::text from zp_orders where id=$1",[order]);assert.ok(initial);
 const first=await ok("delay",{order_id:order,minutes:20,reason:"Première prolongation"});
 const second=await ok("delay",{order_id:order,minutes:30,reason:"Deuxième prolongation"});
 assert.ok(Date.parse(second)>Date.parse(first));
 assert.equal(await scalar("select initial_promised_at::text from zp_orders where id=$1",[order]),initial);
 const events=(await db.query("select payload from zp_order_events where order_id=$1 and event_type='delay_explained' order by at,id",[order])).rows.map(x=>x.payload);
 assert.equal(events.length,2);assert.equal(events[0].reason,"Première prolongation");assert.equal(events[1].reason,"Deuxième prolongation");assert.equal(Date.parse(events[1].previous),Date.parse(first));assert.equal(Date.parse(events[1].initial),Date.parse(initial));
 assert.equal((await b("delay",{order_id:order,minutes:0,reason:"Interdit"})).status,400);
 assert.equal(Number(await scalar("select count(*) from zp_order_events where order_id=$1 and event_type='delay_explained'",[order])),2);
 assert.equal((await b("delay",{order_id:order,minutes:241,reason:"Durée excessive"})).status,400);
 assert.equal((await b("delay",{order_id:order,minutes:10,reason:"x"})).status,400);
 await db.query("update zp_orders set promised_at=now()-interval '2 minutes' where id=$1",[order]);
 const late=(await ok("snapshot")).orders.find(x=>x.id===order);
 assert.equal(late.status,"received");assert.ok(Date.parse(late.promised_at)<Date.parse((await ok("snapshot")).server_now));
 assert.equal(Number(await scalar("select count(*) from zp_order_events where order_id=$1 and event_type='delay_explained'",[order])),2);
 console.log("ZIPPLE_QA_CASE_PARTIAL B2-022 ETA_HISTORY_PASS");
});
test("B2-032 capacity, concurrent booking, idempotency and expiration",async()=>{
 const {b,ok}=await fixture();const table=(await ok("table_create",{label:"QA salle"})).id;
 await ok("table_config",{table_id:table,zone_id:null,seats:4});
 const args={table_id:table,guest_name:"QA réservation",party_size:2,starts_at:new Date(Date.now()+3600000).toISOString(),ends_at:new Date(Date.now()+7200000).toISOString(),request_id:id()};
 await denied(b,"reserve_table",{...args,party_size:5},"RESERVATION_CAPACITY");
 const other={...args,guest_name:"QA concurrent",request_id:id()};
 const replies=await Promise.all([b("reserve_table",args),b("reserve_table",other)]);
 assert.deepEqual(replies.map(x=>x.status).sort(),[200,409]);const winner=replies.findIndex(x=>x.status===200),booking=replies[winner].body.data;assert.equal(replies[1-winner].body.error,"RESERVATION_OVERLAP");
 assert.equal(await ok("reserve_table",winner===0?args:other),booking);
 await denied(b,"reservation_transition",{reservation_id:booking,next:"seated"},"RESERVATION_UNAVAILABLE");
 await denied(b,"reservation_transition",{reservation_id:booking,next:"expired"},"INVALID_TRANSITION");
 // Disposable fixture only: simulate elapsed time, no bypass in the application.
 await db.query("update zp_reservations set starts_at=now()-interval '2 hours',ends_at=now()-interval '1 hour' where id=$1",[booking]);
 await denied(b,"reservation_transition",{reservation_id:booking,next:"seated"},"RESERVATION_UNAVAILABLE");
 assert.equal(await ok("reservation_transition",{reservation_id:booking,next:"expired"}),"expired");
 assert.equal(await ok("reservation_transition",{reservation_id:booking,next:"expired"}),"expired");
 assert.equal(await scalar("select state from zp_reservations where id=$1",[booking]),"expired");
 assert.equal(Number(await scalar("select count(*) from zp_table_sessions where table_id=$1",[table])),0);
 assert.equal(Number(await scalar("select count(*) from zp_reservations where table_id=$1",[table])),1);
 const current={...args,request_id:id(),starts_at:new Date(Date.now()+5*60000).toISOString(),ends_at:new Date(Date.now()+3600000).toISOString()};
 const second=await ok("reserve_table",current);
 assert.equal(await ok("reservation_transition",{reservation_id:second,next:"seated"}),"seated");
 assert.equal(await ok("reservation_transition",{reservation_id:second,next:"seated"}),"seated");
 assert.equal(Number(await scalar("select count(*) from zp_table_sessions where table_id=$1 and closed_at is null",[table])),1);
 console.log("ZIPPLE_QA_CASE_PARTIAL B2-032 CONCURRENT_CAPACITY_EXPIRY_PASS");
});
test("B3-003 bar unit conversion exactness and incompatible units",async()=>{
 const {b,ok}=await fixture();const ingredient=await ok("ingredient_add",{name:"Boisson QA",sku:"BAR-QA",unit:"L",reorder_milli:0,supplier_whatsapp:""});
 const other=await ok("ingredient_add",{name:"Farine QA",sku:"FAR-QA",unit:"kg",reorder_milli:0,supplier_whatsapp:""});
 const rules={};for(const [label,ratio] of [["verre",125],["bouteille",650],["pack",3900],["casier",7800]])rules[label]=await ok("conversion_add",{ingredient_id:ingredient,request_id:id(),label,base_milli_per_unit:ratio});
 const receipt={ingredient_id:ingredient,conversion_id:rules.casier,request_id:id(),label:"QA-CASIER",supplier:"Fournisseur QA",qty_milli:1500,cost_xaf:7800,expires_on:null};
 const lot=await ok("lot_receive_converted",receipt);assert.equal(await ok("lot_receive_converted",receipt),lot);
 assert.equal(Number(await scalar("select remaining_milli from zp_ingredient_lots where id=$1",[lot])),11700);
 for(const [label,quantity] of [["verre",125],["bouteille",650],["pack",3900]]){const l=await ok("lot_receive_converted",{...receipt,conversion_id:rules[label],request_id:id(),label:"QA-"+label,qty_milli:1000});assert.equal(Number(await scalar("select remaining_milli from zp_ingredient_lots where id=$1",[l])),quantity)}
 await denied(b,"lot_receive_converted",{...receipt,conversion_id:rules.bouteille,request_id:id(),label:"QA-INEXACT",qty_milli:1},"CONVERSION_PRECISION_OR_RANGE");
 assert.equal((await b("lot_receive_converted",{...receipt,ingredient_id:other,request_id:id()})).status,403);
 assert.equal(Number(await scalar("select count(*) from zp_ingredient_lots where ingredient_id=$1",[ingredient])),4);
 console.log("ZIPPLE_QA_CASE_PARTIAL B3-003 BAR_CONVERSIONS_PASS");
});

test("B2-008 cancellation releases unprepared stock once across professional sales channels",async()=>{
 const {b,ok}=await fixture();
 const table=(await ok("table_create",{label:"QA stock table"})).id;
 const session=await ok("table_open",{table_id:table});
 for(const channel of ["table","counter","takeaway"]){
  const item=await ok("menu_add",{name:"QA stock "+channel,post:"kitchen",price_xaf:500,qty:5});
  const quantity=async()=>Number(await scalar("select available_qty from zp_menu_items where id=$1",[item]));
  const args={channel,request_id:id(),lines:[{item_id:item,qty:2}],...(channel==="table"?{table_session_id:session}:{})};
  const order=(await ok("order_create",args)).id;
  assert.equal(await quantity(),3);
  assert.equal((await ok("order_create",args)).id,order);
  assert.equal(await quantity(),3);
  const cancellation={order_id:order,reason:"Annulation recette QA"};
  assert.equal(await ok("cancel",cancellation),true);
  assert.equal(await quantity(),5);
  assert.equal(await ok("cancel",cancellation),false);
  assert.equal(await quantity(),5);
  assert.equal(await scalar("select status from zp_orders where id=$1",[order]),"cancelled");
  assert.equal(Number(await scalar("select count(*) from zp_order_events where order_id=$1 and event_type='cancel'",[order])),1);
  const prepared=(await ok("order_create",{...args,request_id:id()})).id;
  await ok("line_advance",{order_id:prepared,item_id:item,next:"preparing"});
  await denied(b,"cancel",{order_id:prepared,reason:"Annulation interdite QA"},"CANCELLATION_REQUIRES_REVIEW");
  assert.equal(await quantity(),3);
 }
 const limited=await ok("menu_add",{name:"QA plafond",post:"kitchen",price_xaf:500,qty:5});
 await ok("station_limit",{item_id:limited,limit:3});
 const reserved=(await ok("order_create",{channel:"counter",request_id:id(),lines:[{item_id:limited,qty:2}]})).id;
 assert.equal(Number(await scalar("select sale_limit from zp_menu_items where id=$1",[limited])),1);
 await ok("cancel",{order_id:reserved,reason:"Annulation plafond QA"});
 assert.equal(Number(await scalar("select sale_limit from zp_menu_items where id=$1",[limited])),3);
 const prepared=(await ok("order_create",{channel:"counter",request_id:id(),lines:[{item_id:limited,qty:1}]})).id;
 for(const next of ["preparing","ready"])await ok("line_advance",{order_id:prepared,item_id:limited,next});
 await ok("call_number",{order_id:prepared});
 const noShow={order_id:prepared,reason:"Client non présenté"};
 assert.equal(await ok("no_show",noShow),true);
 assert.equal(await ok("no_show",noShow),true);
 assert.equal(Number(await scalar("select count(*) from zp_order_events where order_id=$1 and event_type='no_show'",[prepared])),1);
 // Prepared portions cannot silently return to sellable stock.
 assert.equal(Number(await scalar("select available_qty from zp_menu_items where id=$1",[limited])),4);
 console.log("ZIPPLE_QA_CASE_PARTIAL B2-008 CHANNEL_CANCELLATION_STOCK_PASS");
});
test("B2-034 accumulated operational grants never imply ERP permissions",async()=>{
 const {org,site,ok}=await fixture(),member=id(),login="qa-staff-"+id(),email=id()+"@example.test",password="Fixture-"+id()+"-Aa9!";
 const created=await fetch(base+"/auth/v1/admin/users",{method:"POST",headers:{apikey:service,authorization:"Bearer "+service,"content-type":"application/json"},body:JSON.stringify({email,password,email_confirm:true})});
 assert.ok(created.ok);
 await db.query("insert into zp_members(id,org_id,auth_user_id,login_id,auth_alias,role_code) values($1,$2,$3,$4,$5,'staff')",[member,org,(await created.json()).id,login,email]);
 await db.query("insert into zp_site_scopes values($1,$2,$3)",[member,org,site]);
 const auth=await call("zipple-n1","login",{identifier:login,password});assert.equal(auth.status,200);
 const staff=(action,body={})=>call("zipple-business",action,{site_id:site,...body},auth.body.access_token);
 const roles=["server","floor","cashier"],caps=["order","serve","cash","floor","table","bill","call"];
 const expected={order:roles,serve:["server","floor"],cash:["cashier"],floor:["floor"],table:["server","floor"],bill:roles,call:roles};
 for(let mask=0;mask<8;mask++){
  const active=roles.filter((_,i)=>mask&(1<<i));
  for(const role of roles)assert.equal(await ok("operational_grant",{member_id:member,role,enabled:active.includes(role)}),true);
  for(const cap of caps)assert.equal(await scalar("select zp_can_operate($1,$2,$3)",[member,site,cap]),expected[cap].some(role=>active.includes(role)),cap+" mask "+mask);
  const snapshot=await staff("snapshot");assert.equal(snapshot.status,active.length?200:403);
  if(active.length)assert.deepEqual([...snapshot.body.data.operation_roles].sort(),[...active].sort());
  for(const action of ["erp_snapshot","ledger_snapshot","procurement_snapshot"])assert.equal((await staff(action)).status,403,action+" mask "+mask);
 }
 const other=id();await db.query("insert into zp_sites values($1,$2,'QA ungranted site',true)",[other,org]);
 assert.equal((await staff("snapshot",{site_id:other})).status,403);
 for(const role of roles)await ok("operational_grant",{member_id:member,role,enabled:false});
 assert.equal((await staff("snapshot")).status,403);
 assert.equal(Number(await scalar("select count(*) from zp_operational_grants where member_id=$1",[member])),0);
 await ok("station_grant",{member_id:member,post:"bar",enabled:true});
 assert.equal(await scalar("select zp_can_prepare($1,$2,'bar',null)",[member,site]),true);
 assert.equal(await scalar("select zp_can_prepare($1,$2,'kitchen',null)",[member,site]),false);
 assert.equal((await staff("erp_snapshot")).status,403);
 await ok("station_grant",{member_id:member,post:"bar",enabled:false});
 assert.equal(await scalar("select zp_can_prepare($1,$2,'bar',null)",[member,site]),false);
 console.log("ZIPPLE_QA_CASE_PARTIAL B2-034 OPERATIONAL_ROLE_COMBINATIONS_PASS");
});

async function guestOrder(f,post="kitchen"){
 const item=await f.ok("menu_add",{name:"QA guest "+id(),post,price_xaf:500,qty:5});
 const table=await f.ok("table_create",{label:"QA guest table "+id().slice(0,8)});
 const session=await f.ok("table_open",{table_id:table.id});
 const opened=await call("zipple-business","guest_open",{qr:table.qr});
 assert.equal(opened.status,200);
 const guest=async(action,body={})=>{
  const response=await fetch(base+"/functions/v1/zipple-business/"+action,{method:"POST",redirect:"error",signal:AbortSignal.timeout(20000),headers:{origin:"https://zipple.test","content-type":"application/json",authorization:"Guest "+opened.body.guest_token},body:JSON.stringify({app_id:"ZIPPLE",...body})});
  return {status:response.status,body:await response.json()};
 };
 const r=await guest("guest_order_create",{site_id:f.site,table_session_id:session,channel:"table",request_id:id(),lines:[{item_id:item,qty:1}]});
 assert.equal(r.status,200);const order=r.body.data.id;
 const serve=async()=>{for(const next of ["preparing","ready","served"])await f.ok("line_advance",{order_id:order,item_id:item,next})};
 return {item,order,guest,serve};
}
test("B2-002 site hierarchy and foreign zone refusal",async()=>{
 const f=await fixture(),other=id();
 await db.query("insert into zp_sites values($1,$2,'QA second site',true)",[other,f.org]);
 await db.query("insert into zp_site_scopes values($1,$2,$3)",[f.member,f.org,other]);
 await f.ok("mode",{site_id:other,space:"snack_bar",bar:false,delivery:false});
 const zone=await f.ok("zone_add",{name:"QA restaurant zone"}),otherZone=await f.ok("zone_add",{site_id:other,name:"QA snack zone"});
 const table=(await f.ok("table_create",{label:"QA restaurant table"})).id;
 await f.ok("table_config",{table_id:table,zone_id:zone,seats:4});
 assert.equal((await f.b("table_config",{table_id:table,zone_id:otherZone,seats:4})).status,403);
 assert.equal(await scalar("select zone_id from zp_tables where id=$1",[table]),zone);
 const otherTable=(await f.ok("table_create",{site_id:other,label:"QA snack table"})).id;
 await f.ok("table_config",{site_id:other,table_id:otherTable,zone_id:otherZone,seats:2});
 const a=await f.ok("floor_snapshot"),b=await f.ok("floor_snapshot",{site_id:other});
 assert.ok(a.tables.some(x=>x.id===table));assert.ok(!a.tables.some(x=>x.id===otherTable));assert.ok(b.tables.some(x=>x.id===otherTable));assert.ok(!b.zones.some(x=>x.id===zone));
 console.log("ZIPPLE_QA_CASE_PARTIAL B2-002 SITE_HIERARCHY_SCOPE_PASS");
});
test("B2-023 early and late service are independently timestamped",async()=>{
 const f=await fixture();
 for(const late of [false,true]){
  const g=await guestOrder(f);
  await db.query("update zp_orders set promised_at=now()+($2::int * interval '1 minute') where id=$1",[g.order,late?-2:20]);
  await g.serve();
  const before=await g.guest("guest_order_read",{order_id:g.order});assert.equal(before.status,200);assert.ok(before.body.data.served_at);assert.equal(before.body.data.guest_served_at,null);
  const confirmed=await g.guest("guest_served",{order_id:g.order});assert.equal(confirmed.status,200);
  assert.equal((await g.guest("guest_served",{order_id:g.order})).body.data,confirmed.body.data);
  const after=await g.guest("guest_order_read",{order_id:g.order});assert.equal(after.status,200);
  assert.equal(Date.parse(after.body.data.served_at),Date.parse(before.body.data.served_at));
  assert.ok(late?after.body.data.service_delta_seconds>0:after.body.data.service_delta_seconds<0);
  assert.equal(Number(await scalar("select count(*) from zp_feedback where order_id=$1",[g.order])),0);
 }
 console.log("ZIPPLE_QA_CASE_PARTIAL B2-023 EARLY_LATE_CONFIRMATION_PASS");
});
test("B2-027 bar format prices and immutable sale amounts",async()=>{
 const f=await fixture();const formats=[["verre",400],["bouteille",1500],["pack",8000],["casier",15000]],orders=[];
 for(const [unit,price] of formats){
  const item=await f.ok("menu_add",{name:"QA "+unit,post:"bar",price_xaf:price,qty:5});
  await f.ok("catalog_base_set",{item_id:item,name:"QA "+unit,sku:"BAR-"+unit,sale_unit:unit,price_xaf:price,reason:"Tarif de recette QA"});
  const order=(await f.ok("order_create",{channel:"counter",request_id:id(),lines:[{item_id:item,qty:1}]})).id;orders.push(order);
  await f.ok("catalog_base_set",{item_id:item,name:"QA "+unit,sku:"BAR-"+unit,sale_unit:unit,price_xaf:price+100,reason:"Révision tarif QA"});
  assert.equal(Number(await scalar("select total_xaf from zp_orders where id=$1",[order])),price);
  assert.equal(await scalar("select sale_unit from zp_menu_items where id=$1",[item]),unit);
  assert.equal(Number(await scalar("select price_xaf from zp_menu_items where id=$1",[item])),price+100);
 }
 const snapshot=await f.ok("station_snapshot");assert.equal(snapshot.lines.filter(x=>orders.includes(x.order_id)&&x.post==="bar").length,4);
 console.log("ZIPPLE_QA_CASE_PARTIAL B2-027 BAR_FORMAT_PRICE_TRACE_PASS");
});
test("B2-036 involved posts, optional reason, cash eligibility and duplicate feedback",async()=>{
 const f=await fixture(),g=await guestOrder(f,"bar");await g.serve();
 const body={order_id:g.order,ratings:[{post:"kitchen",rating:5}]};
 assert.equal((await g.guest("guest_post_feedback",body)).status,409);
 assert.equal((await g.guest("guest_post_feedback",{...body,ratings:[{post:"cash",rating:5}]})).status,409);
 const feedback={order_id:g.order,rating:4,comment:"QA retour",reason:"welcome",ratings:[{post:"bar",rating:4},{post:"service",rating:5}]};
 assert.equal((await g.guest("guest_feedback",feedback)).status,200);
 assert.equal((await g.guest("guest_feedback",{...feedback,rating:1})).body.data,false);
 assert.equal(await scalar("select reason from zp_feedback where order_id=$1",[g.order]),"welcome");
 assert.equal(Number(await scalar("select rating from zp_feedback where order_id=$1",[g.order])),4);
 const cash=await f.ok("cash_open",{opening_xaf:0});
 await f.ok("cash_record",{cash_id:cash,order_id:g.order,request_id:id(),method:"cash",amount_xaf:500,reference:null});
 assert.equal((await g.guest("guest_post_feedback",{...body,ratings:[{post:"cash",rating:4}]})).status,200);
 assert.equal((await g.guest("guest_post_feedback",{...body,ratings:[{post:"cash",rating:1}]})).status,200);
 assert.equal(Number(await scalar("select rating from zp_feedback_posts where order_id=$1 and post='cash'",[g.order])),4);
 const day=await scalar("select (now() at time zone 'Africa/Douala')::date::text");
 const metrics=await f.ok("pilotage",{start:day,end:day});
 const bar=metrics.post_feedback.find(x=>x.post==="bar");assert.equal(Number(bar.review_count),1);assert.equal(bar.sufficient_sample,false);
 console.log("ZIPPLE_QA_CASE_PARTIAL B2-036 FEEDBACK_CASH_AND_SAMPLE_PASS");
});
test("B2-037 operational snapshots show priority, stock, late orders and cash closure",async()=>{
 const f=await fixture(),first=await f.makeOrder(),second=await f.makeOrder();
 await f.ok("order_priority",{order_id:second.order,priority:2,reason:"Priorité de recette"});
 await db.query("update zp_orders set promised_at=now()-interval '2 minutes' where id=$1",[first.order]);
 const station=await f.ok("station_snapshot");assert.equal(station.lines[0].order_id,second.order);assert.equal(station.lines[0].priority,2);
 assert.ok(station.items.some(x=>x.id===first.item&&Number(x.available_qty)===2));
 const day=await scalar("select (now() at time zone 'Africa/Douala')::date::text");
 const metrics=await f.ok("pilotage",{start:day,end:day});assert.ok(Number(metrics.current_late_orders)>=1);
 const cash=await f.ok("cash_open",{opening_xaf:100});
 for(const next of ["preparing","ready","served"])await f.ok("line_advance",{order_id:first.order,item_id:first.item,next});
 await f.ok("cash_record",{cash_id:cash,order_id:first.order,request_id:id(),method:"cash",amount_xaf:500,reference:null});
 await f.ok("cash_close",{cash_id:cash,counted_xaf:600});
 assert.equal((await f.ok("snapshot")).cash_session,null);
 assert.equal(Number((await f.ok("pilotage",{start:day,end:day})).recorded_xaf),500);
 assert.equal(Number(await scalar("select expected_xaf from zp_cash_sessions where id=$1",[cash])),600);
 console.log("ZIPPLE_QA_CASE_PARTIAL B2-037 OPERATIONAL_SNAPSHOT_AND_CASH_PASS");
});

test("B5-011 service satisfaction date and tenant boundaries",async()=>{
 const f=await fixture(),other=await fixture();
 const day=await scalar("select (now() at time zone 'Africa/Douala')::date::text");
 const yesterday=await scalar("select ((now() at time zone 'Africa/Douala')::date-1)::text");
 const g=await guestOrder(f,"bar");await g.serve();
 assert.equal((await g.guest("guest_feedback",{order_id:g.order,rating:4,comment:"QA retour",reason:"welcome",ratings:[{post:"bar",rating:4}]})).status,200);
 const current=await f.ok("pilotage",{start:day,end:day}),prior=await f.ok("pilotage",{start:yesterday,end:yesterday}),isolated=await other.ok("pilotage",{start:day,end:day});
 assert.equal(Number(current.feedback_count),1);assert.equal(Number(current.feedback_average),4);
 assert.equal(Number(prior.feedback_count),0);assert.equal(prior.feedback_average,null);
 assert.equal(Number(isolated.feedback_count),0);assert.equal(isolated.feedback_average,null);
 assert.equal(current.post_feedback.find(x=>x.post==="bar").sufficient_sample,false);
 assert.equal((await f.b("pilotage",{site_id:other.site,start:day,end:day})).status,403);
 console.log("ZIPPLE_QA_CASE_PARTIAL B5-011 PERIOD_TENANT_SAMPLE_PASS");
});
test("B6-022 concurrent final portion and idempotent replay",async()=>{
 const {ok,b}=await fixture();
 const item=await ok("menu_add",{name:"QA portion finale",post:"kitchen",price_xaf:500,qty:1});
 const payloads=[0,1].map(()=>({channel:"counter",request_id:id(),lines:[{item_id:item,qty:1}]}));
 const answers=await Promise.all(payloads.map(p=>b("order_create",p)));
 assert.equal(answers.filter(x=>x.status===200).length,1);
 assert.equal(answers.filter(x=>x.status===409&&x.body.error==="ITEM_UNAVAILABLE").length,1);
 const winner=answers.findIndex(x=>x.status===200);
 assert.equal((await ok("order_create",payloads[winner])).id,answers[winner].body.data.id);
 assert.equal(Number(await scalar("select available_qty from zp_menu_items where id=$1",[item])),0);
 assert.equal(Number(await scalar("select count(*) from zp_order_lines where item_id=$1",[item])),1);
 console.log("ZIPPLE_QA_CASE_PARTIAL B6-022 FINAL_PORTION_CONCURRENT_PASS");
});
test("B4-013 annual subscription continuity and immutable paid period",async()=>{
 const f=await fixture();
 const prior=(await db.query("select id,starts_at::text,ends_at::text from zp_subscription_periods where org_id=$1",[f.org])).rows[0];assert.ok(prior);
 const quote=await f.ok("quote",{plan:"PREMIUM",cadence:"annual",provider:"mtn_momo",request_id:id()});
 assert.equal(Number(quote.amount_xaf),180000);
 const ref=id(),confirm=()=>scalar("select zp_confirm_subscription($1,'mtn_momo',$2,180000,'XAF')",[quote.id,ref]);
 const period=await confirm();assert.equal(await confirm(),period);
 assert.deepEqual((await db.query("select id,starts_at::text,ends_at::text from zp_subscription_periods where id=$1",[prior.id])).rows[0],prior);
 assert.equal(await scalar("select a.starts_at=b.ends_at and a.ends_at=((a.starts_at at time zone 'Africa/Douala')+interval '12 months') at time zone 'Africa/Douala' from zp_subscription_periods a cross join zp_subscription_periods b where a.id=$1 and b.id=$2",[period,prior.id]),true);
 assert.equal(Number(await scalar("select count(*) from zp_subscription_periods where org_id=$1",[f.org])),2);
 assert.equal(await scalar("select zp_paid_plan($1)",[f.org]),"PREMIUM");
 console.log("ZIPPLE_QA_CASE_PARTIAL B4-013 ANNUAL_PERIOD_CONTINUITY_PASS");
});

test("B4-014 professional referral real Edge code, first-paid threshold, annual extension and replay",async()=>{
 const sponsor=await fixture({cadence:"annual"});
 const issue={operation:"professional_referral_issue",request_id:id(),payload:{}};
 await sponsor.ok("workspace_write",issue);await sponsor.ok("workspace_write",issue);
 await sponsor.ok("workspace_write",{...issue,request_id:id()});
 const code=await scalar("select code from zp_professional_referral_codes where org_id=$1",[sponsor.org]);
 assert.match(code,/^ZPR-[A-F0-9]{32}$/);
 assert.equal(Number(await scalar("select count(*) from zp_professional_referral_codes where org_id=$1",[sponsor.org])),1);
 assert.notEqual((await sponsor.b("workspace_write",{operation:"professional_referral_attach",request_id:id(),payload:{code}})).status,200);
 const prior=await scalar("select ends_at::text from zp_subscription_periods where org_id=$1 order by ends_at desc limit 1",[sponsor.org]);
 const unpaid=await fixture({sponsorCode:code,paid:false});
 assert.equal(await scalar("select qualified_intent from zp_referral_links where referred_org=$1",[unpaid.org]),null);
 for(let n=1;n<=10;n++){
  const child=await fixture({sponsorCode:code});
  assert.equal(await scalar("select qualified_intent from zp_referral_links where referred_org=$1",[child.org]),child.premium.id);
  const attach={operation:"professional_referral_attach",request_id:id(),payload:{code}};
  await child.ok("workspace_write",attach);await child.ok("workspace_write",attach);
  if(n===4||n===5||n===10){
   const result=await sponsor.ok("referral_claim");
   assert.equal(Number(result),n===4?0:1);
   assert.equal(Number(await sponsor.ok("referral_claim")),0);
   assert.equal(Number(await scalar("select count(*) from zp_referral_rewards where org_id=$1",[sponsor.org])),Math.floor(n/5));
  }
 }
 const periods=(await db.query("select p.cadence,p.starts_at::text as start,p.ends_at::text as finish,((p.starts_at at time zone 'Africa/Douala')+interval '1 month') at time zone 'Africa/Douala'=p.ends_at as exact_month from zp_referral_rewards r join zp_subscription_periods p on p.id=r.period_id where r.org_id=$1 order by r.wave",[sponsor.org])).rows;
 assert.equal(periods.length,2);assert.equal(periods[0].start,prior);assert.equal(periods[1].start,periods[0].finish);assert.ok(periods.every(p=>p.cadence==="annual"&&p.exact_month));
 console.log("ZIPPLE_QA_CASE_PARTIAL B4-014 PROFESSIONAL_REFERRAL_EDGE_THRESHOLD_PASS");
});
test("B6-017 actual business scope rotation and revocation with remembered session",async()=>{
 const f=await fixture(),other=await fixture();
 const auth=await call("zipple-n1","login",{identifier:f.login,password:f.password,remember_device:true});assert.equal(auth.status,200);assert.ok(auth.body.refresh_token);
 const req=(token,site=f.site)=>call("zipple-business","snapshot",{site_id:site},token);
 assert.equal((await req(auth.body.access_token)).status,200);
 assert.equal((await req(auth.body.access_token,other.site)).status,403);
 const rotated=await call("zipple-n1","refresh",{refresh_token:auth.body.refresh_token});assert.equal(rotated.status,200);assert.ok(rotated.body.refresh_token);
 assert.equal((await call("zipple-n1","refresh",{refresh_token:auth.body.refresh_token})).status,401);
 assert.equal((await req(auth.body.access_token)).status,403);
 assert.equal((await req(rotated.body.access_token)).status,200);
 assert.equal((await call("zipple-n1","logout",{},rotated.body.access_token)).status,200);
 assert.equal((await req(rotated.body.access_token)).status,403);
 assert.equal((await call("zipple-n1","refresh",{refresh_token:rotated.body.refresh_token})).status,401);
 console.log("ZIPPLE_QA_CASE_PARTIAL B6-017 BUSINESS_SESSION_ROTATE_REVOKE_PASS");
});

/* Independent acceptance recovery: each case builds a fresh disposable tenant.
 * No production endpoints, no reuse of earlier PASS markers. */
async function guestCall(action,body={},guestToken=""){
 const response=await fetch(base+"/functions/v1/zipple-business/"+action,{method:"POST",redirect:"error",signal:AbortSignal.timeout(20000),headers:{origin:"https://zipple.test","content-type":"application/json",...(guestToken?{authorization:"Guest "+guestToken}:{})},body:JSON.stringify({app_id:"ZIPPLE",...body})});
 return {status:response.status,body:await response.json()};
}
async function guestTable(f){
 const table=await f.ok("table_create",{label:"QA "+id()});
 assert.match(table.qr,/^[0-9a-f]{64}$/);
 await f.ok("table_open",{table_id:table.id});
 const session=await scalar("select id from zp_table_sessions where table_id=$1 and closed_at is null",[table.id]);assert.ok(session);
 const open=async()=>{const x=await guestCall("guest_open",{site_id:f.site,qr:table.qr});assert.equal(x.status,200);assert.match(x.body.guest_token,/^[0-9a-f]{64}$/);return x.body.guest_token};
 return {table,session,open};
}
test("B2-007 last portion: two independent guests, exact stock and replay",async()=>{
 const f=await fixture(),{session,open}=await guestTable(f);
 const item=await f.ok("menu_add",{name:"Dernière portion QA",post:"kitchen",price_xaf:500,qty:1});
 const tokens=await Promise.all([open(),open()]);assert.notEqual(tokens[0],tokens[1]);
 const payloads=tokens.map(()=>({site_id:f.site,channel:"table",table_session_id:session,request_id:id(),lines:[{item_id:item,qty:1}]}));
 const results=await Promise.all(tokens.map((t,i)=>guestCall("guest_order_create",payloads[i],t)));
 assert.equal(results.filter(x=>x.status===200).length,1);
 assert.equal(results.filter(x=>x.status===409&&x.body.error==="ITEM_UNAVAILABLE").length,1);
 const winner=results.findIndex(x=>x.status===200);
 assert.equal(Number(await scalar("select available_qty from zp_menu_items where id=$1",[item])),0);
 assert.equal(Number(await scalar("select count(*) from zp_order_lines where item_id=$1",[item])),1);
 const retry=await guestCall("guest_order_create",payloads[winner],tokens[winner]);assert.equal(retry.status,200);assert.equal(retry.body.data.id,results[winner].body.data.id);
 assert.equal(Number(await scalar("select count(*) from zp_order_lines where item_id=$1",[item])),1);
 console.log("ZIPPLE_QA_CASE_PASS B2-007");
});
test("B2-005 anonymous menu, table-scoped order and denial of another guest",async()=>{
 const f=await fixture(),{session,open}=await guestTable(f),a=await open(),b=await open();
 const item=await f.ok("menu_add",{name:"Plat invité QA",post:"kitchen",price_xaf:750,qty:3});
 const menu=await guestCall("guest_menu",{site_id:f.site},a);assert.equal(menu.status,200);assert.ok(JSON.stringify(menu.body.data).includes(item));
 const payload={site_id:f.site,channel:"table",table_session_id:session,request_id:id(),lines:[{item_id:item,qty:1}]};
 const order=await guestCall("guest_order_create",payload,a);assert.equal(order.status,200);const orderId=order.body.data.id;
 assert.equal(await scalar("select table_session_id from zp_orders where id=$1",[orderId]),session);
 assert.equal((await guestCall("guest_order_read",{site_id:f.site,order_id:orderId},a)).status,200);
 assert.equal((await guestCall("guest_order_read",{site_id:f.site,order_id:orderId},b)).status,403);
 const other=await guestTable(f);
 assert.notEqual(other.session,session);
 assert.notEqual((await guestCall("guest_order_create",{...payload,table_session_id:other.session,request_id:id()},a)).status,200);
 assert.equal(Number(await scalar("select count(*) from zp_order_lines where item_id=$1",[item])),1);
 console.log("ZIPPLE_QA_CASE_PASS B2-005");
});
test("B2-006 catalog deactivation propagates to guest and rejects stale cart",async()=>{
 const f=await fixture(),{session,open}=await guestTable(f),token=await open();
 const item=await f.ok("menu_add",{name:"Plat désactivé QA",post:"kitchen",price_xaf:600,qty:4});
 const menu=async()=>guestCall("guest_menu",{site_id:f.site},token);
 const before=await menu();assert.equal(before.status,200);assert.ok(JSON.stringify(before.body.data).includes(item));
 await f.ok("catalog_update",{item_id:item,category:"QA",subcategory:"",description:"",variant:"",kind:"standard",prep_minutes:10,low_threshold:0,active:false,available_from:null,available_until:null});
 const after=await menu();assert.equal(after.status,200);assert.ok(!JSON.stringify(after.body.data).includes(item));
 const denied=await guestCall("guest_order_create",{site_id:f.site,channel:"table",table_session_id:session,request_id:id(),lines:[{item_id:item,qty:1}]},token);
 assert.notEqual(denied.status,200);assert.equal(Number(await scalar("select available_qty from zp_menu_items where id=$1",[item])),4);assert.equal(Number(await scalar("select count(*) from zp_order_lines where item_id=$1",[item])),0);
 console.log("ZIPPLE_QA_CASE_PASS B2-006");
});
test("B4-009 exact four prices and only monthly/annual quotes",async()=>{
 const f=await fixture({paid:false});
 for(const [plan,cadence,amount] of [["ACCESS","monthly",5000],["ACCESS","annual",50000],["PREMIUM","monthly",18000],["PREMIUM","annual",180000]]){
  for(const provider of ["mtn_momo","orange_money"]){
   const request_id=id(),payload={plan,cadence,provider,request_id};
   const quote=await f.ok("quote",payload);assert.equal(quote.amount_xaf,amount);assert.equal((await f.ok("quote",payload)).id,quote.id);
   assert.equal(Number(await scalar("select amount_xaf from zp_subscription_intents where id=$1",[quote.id])),amount);
  }
 }
 for(const cadence of ["daily","weekly","quarterly","yearly"])assert.equal((await f.b("quote",{plan:"ACCESS",cadence,provider:"mtn_momo",request_id:id()})).status,400);
 assert.equal(Number(await scalar("select count(*) from zp_subscription_periods where org_id=$1",[f.org])),0);
 console.log("ZIPPLE_QA_CASE_PASS B4-009");
});
test("B2-001 restaurant and snack modes remain scoped to their sites",async()=>{
 const f=await fixture(),snack=id(),restaurant=id();
 for(const [s,name] of [[snack,"Snack QA"],[restaurant,"Restaurant QA"]]){await db.query("insert into zp_sites values($1,$2,$3,true)",[s,f.org,name]);await db.query("insert into zp_site_scopes values($1,$2,$3)",[f.member,f.org,s]);}
 await f.ok("mode",{site_id:snack,space:"snack_bar",bar:false,delivery:false});
 await f.ok("mode",{site_id:restaurant,space:"restaurant",bar:false,delivery:false});
 assert.equal((await f.ok("snapshot")).mode.bar_enabled,true);
 assert.equal((await f.ok("snapshot",{site_id:snack})).mode.space,"snack_bar");
 assert.equal((await f.ok("snapshot",{site_id:restaurant})).mode.bar_enabled,false);
 // A configured mode cannot be silently changed or combined with incompatible features.
 for(const payload of [{space:"snack_bar",bar:true,delivery:false},{space:"snack_bar",bar:false,delivery:true},{space:"restaurant",bar:true,delivery:false}]){
  assert.notEqual((await f.b("mode",{site_id:snack,...payload})).status,200);
 }
 assert.deepEqual((await f.ok("snapshot",{site_id:snack})).mode.space,"snack_bar");
 assert.equal((await f.ok("snapshot",{site_id:snack})).mode.bar_enabled,false);
 assert.equal((await f.ok("snapshot",{site_id:snack})).mode.delivery_enabled,false);
 const foreign=await fixture();
 assert.equal((await f.b("snapshot",{site_id:foreign.site})).status,403);
 assert.equal((await f.b("mode",{site_id:foreign.site,space:"snack_bar",bar:false,delivery:false})).status,403);

 for(const [site_id,post] of [[snack,"bar"],[snack,"kitchen"],[restaurant,"bar"]])assert.notEqual((await f.b("menu_add",{site_id,name:"Poste interdit",post,price_xaf:500,qty:1})).status,200);
 await f.ok("menu_add",{site_id:snack,name:"Snack autorisé",post:"snack",price_xaf:500,qty:1});
 await f.ok("menu_add",{name:"Bar autorisé",post:"bar",price_xaf:500,qty:1});
 assert.equal(Number(await scalar("select count(*) from zp_menu_items where site_id=$1",[snack])),1);
 assert.equal(Number(await scalar("select count(*) from zp_menu_items where site_id=$1",[restaurant])),0);
 // Site creation is a fixture, not a tested commercial UI action.
 console.log("ZIPPLE_QA_CASE_PARTIAL B2-001 SITE_MODE_SCOPE_PASS");
});
