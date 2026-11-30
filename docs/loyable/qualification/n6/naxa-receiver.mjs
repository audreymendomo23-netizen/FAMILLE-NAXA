// Recipient-side entrypoint factory. Run separately with the destination's own restricted service credentials.
import {createNaxaReceiver} from "./naxa-envelope.mjs";
export function destinationReceiver({destination,secret,rpc}){
 const fn=destination==="naxa_support"?"ly_bridge_naxa_receive":destination==="naxa_services"?"ly_bridge_ns_receive":null;
 if(!fn||typeof rpc!=="function")throw Error("integration configuration");
 return createNaxaReceiver({secret,receive:(id,body)=>rpc(fn,{p_id:id,p:body})});
}
