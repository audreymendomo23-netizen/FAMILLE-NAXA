// Trusted LOYABLE server-side workers, not a browser API. Transports are injected by deployment.
import {randomUUID} from "node:crypto";
export async function dispatchNotification({rpc,sendPush}){
 const attempt=randomUUID(),job=await rpc("ly_n6_delivery_claim",{p_attempt:attempt});if(!job)return "empty";
 if(await rpc("ly_n6_delivery_authorize",{p_attempt:attempt})!==true){await rpc("ly_n6_delivery_finish",{p_attempt:attempt,p_state:"cancelled",p_provider:null});return "cancelled";}
 let result;try{result=await sendPush({attemptId:attempt,accountId:job.account_id,eventId:job.event_id,locale:job.locale,kind:job.kind,privacy:"generic"});}catch{result={outcome:"unknown"};}
 const accepted=result?.outcome==="accepted"&&typeof result.providerRef==="string"&&result.providerRef.length>0&&result.providerRef.length<=250;
 const state=accepted?"accepted":result?.outcome==="failed"?"failed":"unknown";
 if(await rpc("ly_n6_delivery_finish",{p_attempt:attempt,p_state:state,p_provider:accepted?result.providerRef:null})!==true)throw Error("DELIVERY_STATE_NOT_RECORDED");
 return state;
}
export async function dispatchMission({rpc,transport}){
 if(typeof transport!=="function")return "not_configured";
 const job=await rpc("ly_n6_mission_claim",{});if(!job)return "empty";
 let result;try{result=await transport(job,{idempotencyKey:job.id});}catch{result={outcome:"unknown"};}
 const accepted=result?.outcome==="acknowledged"&&typeof result.remoteRef==="string"&&result.remoteRef.length>0&&result.remoteRef.length<=250;
 const state=accepted?"acknowledged":result?.outcome==="failed"?"failed":"unknown";
 if(await rpc("ly_n6_mission_ack",{p_id:job.id,p_outcome:state,p_remote_ref:accepted?result.remoteRef:null})!==true)throw Error("MISSION_STATE_NOT_RECORDED");
 return state;
}

export async function runBusinessCycle({rpc,sendPush,missionTransport,externalDispatch}){
 const due=await rpc("ly_n6_schedule_due",{}),lease=await rpc("ly_n6_schedule_lease",{}),expired=await rpc("ly_n6_rtc_cleanup",{});
 const [notifications,missions,support,messages]=await Promise.all([typeof sendPush==="function"?dispatchNotification({rpc,sendPush}):"not_configured",dispatchMission({rpc,transport:missionTransport}),typeof externalDispatch==="function"?externalDispatch("naxa_support"):"not_configured",typeof externalDispatch==="function"?externalDispatch("naxa_services"):"not_configured"]);return {due,lease,expired,notifications,missions,support,messages};
}
