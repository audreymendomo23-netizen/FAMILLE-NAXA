import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {servicesReturnCycle,dispatchServicesReturn} from "./naxa-services-return.mjs";
import {createNaxaReceiver} from "./naxa-envelope.mjs";
test("signed provider return: exact receipt, no false ack and disabled configuration",async()=>{
 const id=randomUUID(),payload={app:"loyable",kind:"provider_quote",mission_id:randomUUID()},secret="fixture-only-012345678901234567890123456789";
 let state="queued",calls=0,enabled=true;
 const receiver=createNaxaReceiver({secret,receive:async(event,body)=>{assert.equal(event,id);assert.deepEqual(body,payload);calls++;return enabled?event:null}});
 const rpc=async(name,p)=>{if(name==="ly_bridge_ns_return_claim"){assert.equal(state,"queued");state="dispatching";return{id,payload}};assert.equal(name,"ly_bridge_ns_return_finish");assert.equal(p.p_id,id);state=p.p_state;return true};
 assert.equal(await dispatchServicesReturn({rpc}),"not_configured");assert.equal(state,"queued");
 const cycle=servicesReturnCycle({rpc,url:"https://fixture.invalid/callback",secret,fetcher:(u,i)=>receiver(new Request(u,i))});
 assert.equal(await cycle(),"acknowledged");assert.equal(state,"acknowledged");assert.equal(calls,1);
 state="queued";enabled=false;assert.equal(await cycle(),"failed");assert.equal(state,"failed");
 state="queued";assert.equal(await dispatchServicesReturn({rpc,transport:async()=>({outcome:"acknowledged",remoteRef:randomUUID()})}),"unknown");assert.equal(state,"unknown");
});
