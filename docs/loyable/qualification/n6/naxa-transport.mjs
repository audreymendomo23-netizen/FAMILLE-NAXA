// Signed HTTPS server-to-server transport; endpoints and keys belong to the operator configuration.
// Acknowledgment must echo the exact idempotency key. No credentials in the repository.
import {createHmac} from "node:crypto";
export function createNaxaTransport({url,secret,fetcher=fetch}){
 const target=new URL(url);if(target.protocol!=="https:"||target.username||target.password||target.search||target.hash||typeof secret!=="string"||secret.length<32)throw Error("INTEGRATION_CONFIG");
 return async (payload,{idempotencyKey})=>{
  const body=JSON.stringify(payload),timestamp=String(Math.floor(Date.now()/1000)),signature=createHmac("sha256",secret).update(timestamp+"."+idempotencyKey+"."+body).digest("hex");
  try{
   const res=await fetcher(target,{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":idempotencyKey,"X-Naxa-Timestamp":timestamp,"X-Naxa-Signature":signature},body,redirect:"error",signal:AbortSignal.timeout(15000)});
   const d=await res.json().catch(()=>null);
   if(res.ok&&d?.acknowledged===true&&d.idempotency_key===idempotencyKey&&typeof d.remote_ref==="string"&&d.remote_ref.length>0&&d.remote_ref.length<=250)return {outcome:"acknowledged",remoteRef:d.remote_ref};
   return {outcome:res.status>=400&&res.status<500&&res.status!==429?"failed":"unknown"};
  }catch{return {outcome:"unknown"}}
 };
}
export async function dispatchExternal({rpc,destination,transport}){
 if(!["naxa_support","naxa_services"].includes(destination)||typeof transport!=="function")return "not_configured";
 const job=await rpc("ly_n6_external_claim",{p_destination:destination});if(!job)return "empty";
 let result;try{result=await transport({kind:job.kind,...job.payload},{idempotencyKey:job.id})}catch{result={outcome:"unknown"}}
 const ok=result?.outcome==="acknowledged"&&typeof result.remoteRef==="string"&&result.remoteRef.length>0&&result.remoteRef.length<=250;
 const state=ok?"acknowledged":result?.outcome==="failed"?"failed":"unknown";
 if(await rpc("ly_n6_external_finish",{p_id:job.id,p_state:state,p_ref:ok?result.remoteRef:null})!==true)throw Error("EXTERNAL_STATE_NOT_RECORDED");return state;
}
