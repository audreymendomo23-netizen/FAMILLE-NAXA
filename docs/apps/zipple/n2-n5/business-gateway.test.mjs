import test from "node:test";import assert from "node:assert/strict";import {createHash,randomUUID} from "node:crypto";import {createBusinessGateway} from "./business-gateway.mjs";
const origin="https://zipple.test",site=randomUUID(),raw="a".repeat(64),digest=createHash("sha256").update(raw).digest("hex");
const request=(action,body={},auth="Bearer "+raw,source=origin)=>new Request(origin+"/zipple-business/"+action,{method:"POST",headers:{origin:source,"content-type":"application/json",authorization:auth},body:JSON.stringify({app_id:"ZIPPLE",site_id:site,...body})});
test("gateway hashes opaque session, uses fixed RPC, refuses exposed confirmation and cross origin",async()=>{const calls=[];const handler=createBusinessGateway({origins:[origin],rpc:async(name,args)=>{calls.push({name,args});return {ok:true}}});assert.equal((await handler(request("snapshot"))).status,200);assert.deepEqual(calls,[{name:"zp_business_snapshot",args:{p_access:digest,p_site:site}}]);assert.equal((await handler(request("confirm_subscription",{verified:true}))).status,403);assert.equal((await handler(request("snapshot",{},"Bearer bad"))).status,401);assert.equal((await handler(request("snapshot",{},"Bearer "+raw,"https://evil.test"))).status,403);assert.equal((await handler(request("guest_open",{qr:raw}))).status,503);assert.equal(calls.length,1)});
test("order ignores client pricing, rejects noninteger qty and delivery",async()=>{let seen;const handler=createBusinessGateway({origins:[origin],rpc:async(name,args)=>{seen={name,args};return {id:randomUUID()}}});const item=randomUUID(),key=randomUUID();assert.equal((await handler(request("order_create",{channel:"counter",request_id:key,lines:[{item_id:item,qty:2,price_xaf:1}]}))).status,200);assert.deepEqual(seen.args.p_lines,[{item_id:item,qty:2}]);assert.equal((await handler(request("order_create",{channel:"counter",request_id:key,lines:[{item_id:item,qty:-1}]}))).status,400);assert.equal((await handler(request("order_create",{channel:"delivery",request_id:key,lines:[{item_id:item,qty:1}]}))).status,400)});

test("guest open must pass persisted guard and never creates session on refusal",async()=>{const calls=[];const handler=createBusinessGateway({origins:[origin],allowGuestOpen:true,rpc:async(name,args)=>{calls.push({name,args});return false}});const result=await handler(request("guest_open",{qr:raw},""));assert.equal(result.status,429);assert.deepEqual(calls,[{name:"zp_guest_open_guard",args:{p_qr_hash:digest}}]);});
test("guest open uses opaque tokens and separate guard",async()=>{const calls=[];const handler=createBusinessGateway({origins:[origin],allowGuestOpen:true,rpc:async(name,args)=>{calls.push({name,args});return name==="zp_guest_open_guard"?true:name==="zp_guest_menu"?{site_id:site}:randomUUID()}});const response=await handler(request("guest_open",{qr:raw},""));assert.equal(response.status,200);const value=await response.json();assert.match(value.guest_token,/^[0-9a-f]{64}$/);assert.equal(calls[1].args.p_guest_hash,createHash("sha256").update(value.guest_token).digest("hex"));assert.equal(calls[0].args.p_qr_hash,digest);assert.equal(calls[2].name,"zp_guest_menu");assert.equal(response.headers.get("cache-control"),"no-store");});

test("multi-line purchase gateway rejects invalid quantities and passes normalized lines to existing scoped RPC",async()=>{
 let seen;const handler=createBusinessGateway({origins:[origin],rpc:async(name,args)=>{seen={name,args};return {id:randomUUID(),purchase_ids:[randomUUID(),randomUUID()]}}});
 const item=randomUUID(),line={ingredient_id:item,qty_milli:1000,total_xaf:300};
 const body={supplier_id:randomUUID(),request_id:randomUUID(),reference:"BC-2",lines:[line,{...line,total_xaf:400}]};
 assert.equal((await handler(request("purchase_batch_create",body))).status,200);assert.equal(seen.name,"zp_purchase_batch_create");assert.deepEqual(seen.args.p_lines,body.lines);assert.equal(seen.args.p_access,digest);
 assert.equal((await handler(request("purchase_batch_create",{...body,lines:[line]}))).status,400);
 assert.equal((await handler(request("purchase_batch_create",{...body,lines:[line,{...line,qty_milli:0}]}))).status,400);
});

