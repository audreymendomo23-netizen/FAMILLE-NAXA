// FCM HTTP v1; access token is obtained by trusted server credentials only.
export function createFcmTransport({rpc,accessToken,fetcher=fetch,project="loyable-5a66e"}){
 if(project!=="loyable-5a66e"||typeof accessToken!=="function")throw Error("FCM_CONFIG");
 return async ({attemptId})=>{
  const targets=await rpc("ly_n6_push_targets",{p_attempt:attemptId});if(!Array.isArray(targets)||targets.length===0)return {outcome:"failed"};
  const bearer=await accessToken();if(typeof bearer!=="string"||!bearer)throw Error("FCM_AUTH");
  let accepted=null,ambiguous=false;
  for(const t of targets){if(await rpc("ly_n6_delivery_authorize",{p_attempt:attemptId})!==true)break;
   try{const r=await fetcher("https://fcm.googleapis.com/v1/projects/"+project+"/messages:send",{method:"POST",redirect:"error",headers:{"Authorization":"Bearer "+bearer,"Content-Type":"application/json"},body:JSON.stringify({message:{token:t.token,data:{app:"loyable",kind:"inbox"},android:{priority:"normal",ttl:"300s",collapse_key:"loyable_inbox"}}}),signal:AbortSignal.timeout(15000)});const j=await r.json();
    if(r.ok&&typeof j.name==="string")accepted=j.name;else if(j.error?.details?.some(x=>x.errorCode==="UNREGISTERED"))await rpc("ly_n6_push_invalid",{p_device:t.device_id,p_token:t.token});else if(r.status>=500||r.status===429)ambiguous=true;
   }catch{ambiguous=true;}
  }
  return accepted?{outcome:"accepted",providerRef:accepted}:ambiguous?{outcome:"unknown"}:{outcome:"failed"};
 };
}
