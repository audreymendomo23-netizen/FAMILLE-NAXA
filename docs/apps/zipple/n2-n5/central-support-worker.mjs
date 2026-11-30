// Recovered LOYABLE outbox worker. Only a configured trusted receiver can acknowledge.
// No client endpoint or public caller may invoke claim/finish.
export async function dispatchZippleSupport({rpc,transport}){
 if(typeof transport!=="function")return "not_configured";
 const job=await rpc("zp_central_support_claim",{});if(!job)return "empty";
 let response;try{response=await transport(job.payload,{idempotencyKey:job.id})}catch{response={outcome:"unknown"}}
 const accepted=response?.outcome==="acknowledged"&&typeof response.remoteRef==="string"&&response.remoteRef.trim().length>0&&response.remoteRef.length<=250;
 const state=accepted?"acknowledged":response?.outcome==="failed"?"failed":"unknown";
 if(await rpc("zp_central_support_finish",{p_id:job.id,p_state:state,p_ref:accepted?response.remoteRef:null})!==true)throw Error("SUPPORT_STATE_NOT_RECORDED");
 return state;
}
