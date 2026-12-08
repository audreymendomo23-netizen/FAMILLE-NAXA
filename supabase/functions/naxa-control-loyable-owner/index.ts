import {createLoyableOwnerHandler} from './handler.mjs';
import {createLoyableV2Bridge} from '../../../docs/naxa-control/integration/client-access-reset/loyable-v2-bridge.mjs';
const url=Deno.env.get('SUPABASE_URL')??'',anon=Deno.env.get('SUPABASE_ANON_KEY')??'',service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'';
let activationV2=null;
if(Deno.env.get('LOYABLE_IDENTITY_V2_ENABLED')==='true'){
 const raw=Deno.env.get('LOYABLE_IDENTITY_V2_HMAC_KEY')??'';
 if(!/^[a-f0-9]{64}$/.test(raw))throw Error('LOYABLE_V2_CONFIGURATION');
 const key=Uint8Array.from(raw.match(/.{2}/g)!,x=>parseInt(x,16));
 const rpc=async(name:string,body:Record<string,unknown>)=>{
  const r=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:service,authorization:'Bearer '+service,'content-type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('LOYABLE_V2_RPC');
  return r.json();
 };
 // This entrypoint issues credentials only; it can never complete an activation.
 activationV2=createLoyableV2Bridge({rpc,url,anon,service,key,passwordAllowed:async()=>false,allowAttempt:async()=>false});
}
Deno.serve(createLoyableOwnerHandler({url,anon,service,activationV2}));