test("converted purchases and receipt forward exact RPC names, units, site and idempotency",async()=>{let seen;const resultId=randomUUID(),handler=createBusinessGateway({origins:[origin],rpc:async(name,args)=>{seen={name,args};return resultId}});const supplier_id=randomUUID(),ingredient_id=randomUUID(),conversion_id=randomUUID(),request_id=randomUUID();const body={supplier_id,ingredient_id,conversion_id,request_id,reference:"ACH-CONV-EDGE",qty_milli:2000,total_xaf:10000};let r=await handler(request("purchase_create_converted",body));assert.equal(r.status,200);assert.equal((await r.json()).data,resultId);assert.deepEqual(seen,{name:"zp_purchase_create_converted",args:{p_access:digest,p_site:site,p_supplier:supplier_id,p_ingredient:ingredient_id,p_conversion:conversion_id,p_request:request_id,p_ref:body.reference,p_qty:2000,p_total:10000}});r=await handler(request("purchase_receive_converted",{purchase_id:resultId,conversion_id,request_id,label:"LOT-CONV-EDGE",qty_milli:1000,expires_on:null}));assert.equal(r.status,200);assert.deepEqual(seen,{name:"zp_purchase_receive_converted",args:{p_access:digest,p_site:site,p_purchase:resultId,p_conversion:conversion_id,p_request:request_id,p_label:"LOT-CONV-EDGE",p_qty:1000,p_expiry:null}});assert.equal((await handler(request("purchase_create_converted",{...body,qty_milli:0}))).status,400);});

const merchantSms = amount => "Payment de 237699123456 Commerce par 237677123456 Client reussi. Informations detaillees: ID transaction: OM.A12345, Montant transaction: " + amount + " FCFA";
const mtnCredit = (amount, date) => "You have received " + amount + " XAF from Client (237677123456) to your Mobile Money account at " + date + ". Financial transaction ID: MTN-A12345";
const mtnDebit = (amount, date) => "Your payment of " + amount + " XAF to Commerce (237699123456) was successfully completed at " + date + ". Financial transaction ID: MTN-A12345";
const receiverRequest = (channel, sender, sms) => new Request(origin + "/zipple-business/sms_delivery_receive", {
  method: "POST",
  headers: {"content-type": "application/json", authorization: "Receiver " + raw},
  body: JSON.stringify({app_id: "ZIPPLE", channel, sender, sms}),
});
const payerRequest = (channel, sms) => request("guest_delivery_payment", {
  delivery: true, operation: "declare", consent: true,
  order_id: randomUUID(), intent_id: randomUUID(), channel, sms,
}, "Guest " + raw);

test("trusted receiver sends exact whole FCFA amounts and normalized proof to RPC", async () => {
  const calls = [];
  const handler = createBusinessGateway({
    origins: [origin],
    rpc: async (name, args) => { calls.push({name, args}); return {status: "received"}; },
  });
  const orange = merchantSms("1 500");
  const mtn = mtnCredit("1,500", "2026-12-03 12:30:45");
  assert.equal((await handler(receiverRequest("orange_money", "OrangeMoney", orange))).status, 200);
  assert.equal((await handler(receiverRequest("mtn_momo", "MobileMoney", mtn))).status, 200);
  assert.deepEqual(calls, [
    {name: "zp_delivery_receive_sms", args: {
      p_device_hash: digest, p_channel: "orange_money", p_reference: "OMA12345", p_amount: 1500,
      p_payer_tail: "677123456", p_merchant_tail: "699123456", p_provider_at: null,
      p_sms_hash: createHash("sha256").update(orange).digest("hex"),
    }},
    {name: "zp_delivery_receive_sms", args: {
      p_device_hash: digest, p_channel: "mtn_momo", p_reference: "MTNA12345", p_amount: 1500,
      p_payer_tail: "677123456", p_merchant_tail: null, p_provider_at: "2026-12-03T11:30:45.000Z",
      p_sms_hash: createHash("sha256").update(mtn).digest("hex"),
    }},
  ]);
});

