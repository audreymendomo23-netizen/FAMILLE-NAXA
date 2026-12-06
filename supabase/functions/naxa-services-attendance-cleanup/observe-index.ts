import {cleanup} from "./contract.ts";
// Hosted B1 authorization is limited to observation. This entrypoint cannot
// perform deletion or staging purge even if environment flags are changed.
if(import.meta.main)Deno.serve(req=>cleanup(req,{
 url:Deno.env.get("SUPABASE_URL")??"",
 key:Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"",
 secret:Deno.env.get("NS_ATTENDANCE_CLEANUP_SECRET")??"",
 enabled:true,
 observeOnly:true
}));
