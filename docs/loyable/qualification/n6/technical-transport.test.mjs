import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {createFcmTransport} from "./fcm-transport.mjs";
import {createNaxaTransport,dispatchExternal} from "./naxa-transport.mjs";
import {destinationReceiver} from "./naxa-receiver.mjs";
import {dispatchNotification,dispatchMission,runBusinessCycle} from "./delivery-worker.mjs";
const secret="synthetic-test-key-only-0123456789abcdef";
const id=randomUUID(),device=randomUUID();
test("bridge signed roundtrip, destination mapping and collision",async()=>{
 for(const [destination,fn] of [["naxa_support","ly_bridge_naxa_receive"],["naxa_services","ly_bridge_ns_receive"]]){
  const receipts=new Map();
  const receive=destinationReceiver({destination,secret,rpc:async(name,{p_id,p})=>{assert.equal(name,fn);const old=receipts.get(p_id);if(old)return old===JSON.stringify(p)?p_id:null;receipts.set(p_id,JSON.stringify(p));return p_id}});
  const make=(key=secret,mutate=x=>x)=>createNaxaTransport({url:"https://fixture.invalid/inbound",secret:key,fetcher:(url,init)=>receive(new Request(url,mutate(init)))});
  const payload={app:"loyable",kind:"fixture"};const opts={idempotencyKey:id};
  assert.deepEqual(await make()(payload,opts),{outcome:"acknowledged",remoteRef:id});
  assert.equal((await make()(payload,opts)).outcome,"acknowledged");assert.equal(receipts.size,1);
  assert.equal((await make()({...payload,kind:"collision"},opts)).outcome,"failed");
  assert.equal((await make(secret+"wrong")(payload,opts)).outcome,"failed");
  assert.equal((await make(secret,init=>({...init,body:JSON.stringify({...payload,kind:"tampered"})}))(payload,opts)).outcome,"failed");
  assert.equal(receipts.size,1);
 }
});
test("bridge rejects false ack and insecure endpoints",async()=>{
 assert.throws(()=>createNaxaTransport({url:"http://fixture.invalid",secret}));
 const tx=createNaxaTransport({url:"https://fixture.invalid",secret,fetcher:async()=>Response.json({acknowledged:true,idempotency_key:randomUUID(),remote_ref:id})});
 assert.equal((await tx({app:"loyable"},{idempotencyKey:id})).outcome,"unknown");
});
test("fcm generic payload and invalid-token cleanup",async()=>{
 const calls=[];const rpc=async(name,args)=>{calls.push([name,args]);if(name==="ly_n6_push_targets")return [{device_id:device,token:"fixture-token"}];if(name==="ly_n6_delivery_authorize")return true;if(name==="ly_n6_push_invalid")return true;throw Error(name)};
 let response=Response.json({name:"projects/loyable-5a66e/messages/fixture"}),sent=0;
 const transport=createFcmTransport({rpc,accessToken:async()=>"fixture-bearer",fetcher:async(url,init)=>{sent++;assert.equal(url,"https://fcm.googleapis.com/v1/projects/loyable-5a66e/messages:send");const msg=JSON.parse(init.body).message;assert.deepEqual(msg.data,{app:"loyable",kind:"inbox"});assert.equal(msg.token,"fixture-token");assert.equal(Object.hasOwn(msg,"notification"),false);return response}});
 assert.equal((await transport({attemptId:id})).outcome,"accepted");
 response=Response.json({error:{details:[{errorCode:"UNREGISTERED"}]}},{status:404});
 assert.equal((await transport({attemptId:id})).outcome,"failed");assert.ok(calls.some(([n,a])=>n==="ly_n6_push_invalid"&&a.p_device===device));
 response=Response.json({error:{}},{status:429});assert.equal((await transport({attemptId:id})).outcome,"unknown");assert.equal(sent,3);
 assert.throws(()=>createFcmTransport({rpc,project:"other",accessToken:async()=>"fixture"}));
});
test("fcm revoked authorization prevents external send",async()=>{
 const tx=createFcmTransport({rpc:async n=>n==="ly_n6_push_targets"?[{device_id:device,token:"fixture"}]:false,accessToken:async()=>"fixture",fetcher:async()=>{assert.fail("unauthorized send")}});
 assert.equal((await tx({attemptId:id})).outcome,"failed");
});
test("worker delivery state machine and revocation",async()=>{
 for(const [allowed,outcome,expected] of [[false,"accepted","cancelled"],[true,"accepted","accepted"],[true,"failed","failed"],[true,"unknown","unknown"]]){
  let sent=0,finish;const rpc=async(n,p)=>{if(n==="ly_n6_delivery_claim")return {account_id:id,event_id:id,kind:"rent.due",locale:"fr"};if(n==="ly_n6_delivery_authorize")return allowed;if(n==="ly_n6_delivery_finish"){finish=p;return true}throw Error(n)};
  const state=await dispatchNotification({rpc,sendPush:async x=>{sent++;assert.equal(x.privacy,"generic");return {outcome,providerRef:"fixture"}}});
  assert.equal(state,expected);assert.equal(sent,allowed?1:0);assert.equal(finish.p_state,expected);assert.equal(finish.p_provider,expected==="accepted"?"fixture":null);
 }
});
test("worker mission and support cannot fabricate remote acknowledgments",async()=>{
 for(const dispatch of [({rpc,transport})=>dispatchMission({rpc,transport}),({rpc,transport})=>dispatchExternal({rpc,destination:"naxa_support",transport})]){
  assert.equal(await dispatch({rpc:async()=>assert.fail("unconfigured claim")}),"not_configured");
  for(const [result,expected] of [[{outcome:"acknowledged",remoteRef:id},"acknowledged"],[{outcome:"acknowledged"},"unknown"],[{outcome:"failed"},"failed"]]){
   let finish;const rpc=async(n,p)=>{if(n.endsWith("claim"))return {id,kind:"fixture",payload:{app:"loyable"}};finish=p;return true};
   assert.equal(await dispatch({rpc,transport:async()=>result}),expected);assert.equal(finish.p_state??finish.p_outcome,expected);assert.equal(finish.p_ref??finish.p_remote_ref??null,expected==="acknowledged"?id:null);
  }
 }
});
test("worker business scheduler with no configured delivery",async()=>{
 const seen=[];const r=await runBusinessCycle({rpc:async n=>{seen.push(n);return 0}});assert.deepEqual(seen,["ly_n6_schedule_due","ly_n6_schedule_lease","ly_n6_rtc_cleanup"]);assert.equal(r.notifications,"not_configured");assert.equal(r.missions,"not_configured");
});