test("delivery SMS rejects ambiguous amounts, invalid MTN dates and secret codes before RPC", async () => {
  const calls = [];
  const handler = createBusinessGateway({
    origins: [origin], allowGuestOpen: true,
    rpc: async (name, args) => { calls.push({name, args}); return {status: "received"}; },
  });
  const invalid = [
    receiverRequest("orange_money", "OrangeMoney", merchantSms("1.00")),
    receiverRequest("orange_money", "OrangeMoney", merchantSms("1,00")),
    receiverRequest("orange_money", "OrangeMoney", merchantSms("1 50")),
    receiverRequest("orange_money", "OrangeMoney", merchantSms("1,000.000")),
    receiverRequest("orange_money", "OrangeMoney", merchantSms("1500") + " OTP : 123456"),
    receiverRequest("mtn_momo", "MobileMoney", mtnCredit("1500", "2026-02-30 12:30:45")),
    payerRequest("mtn_momo", mtnDebit("1500", "2026-02-30 12:30:45")),
    payerRequest("mtn_momo", mtnDebit("1.00", "2026-12-03 12:30:45")),
    payerRequest("mtn_momo", mtnDebit("1500", "2026-12-03 12:30:45") + " Code secret : 4321"),
  ];
  for (const input of invalid) assert.equal((await handler(input)).status, 400);
  assert.deepEqual(calls, []);
});

test("MTN payer declaration accepts supported French and English forms without recognizing payment itself", async () => {
  const calls = [];
  const handler = createBusinessGateway({
    origins: [origin], allowGuestOpen: true,
    rpc: async (name, args) => {
      calls.push({name, args});
      return {status: name === "zp_delivery_guest_payment" ? "declaration_received" : "waiting_for_merchant_sms"};
    },
  });
  const date = "2026-12-03 12:30:45";
  const examples = [
    mtnDebit("1.500", date),
    "Votre paiement de 1 500 XAF a Commerce (237699123456) a ete finalise a " + date + ". Identifiant de transaction financiere: MTN-A12345",
  ];
  for (const sms of examples) {
    const response = await handler(payerRequest("mtn_momo", sms));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {data: {status: "waiting_for_merchant_sms"}});
  }
  assert.deepEqual(calls.map(call => call.name), [
    "zp_delivery_guest_payment", "zp_delivery_guest_reconcile",
    "zp_delivery_guest_payment", "zp_delivery_guest_reconcile",
  ]);
  for (const [index, call] of [calls[0], calls[2]].entries()) {
    const {intent_id, ...proof} = call.args.p_payload;
    assert.match(intent_id, /^[0-9a-f-]{36}$/);
    assert.deepEqual(proof, {
      channel: "mtn_momo", amount: 1500, reference: "MTNA12345",
      payer_tail: null, merchant_tail: "699123456", occurred_at: "2026-12-03T11:30:45.000Z",
      sms_hash: createHash("sha256").update(examples[index]).digest("hex"),
    });
  }
});

