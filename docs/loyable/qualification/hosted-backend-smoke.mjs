// Replay after native archival QR and isolated bridge dependency corrections.
// Replay after shared Web dependency pin, same SHA as B7.
// 02/12/2026 — qualification globale CTO: replay same-SHA, unchanged cases and assertions.
// Read-only hosted smoke. No credentials, data mutation, provider traffic or fixture accounts.
import assert from "node:assert/strict";
const mode=process.argv[2];
if(!["edge","web"].includes(mode))throw Error("Use edge or web");
const edge="https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/loyable-auth";
const web="https://loyable-r0g.pages.dev";
const canonical="https://loyable.naxa.cm";
const device={installation_id:"dbfae2ec-79cd-4d6f-9230-c67a2c6b2571"};
const cases=mode==="edge"?[
 ["market-public",edge,{app_code:"loyable",device,action:"n5_marketplace_public",input:{limit:1}},200],
 ["foreign-app",edge,{app_code:"invalid-app",device,action:"n5_marketplace_public",input:{limit:1}},403],
 ["private-anonymous",edge,{app_code:"loyable",device,action:"property_workspace",operation:"n6_notification_list",input:{}},401],
 ["avatar-anonymous",edge,{app_code:"loyable",device,action:"property_workspace",operation:"owner_profile_get",input:{}},401],
 ["tenant-avatar-read-anonymous",edge,{app_code:"loyable",device,action:"property_workspace",operation:"tenant_profile_get",input:{}},401],
 ["tenant-avatar-write-anonymous",edge,{app_code:"loyable",device,action:"property_workspace",operation:"tenant_profile_put",input:{}},401],
 ["tenant-avatar-delete-anonymous",edge,{app_code:"loyable",device,action:"property_workspace",operation:"tenant_profile_delete",input:{}},401],
 ["operator-sticker-anonymous",edge,{app_code:"loyable",device,action:"operator_sticker_status",identifier:"LY-TEST0000"},401],
 ["billing-anonymous",edge,{app_code:"loyable",device,action:"billing_status"},401],
 ["free-activation-anonymous",edge,{app_code:"loyable",device,action:"billing_enable_free"},401],
 ["invalid-request",edge,{},403]
]:[
 ["market-public",web+"/session/n5_marketplace_public",{app_code:"loyable",action:"n5_marketplace_public",input:{limit:1}},200,web],
 ["private-anonymous",web+"/session/property_workspace",{app_code:"loyable",action:"property_workspace",operation:"n6_notification_list",input:{}},401,web],
 ["preview-avatar-anonymous","https://f57dc911.loyable-r0g.pages.dev/session/property_workspace",{app_code:"loyable",action:"property_workspace",operation:"owner_profile_get",input:{}},401,"https://f57dc911.loyable-r0g.pages.dev"],
 ["cross-origin",web+"/session/n5_marketplace_public",{app_code:"loyable",action:"n5_marketplace_public",input:{limit:1}},403,"https://example.invalid"],
 ["invalid-request",web+"/session/n5_marketplace_public",{},400,web],
 ["canonical-market-public",canonical+"/session/n5_marketplace_public",{app_code:"loyable",action:"n5_marketplace_public",input:{limit:1}},200,canonical],
 ["canonical-billing-anonymous",canonical+"/session/billing_status",{app_code:"loyable",action:"billing_status"},401,canonical],
 ["canonical-free-anonymous",canonical+"/session/billing_enable_free",{app_code:"loyable",action:"billing_enable_free"},401,canonical]
];
const results=await Promise.all(cases.map(async([id,url,body,expected,origin])=>{
 try{const res=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json",...(origin?{Origin:origin,"Sec-Fetch-Site":origin===new URL(url).origin?"same-origin":"cross-site"}:{})},body:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(15000)});
 const payload=await res.json().catch(()=>null);
 const revision=mode==="web"?res.headers.get("X-Loyable-Relay-Revision"):null;
 const expectedRevision=mode==="web"?"cf-relay-v4":null;
 const cacheControl=res.headers.get("cache-control")??"";
 const cacheStatus=res.headers.get("cf-cache-status")??"";
 const cacheSafe=cacheControl.split(",").some(x=>x.trim().toLowerCase()==="no-store")&&!/^(HIT|STALE|UPDATING|REVALIDATED)$/i.test(cacheStatus)&&!res.headers.has("age");
 const pass=(mode!=="web"||cacheSafe)&&res.status===expected&&(expected!==200||payload?.ok===true&&Array.isArray(payload?.data?.rows))&&(mode!=="web"||revision===expectedRevision);
 return {id,status:res.status,expected,...(mode==="web"?{revision,expectedRevision,cacheControl,cacheStatus,cacheSafe}:{}),pass};
 }catch{return {id,status:"network_error",expected,pass:false};}
}));
for(const row of results)console.log(JSON.stringify(row));
assert.ok(results.every(x=>x.pass),"Hosted smoke did not pass");
