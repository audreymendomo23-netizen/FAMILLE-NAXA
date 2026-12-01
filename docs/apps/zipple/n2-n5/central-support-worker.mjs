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

// Run one job from a backend database connection with service_role permissions.
// The caller supplies the approved transport. This entry point opens no listener.
export async function runZippleSupportOnce({db,transport}){
 const rpc=async(name,args)=>{
  if(name==="zp_central_support_claim"){
   const result=await db.query("select public.zp_central_support_claim() as value");
   return result.rows[0].value;
  }
  if(name==="zp_central_support_finish"){
   const result=await db.query("select public.zp_central_support_finish($1,$2,$3) as value",[args.p_id,args.p_state,args.p_ref]);
   return result.rows[0].value;
  }
  throw Error("UNEXPECTED_SUPPORT_RPC");
 };
 return dispatchZippleSupport({rpc,transport});
}