test("own preferences gateway derives scope from bearer, refuses guest and injected identity",async()=>{
 const calls=[];const handler=createBusinessGateway({origins:[origin],rpc:async(name,args)=>{calls.push({name,args});return {photo:null,large_text:false}}});
 assert.equal((await handler(request("own_preferences",{operation:"get"}))).status,200);
 assert.deepEqual(calls[0],{name:"zp_own_preferences",args:{p_access:digest,p_site:site,p_op:"get",p_photo:null,p_large_text:null}});
 assert.equal((await handler(request("own_preferences",{operation:"set_accessibility",large_text:true}))).status,200);
 assert.equal(calls[1].args.p_large_text,true);
 assert.equal((await handler(request("own_preferences",{operation:"delete_photo"}))).status,200);
 for(const body of [{operation:"get",member_id:randomUUID()},{operation:"get",org_id:randomUUID()},{operation:"set_accessibility",large_text:"true"},{operation:"put_photo",photo:"data:image/svg+xml;base64,AAAA"},{operation:"put_photo",photo:"A".repeat(349532)},{operation:"delete_photo",photo:"AAAA"}])assert.equal((await handler(request("own_preferences",body))).status,400);
 assert.equal((await handler(request("own_preferences",{operation:"get"},"Guest "+raw))).status,401);
 assert.equal(calls.length,3);
});
test("avatar structural validation rejects wrong dimensions and metadata",async()=>{
 const calls=[];const handler=createBusinessGateway({origins:[origin],rpc:async(name,args)=>{calls.push(args);return {photo:args.p_photo,large_text:false}}});
 // Structural gateway fixture only; not a decoded photograph.
 const jpeg=(w=384,metadata=false)=>Buffer.from([255,216,...(metadata?[255,225,0,4,0,0]:[]),255,192,0,11,8,1,128,w>>8,w&255,1,1,17,0,255,218,0,8,1,1,0,0,63,0,0,255,217]).toString("base64");
 assert.equal((await handler(request("own_preferences",{operation:"put_photo",photo:jpeg()}))).status,200);
 assert.equal((await handler(request("own_preferences",{operation:"put_photo",photo:jpeg(500)}))).status,400);
 assert.equal((await handler(request("own_preferences",{operation:"put_photo",photo:jpeg(384,true)}))).status,400);
 assert.equal(calls.length,1);
});

test("personal history only exposes own scoped events and refuses caller identity",async()=>{
 const calls=[];const handler=createBusinessGateway({origins:[origin],rpc:async(name,args)=>{calls.push({name,args});return {events:[]}}});
 assert.equal((await handler(request("own_history"))).status,200);
 assert.deepEqual(calls,[{name:"zp_own_history",args:{p_access:digest,p_site:site}}]);
 for(const body of [{member_id:randomUUID()},{org_id:randomUUID()},{limit:1000}])assert.equal((await handler(request("own_history",body))).status,400);
 assert.equal((await handler(request("own_history",{},"Guest "+raw))).status,401);
 assert.equal(calls.length,1);
});

test("collaboration candidate disabled by default and admitted selection derives identity from Guest token",async()=>{
 const calls=[];const rpc=async(name,args)=>{calls.push({name,args});return {enabled:true,approved:false}};
 const guest=(action,body={},authorization="Guest "+raw)=>new Request(origin+"/zipple-business/"+action,{method:"POST",headers:{origin,"content-type":"application/json",authorization},body:JSON.stringify({app_id:"ZIPPLE",...body})});
 const off=createBusinessGateway({rpc,origins:[origin],allowGuestOpen:true});
 assert.equal((await off(guest("guest_collaboration_admission"))).status,403);
 assert.equal((await off(request("collaboration_activate",{table_session_id:site}))).status,403);
 assert.equal(calls.length,0);
 const on=createBusinessGateway({rpc,origins:[origin],allowGuestOpen:true,allowCollaborationCandidate:true});
 assert.equal((await on(guest("guest_collaboration_admission"))).status,200);
 assert.equal((await on(guest("guest_collaboration_select",{mode:"M3"}))).status,200);
 assert.deepEqual(calls.slice(0,2),[{name:"zp_collaboration_guest_admission",args:{p_guest_hash:digest}},{name:"zp_collaboration_select_admitted",args:{p_guest_hash:digest,p_mode:"M3"}}]);
 assert.equal((await on(guest("guest_collaboration_select",{mode:"M4"}))).status,400);
 assert.equal((await on(guest("guest_collaboration_select",{mode:"M3",guest_id:site}))).status,400);
 assert.equal((await on(guest("guest_collaboration_admission",{},"Bearer "+raw))).status,401);
 assert.equal((await on(request("collaboration_approve",{table_session_id:site,challenge:site}))).status,200);
 assert.deepEqual(calls[2],{name:"zp_collaboration_approve",args:{p_access:digest,p_site:site,p_session:site,p_challenge:site}});
 assert.equal((await on(request("collaboration_approve",{table_session_id:site,challenge:site,member_id:site}))).status,400);
 assert.equal(calls.length,3);
});

