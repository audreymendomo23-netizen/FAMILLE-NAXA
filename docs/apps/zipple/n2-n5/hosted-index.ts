// Hosted ZIPPLE business entrypoint for FAMILLE-NAXA.
import {createBusinessGateway} from "./business-gateway.mjs";
const env=(k:string)=>Deno.env.get(k)??"";
const base=env("SUPABASE_URL"),key=env("SUPABASE_SERVICE_ROLE_KEY");
if(!key||base.replace(/\/$/,"")!=="https://idupfjbkwjcavyisxteo.supabase.co")throw Error("ZIPPLE_BUSINESS_CONFIGURATION");
const rpc=async(name:string,args:Record<string,unknown>)=>{
 const response=await fetch(base+"/rest/v1/rpc/"+encodeURIComponent(name),{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify(args),redirect:"error"});
 const raw=await response.text();let data=null;try{data=raw?JSON.parse(raw):null}catch{if(!response.ok)throw Error("OPERATION_UNAVAILABLE");return raw}
 if(!response.ok)throw Error(typeof data?.message==="string"?data.message:"OPERATION_UNAVAILABLE");
 return data;
};
Deno.serve(createBusinessGateway({rpc,origins:["https://naxa-zipple.pages.dev"],allowGuestOpen:true}));
