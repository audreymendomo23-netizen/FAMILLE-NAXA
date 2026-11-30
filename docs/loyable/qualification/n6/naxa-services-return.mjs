import {createNaxaReceiver} from "./naxa-envelope.mjs";
// Recipient callback dispatcher: same signed HTTPS contract, independent of provider user sessions.
import {createNaxaTransport} from "./naxa-transport.mjs";
export async function dispatchServicesReturn({rpc,transport}){
 if(typeof transport!=="function")return "not_configured";
 const item=await rpc("ly_bridge_ns_return_claim",{});if(!item)return "empty";
 let result;try{result=await transport(item.payload,{idempotencyKey:item.id})}catch{result={outcome:"unknown"}}
 const ack=result?.outcome==="acknowledged"&&result.remoteRef===item.id;
 const state=ack?"acknowledged":result?.outcome==="failed"?"failed":"unknown";
 if(await rpc("ly_bridge_ns_return_finish",{p_id:item.id,p_state:state,p_ref:ack?result.remoteRef:null})!==true)throw Error("RETURN_NOT_RECORDED");
 return state;
}
export function servicesReturnCycle({rpc,url,secret,fetcher}){
 const transport=url&&secret?createNaxaTransport({url,secret,fetcher}):null;
 return ()=>dispatchServicesReturn({rpc,transport});
}

// Authenticated callback endpoint factory: persistence success is required before acknowledging.
export function loyableServicesCallback({rpc,secret}){
 return createNaxaReceiver({secret,receive:async(id,p)=>await rpc("ly_n6_remote_receive",{p_source:"naxa_services",p_event:id,p})===true?id:null});
}