test("collaborative settlement requires exact order ids and remains off by default",async()=>{
 const calls=[];const rpc=async(name,args)=>{calls.push({name,args});return site};
 const body={cash_id:site,table_session_id:site,request_id:site,method:"cash",amount_xaf:15000,reference:null,order_ids:[site]};
 const off=createBusinessGateway({rpc,origins:[origin]});
 assert.equal((await off(request("collaboration_collect",body))).status,403);
 const on=createBusinessGateway({rpc,origins:[origin],allowCollaborationCandidate:true});
 assert.equal((await on(request("collaboration_bill",{table_session_id:site}))).status,200);
 assert.equal((await on(request("collaboration_collect",body))).status,200);
 assert.deepEqual(calls[1],{name:"zp_collaboration_collect",args:{p_access:digest,p_site:site,p_cash:site,p_session:site,p_request:site,p_method:"cash",p_amount:15000,p_ref:null,p_expected_orders:[site]}});
 assert.equal((await on(request("collaboration_collect",{...body,order_ids:[site,site]}))).status,400);
 assert.equal((await on(request("collaboration_collect",{...body,order_ids:[]}))).status,400);
 assert.equal((await on(request("collaboration_collect",{...body,member_id:site}))).status,400);
 assert.equal(calls.length,2);
});

test("guest collaborative bill is gated and only accepts the authenticated guest scope",async()=>{
 const calls=[];const rpc=async(name,args)=>{calls.push({name,args});return {enabled:false}};
 const guest=(body={},authorization="Guest "+raw)=>new Request(origin+"/zipple-business/guest_collaboration_bill",{method:"POST",headers:{origin,"content-type":"application/json",authorization},body:JSON.stringify({app_id:"ZIPPLE",...body})});
 const off=createBusinessGateway({rpc,origins:[origin],allowGuestOpen:true});
 assert.equal((await off(guest())).status,403);
 const on=createBusinessGateway({rpc,origins:[origin],allowGuestOpen:true,allowCollaborationCandidate:true});
 assert.equal((await on(guest())).status,200);
 assert.deepEqual(calls,[{name:"zp_collaboration_guest_bill",args:{p_guest_hash:digest}}]);
 assert.equal((await on(guest({table_session_id:site}))).status,400);
 assert.equal((await on(guest({guest_id:site}))).status,400);
 assert.equal((await on(guest({},"Bearer "+raw))).status,401);
 assert.equal(calls.length,1);
});

test("recovery and committed history require candidate opt-in and exact professional scope",async()=>{
 const calls=[];const rpc=async(name,args)=>{calls.push({name,args});return name==="zp_collaboration_recover_atomic"?true:{collections:[]}};
 const off=createBusinessGateway({rpc,origins:[origin]});
 assert.equal((await off(request("collaboration_collection_history"))).status,403);
 const on=createBusinessGateway({rpc,origins:[origin],allowCollaborationCandidate:true});
 assert.equal((await on(request("collaboration_collection_history"))).status,200);
 assert.deepEqual(calls[0],{name:"zp_collaboration_collection_history",args:{p_access:digest,p_site:site}});
 const body={table_session_id:site,challenge:site,request_id:site,reason:"Lost device"};
 assert.equal((await on(request("collaboration_recover",body))).status,200);
 assert.deepEqual(calls[1],{name:"zp_collaboration_recover_atomic",args:{p_access:digest,p_site:site,p_session:site,p_challenge:site,p_request:site,p_reason:"Lost device"}});
 assert.equal((await on(request("collaboration_recover",{...body,guest_id:site}))).status,400);
 assert.equal((await on(request("collaboration_collection_history",{member_id:site}))).status,400);
 assert.equal(calls.length,2);
});

test("experience context is candidate-gated, token and site scoped, not a role grant",async()=>{
 const calls=[];const rpc=async(name,args)=>{calls.push({name,args});return {space:"restaurant",role:"staff",operation_roles:[]}};
 const off=createBusinessGateway({rpc,origins:[origin]});
 assert.equal((await off(request("experience_context"))).status,403);
 const on=createBusinessGateway({rpc,origins:[origin],allowExperienceCandidate:true});
 assert.equal((await on(request("experience_context"))).status,200);
 assert.deepEqual(calls,[{name:"zp_experience_context",args:{p_access:digest,p_site:site}}]);
 assert.equal((await on(request("experience_context",{role:"promoteur"}))).status,400);
 assert.equal((await on(request("experience_context",{},"Guest "+raw))).status,401);
 assert.equal(calls.length,1);
});

