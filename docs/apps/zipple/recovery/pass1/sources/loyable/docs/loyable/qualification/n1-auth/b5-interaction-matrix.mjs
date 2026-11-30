// Real GoTrue sessions, isolated adapter, negative boundaries and allowed read projections.
import assert from "node:assert/strict";
export async function qualifyB5Interactions({req,accounts,lease,listing,site}){
 const reads={
 n5_dossiers:["tenant"],n5_maintenance_list:["tenant"],n5_marketplace_search:["owner","tenant","manager","publisher","support"],
 n5_listing_list:["owner"],n5_assisted_listing_list:["publisher","support"],n5_provider_search:["owner","manager"],
 n5_maintenance_inbox:["owner","manager","concierge"],n5_mission_list:["owner","manager"],n5_conversation_list:["owner","manager"],n5_camera_list:["owner","manager"],n5_assisted_listing_settlements:["support"]};
 const writes=["n5_maintenance_create","n5_listing_create","n5_listing_publish","n5_listing_withdraw","n5_assisted_listing_create","n5_assisted_listing_submit","n5_assisted_listing_withdraw","n5_maintenance_triage","n5_maintenance_clarify","n5_maintenance_assign","n5_maintenance_start","n5_maintenance_complete","n5_maintenance_quote_approve","n5_maintenance_quote_revise","n5_maintenance_rework","n5_maintenance_close","n5_mission_draft","n5_mission_invite","n5_mission_publish","n5_mission_withdraw","n5_message_send","n5_message_read","n5_camera_link","n5_camera_unlink","n5_camera_grant","n5_camera_revoke_grant","n5_assisted_listing_declare_payment","n5_assisted_listing_activate"];
 const operations=[...Object.keys(reads),...writes];const cases=[];
 function add(name,fn,pass){cases.push({name,fn,pass})}
 const denied=r=>[400,401,403,409].includes(r.status), ok=r=>r.status===200;
 for(const operation of operations){
  const input=operation==="n5_maintenance_list"?{lease_id:lease}:{};
  const body={operation,input};
  for(const [role,f] of Object.entries(accounts)){
   const label=operation+"/"+role;
   add(label+"/foreign_app",()=>req("property_workspace",{...body,app_code:"naxa-services"},f.token,f.device),denied);
   add(label+"/wrong_device",()=>req("property_workspace",body,f.token,crypto.randomUUID()),denied);
   add(label+"/invalid_device",()=>req("property_workspace",body,f.token,"bad-installation"),denied);
   add(label+"/forged_member",()=>req("property_workspace",{...body,member_id:crypto.randomUUID()},f.token,f.device),denied);
   add(label+"/forged_org",()=>req("property_workspace",{...body,organization_id:crypto.randomUUID()},f.token,f.device),denied);
   add(label+"/nonobject_input",()=>req("property_workspace",{operation,input:[]},f.token,f.device),denied);
   if(Object.hasOwn(reads,operation))add(label+"/role_projection",()=>req("property_workspace",body,f.token,f.device),reads[operation].includes(role)?ok:denied);
   else {
    const bad={event_id:crypto.randomUUID(),record_id:crypto.randomUUID(),lease_id:crypto.randomUUID(),unit_id:crypto.randomUUID(),site_id:crypto.randomUUID()};
    add(label+"/missing_confirmation_or_invalid_target",()=>req("property_workspace",{operation,input:bad},f.token,f.device),denied);
    add(label+"/invalid_target_confirmed",()=>req("property_workspace",{operation,input:{...bad,confirmed:true}},f.token,f.device),denied);
   }
  }
  add(operation+"/anonymous",()=>req("property_workspace",body,"",accounts.owner.device),denied);
 }
 // Public route has no authenticated session and must not project private fields.
 add("market/public",async()=>{const r=await req("n5_marketplace_public",{input:{city:"Douala"}});if(r.status===200){const j=await r.clone().json();assert.ok(j.data.rows.some(x=>x.id===listing));assert.ok(j.data.rows.every(x=>!x.org_id&&!x.unit_id&&!x.actor&&!x.address&&!x.tenant_id));}return r},ok);
 add("market/public_nonobject",()=>req("n5_marketplace_public",{input:[]}),denied);
 let passed=0;const failures=[];
 for(let i=0;i<cases.length;i+=8)await Promise.all(cases.slice(i,i+8).map(async c=>{try{const r=await c.fn();assert.ok(c.pass(r),"HTTP "+r.status);passed++}catch(e){failures.push(c.name+": "+e.message)}}));
 console.log("LOYABLE_B5_INTERACTION_MATRIX",JSON.stringify({operations:operations.length,roles:Object.keys(accounts).length,planned:cases.length,passed,failed:failures.length}));
 if(failures.length)throw Error(failures.join("\n"));
}