test("exact collection status is read-only, scoped and candidate gated",async()=>{
 const calls=[];const rpc=async(name,args)=>{calls.push({name,args});return {status:"unknown"}};
 const off=createBusinessGateway({rpc,origins:[origin]});
 const on=createBusinessGateway({rpc,origins:[origin],allowCollaborationCandidate:true});
 assert.equal((await off(request("collaboration_collection_status",{request_id:site}))).status,403);
 assert.equal((await on(request("collaboration_collection_status",{request_id:site}))).status,200);
 assert.deepEqual(calls,[{name:"zp_collaboration_collection_status",args:{p_access:digest,p_site:site,p_request:site}}]);
 assert.equal((await on(request("collaboration_collection_status",{request_id:site,member_id:site}))).status,400);
 assert.equal((await on(request("collaboration_collection_status",{request_id:"invalid"}))).status,400);
 assert.equal(calls.length,1);
});

test("specialist delegation is isolated from existing operational grants",async()=>{
 const calls=[];const rpc=async(name,args)=>{calls.push({name,args});return true};
 const off=createBusinessGateway({rpc,origins:[origin]});
 const on=createBusinessGateway({rpc,origins:[origin],allowExperienceCandidate:true});
 const body={member_id:site,role:"stock",enabled:true};
 assert.equal((await off(request("specialist_grant",body))).status,403);
 assert.equal((await off(request("specialist_workspace"))).status,403);
 assert.equal((await on(request("specialist_workspace"))).status,200);
 assert.equal((await on(request("specialist_grant",body))).status,200);
 assert.deepEqual(calls,[{name:"zp_specialist_workspace",args:{p_access:digest,p_site:site}},{name:"zp_specialist_grant",args:{p_access:digest,p_site:site,p_member:site,p_role:"stock",p_enabled:true}}]);
 for(const invalid of [{...body,role:"manager"},{...body,enabled:"true"},{...body,org_id:site}])assert.equal((await on(request("specialist_grant",invalid))).status,400);
 assert.equal((await on(request("specialist_workspace",{member_id:site}))).status,400);
 assert.equal(calls.length,2);
});

test("durable collaboration intention routes preserve exact scope and candidate guard",async()=>{
 const calls=[];const rpc=async(name,args)=>{calls.push({name,args});return true};
 const off=createBusinessGateway({rpc,origins:[origin]});
 const on=createBusinessGateway({rpc,origins:[origin],allowCollaborationCandidate:true});
 const body={table_session_id:site,cash_id:site,method:"cash",reference:null,amount_xaf:15000,order_ids:[site],request_id:site};
 assert.equal((await off(request("collaboration_intent_prepare",body))).status,403);
 assert.equal((await on(request("collaboration_intent_prepare",body))).status,200);
 assert.equal((await on(request("collaboration_intent_resume",{request_id:site}))).status,200);
 assert.equal((await on(request("collaboration_intent_list"))).status,200);
 assert.deepEqual(calls.map(c=>c.name),["zp_collaboration_intent_prepare","zp_collaboration_intent_resume","zp_collaboration_intent_list"]);
 assert.equal((await on(request("collaboration_intent_resume",{request_id:site,amount_xaf:1}))).status,400);
 assert.equal((await on(request("collaboration_intent_list",{member_id:site}))).status,400);
 assert.equal(calls.length,3);
});

test("specialist count and assigned task actions are exact and opt-in",async()=>{
 const calls=[];const rpc=async(name,args)=>{calls.push({name,args});return true};
 const off=createBusinessGateway({rpc,origins:[origin]});const on=createBusinessGateway({rpc,origins:[origin],allowExperienceCandidate:true});
 const count={lot_id:site,request_id:site,expected_milli:1000,counted_milli:900,reason:"Physical count"};
 const task={work_id:site,request_id:site,role:"security",expected_state:"open",note:"Round started"};
 assert.equal((await off(request("specialist_count_submit",count))).status,403);
 assert.equal((await on(request("specialist_count_submit",count))).status,200);
 assert.equal((await on(request("specialist_count_submit",{...count,cost_xaf:1}))).status,400);
 assert.equal((await on(request("specialist_task_advance",task))).status,200);
 assert.equal((await on(request("specialist_task_advance",{...task,role:"manager"}))).status,400);
 assert.equal((await on(request("specialist_count_decide",{count_id:site,decision:"approved",evidence:"Checked count"}))).status,200);
 assert.deepEqual(calls.map(x=>x.name),["zp_specialist_count_submit","zp_specialist_task_advance","zp_specialist_count_decide"]);
});

test("accountant sales and multisite routes remain scoped candidate-only",async()=>{
 const calls=[];const rpc=async(name,args)=>{calls.push({name,args});return true};
 const off=createBusinessGateway({rpc,origins:[origin]});const on=createBusinessGateway({rpc,origins:[origin],allowExperienceCandidate:true});
 const range={from:"2026-12-01",to:"2026-12-08"};
 assert.equal((await off(request("accountant_workspace",range))).status,403);
 assert.equal((await on(request("accountant_workspace",range))).status,200);
 assert.equal((await on(request("accountant_workspace",{...range,org_id:site}))).status,400);
 assert.equal((await on(request("sales_assign",{member_id:site,customer_id:site,enabled:true}))).status,200);
 assert.equal((await on(request("sales_workspace",{member_id:site}))).status,400);
 assert.equal((await on(request("experience_multisite",range))).status,200);
 assert.deepEqual(calls.map(x=>x.name),["zp_accountant_workspace","zp_sales_assign","zp_experience_multisite"]);
});

test("supervised intent release is opt-in and requires explicit no-funds attestation",async()=>{
 const calls=[];const rpc=async(name,args)=>{calls.push({name,args});return true};
 const off=createBusinessGateway({rpc,origins:[origin]});const on=createBusinessGateway({rpc,origins:[origin],allowCollaborationCandidate:true});
 const body={member_id:site,request_id:site,no_funds_retained:true,reason:"Verified no funds retained"};
 assert.equal((await off(request("collaboration_review_release",body))).status,403);
 assert.equal((await on(request("collaboration_review_release",{...body,no_funds_retained:false}))).status,400);
 assert.equal((await on(request("collaboration_review_release",body))).status,200);
 assert.equal((await on(request("collaboration_review_list"))).status,200);
 assert.deepEqual(calls.map(x=>x.name),["zp_collaboration_review_release","zp_collaboration_review_list"]);
});

test("collaborative participant list and revocation are candidate-only and strict",async()=>{
 const calls=[];const rpc=async(name,args)=>{calls.push({name,args});return true};
 const off=createBusinessGateway({rpc,origins:[origin]});const on=createBusinessGateway({rpc,origins:[origin],allowCollaborationCandidate:true});
 const body={table_session_id:site,guest_id:site,reason:"Device withdrawn"};
 assert.equal((await off(request("collaboration_revoke",body))).status,403);
 assert.equal((await on(request("collaboration_revoke",{...body,reason:"a"}))).status,400);
 assert.equal((await on(request("collaboration_revoke",body))).status,200);
 assert.equal((await on(request("collaboration_participants",{table_session_id:site}))).status,200);
 assert.deepEqual(calls.map(x=>x.name),["zp_collaboration_revoke","zp_collaboration_participants"]);
});

test("transparent product media is candidate gated, bounded and rejects malformed PNG before RPC",async()=>{const calls=[];const item=randomUUID();const body={operation:"cutout",revision:1,item_id:item,image:"iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAYAAABccqhmAAABPklEQVR42u3UMQ0AAAjAMKQhDedggI+LpE1mYdGVfSmAvwwADMAAwAAMAAzAAMAADAAMwADAAAwADMAAwAAMAAzAAMAAAAMADAAwAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADYDFNQvh9e5MnvAAAAAElFTkSuQmCC"};const disabled=createBusinessGateway({origins:[origin],rpc:async()=>{throw Error("not allowed")}});assert.equal((await disabled(request("site_design_write",body))).status,403);const h=createBusinessGateway({origins:[origin],allowExperienceCandidate:true,rpc:async(name,args)=>{calls.push({name,args});return {revision:2}}});assert.equal((await h(request("site_design_write",body))).status,200);assert.equal(calls[0].name,"zp_site_design_write");assert.equal(calls[0].args.p_item,item);assert.equal((await h(request("site_design_write",{...body,image:"bm90IGEgcG5n"}))).status,400);assert.equal(calls.length,1)});


test("durable collaboration review and released intent are explicit conflicts without exposing arbitrary SQL errors",async()=>{
 for(const code of ["COLLABORATION_REVIEW_REQUIRED","COLLABORATION_INTENT_RELEASED","PRIVATE_DATABASE_DETAIL"]){
  const rpc=async()=>{throw Error(code)};
  const handler=createBusinessGateway({rpc,origins:[origin],allowCollaborationCandidate:true});
  const response=await handler(request("collaboration_intent_resume",{request_id:site}));
  const expected=code==="PRIVATE_DATABASE_DETAIL"?{status:503,error:"OPERATION_UNAVAILABLE"}:{status:409,error:code};
  assert.equal(response.status,expected.status);assert.deepEqual(await response.json(),{error:expected.error});
 }
});

test("ZIPPLE delivery consent, isolated request, interrupted reconciliation and POS handoff",async()=>{
 const calls=[];
 const handler=createBusinessGateway({origins:[origin],allowGuestOpen:true,rpc:async(name,args)=>{
   calls.push({name,args});
   if(name==="zp_delivery_guest_payment")return {status:args.p_action==="declare"?"declaration_received":"waiting_for_merchant_sms"};
   if(calls.length===2)throw Error("offline");
   return {status:"financially_confirmed_waiting_pos"};
 }});
 const order_id=randomUUID(),intent_id=randomUUID();
 const body={delivery:true,order_id,intent_id,channel:"mtn_momo",operation:"declare",sms:mtnDebit("1500","2026-12-03 12:30:45")};
 const send=data=>handler(request("guest_delivery_payment",data,"Guest "+raw));
 assert.notEqual((await send(body)).status,200);
 assert.equal(calls.length,0);
 const response=await send({...body,consent:true});
 assert.equal((await response.json()).data.status,"declaration_received");
 assert.equal(calls[0].args.p_public_request,order_id);
 assert.equal(calls[0].args.p_payload.intent_id,intent_id);
 assert.ok(!JSON.stringify(calls).includes(body.sms));
 const follow=await send({delivery:true,order_id,operation:"status"});
 assert.equal((await follow.json()).data.status,"financially_confirmed_waiting_pos");
 assert.equal(calls.filter(x=>x.args.p_action==="declare").length,1);
});

test("DSF uses caller scope, feature guard, two hashes and revision without attachments",async()=>{
 const calls=[];
 const rpc=async(name,args)=>{calls.push({name,args});return {revision:1}};
 const off=createBusinessGateway({origins:[origin],rpc});
 const on=createBusinessGateway({origins:[origin],rpc,allowExperienceCandidate:true});
 const read={site_id:site,year:2025,regime:"Normal"};
 const write={...read,expected:0,pdf:"a".repeat(64),workbook:"b".repeat(64)};
 assert.equal((await off(request("dsf_receipt",read))).status,403);
 for(const invalid of [{...write,expected:-1},{...read,org_id:site},{...write,pdf:"%PDF"},{...write,regime:"Other"},{...write,pdf:write.workbook}]){
   assert.equal((await on(request("dsf_receipt",invalid))).status,400);
 }
 assert.equal(calls.length,0);
 for(const body of [read,write])assert.equal((await on(request("dsf_receipt",body))).status,200);
 assert.equal(calls[0].args.p_pdf,null);
 assert.equal(calls[1].args.p_access,digest);
 assert.equal(calls[1].args.p_site,site);
 assert.equal((await on(request("dsf_access",{site_id:site,member_id:randomUUID(),enabled:true}))).status,200);
 assert.equal(calls[2].name,"zp_dsf_access");
});
