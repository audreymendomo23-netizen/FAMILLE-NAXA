import assert from "node:assert/strict";
export async function qualifyB5Positive({req,call,key,owner,tenant,staff,publisher,support,org,site,lease,listing,assisted,requestId,totp}){
 const run=(who,operation,input={})=>req("property_workspace",{operation,input},who.token,who.device);
 const event=(fields={})=>({confirmed:true,event_id:crypto.randomUUID(),...fields});
 let count=0;
 const state=async(who,op,input,want)=>{const r=await run(who,op,input);assert.equal(r.status,200,op);const j=(await r.json()).data;assert.equal(j.state,want,op);count++;return j};
 const deny=async(who,op,input)=>{const r=await run(who,op,input);assert.ok([400,401,403,409].includes(r.status),op+" "+r.status);count++};
 const rows=async(who,op,input={})=>{const r=await run(who,op,input);assert.equal(r.status,200,op);count++;return (await r.json()).data.rows};
 const note="Synthetic qualification reason";
 // Real HTTP workflow: owner triage, delegated concierge, complete, rework, closure.
 const m=()=>event({record_id:requestId,note});
 await state(owner,"n5_maintenance_triage",{...m(),priority:"normal"},"qualified");
 await state(owner,"n5_maintenance_clarify",m(),"clarification_requested");
 await state(owner,"n5_maintenance_triage",{...m(),priority:"urgent"},"qualified");
 await state(owner,"n5_maintenance_assign",{...m(),assignee_id:staff.id},"assigned");
 assert.ok((await rows(staff,"n5_maintenance_inbox")).some(x=>x.id===requestId));
 const start=m();await state(staff,"n5_maintenance_start",start,"in_progress");
 await call("/rest/v1/ly_auth_scopes?account_id=eq."+staff.id+"&site_id=eq."+site,undefined,key,"DELETE");
 await deny(staff,"n5_maintenance_start",start);
 await call("/rest/v1/ly_auth_scopes",{account_id:staff.id,org_id:org,site_id:site});
 await state(staff,"n5_maintenance_complete",m(),"work_completed");
 await deny(staff,"n5_maintenance_close",m());
 await state(owner,"n5_maintenance_rework",m(),"rework_requested");
 await state(staff,"n5_maintenance_start",m(),"in_progress");
 await state(staff,"n5_maintenance_complete",m(),"work_completed");
 await state(owner,"n5_maintenance_close",m(),"closed");
 assert.ok((await rows(tenant,"n5_maintenance_list",{lease_id:lease})).some(x=>x.id===requestId&&x.state==="closed"));
 // Public visibility is calculated, not cached authorization.
 await state(owner,"n5_listing_withdraw",event({record_id:listing,note}),"withdrawn");
 let response=await req("n5_marketplace_public",{input:{city:"Douala"}});assert.equal(response.status,200);assert.ok(!(await response.json()).data.rows.some(x=>x.id===listing));count++;
 await state(owner,"n5_listing_publish",event({record_id:listing}),"published");
 // Assisted listing write requires actual MFA for support. Publisher keeps a separate lifecycle.
 const assist=event({title:"N5 support fixture",description:"Synthetic supported public listing",city:"Douala",neighborhood:"Akwa",property_type:"studio",rent:25000,duration_days:7});
 await deny(support,"n5_assisted_listing_create",assist);
 const setup=await req("operator_mfa_setup",{},support.token,support.device);assert.equal(setup.status,200);const e=await setup.json();assert.ok(e.enrollment_required);
 const verified=await req("operator_mfa_verify",{factor_id:e.factors[0].id,code:totp(e.secret)},support.token,support.device);assert.equal(verified.status,200);const s={token:(await verified.json()).access_token,device:support.device};
 await state(s,"n5_assisted_listing_create",assist,"draft");
 await state(s,"n5_assisted_listing_submit",event({record_id:assist.event_id}),"under_review");
 await deny(publisher,"n5_assisted_listing_withdraw",event({record_id:assist.event_id,note}));
 await state(s,"n5_assisted_listing_withdraw",event({record_id:assist.event_id,note}),"withdrawn");
 // Keep publisher fixture visible in its private queue for the existing Chromium journey.
 assert.ok((await rows(publisher,"n5_assisted_listing_list")).some(x=>x.id===assisted));
 // Separate request for provider interactions. Directory/remote states are synthetic trusted fixtures only.
 const request=crypto.randomUUID(),provider=crypto.randomUUID(),mission=crypto.randomUUID(),conversation=crypto.randomUUID(),camera=crypto.randomUUID();
 await call("/rest/v1/ly_n5_provider",{id:provider,name:"N5 repair fixture",category:"repair",city:"Douala",neighborhood:"Akwa",specialty:"Fixture",active:true,available:true,verified_at:new Date().toISOString()});
 const created=await run(tenant,"n5_maintenance_create",{event_id:request,lease_id:lease,title:"Fixture mission",description:"Synthetic diagnostic of fixture property"});assert.equal(created.status,200);
 await state(owner,"n5_maintenance_triage",event({record_id:request,priority:"normal",note}),"qualified");
 assert.ok((await rows(owner,"n5_provider_search",{category:"repair",city:"Douala"})).some(x=>x.id===provider));
 await state(owner,"n5_mission_draft",event({event_id:mission,request_id:request,category:"repair",city:"Douala",neighborhood:"Akwa",description:"Synthetic anonymized repair mission"}),"draft");
 await state(owner,"n5_mission_invite",event({record_id:mission,provider_id:provider,note}),"pending_transmission");
 assert.ok((await rows(owner,"n5_mission_list")).some(x=>x.id===mission&&!x.acknowledged_at));
 // Trusted fixture ingress only; not proof of external delivery.
 await call("/rest/v1/ly_n5_mission?id=eq."+mission,{state:"accepted",acknowledged_at:new Date().toISOString()},key,"PATCH");
 await call("/rest/v1/ly_n5_conversation",{id:conversation,mission_id:mission,provider_id:provider,active:true,authorized_at:new Date().toISOString()});
 const msg=event({record_id:conversation,message:"Synthetic private message"});
 const responses=await Promise.all([run(owner,"n5_message_send",msg),run(owner,"n5_message_send",msg)]);assert.ok(responses.every(x=>x.status===200));const results=await Promise.all(responses.map(x=>x.json()));assert.deepEqual(results[0],results[1]);count+=2;
 await state(owner,"n5_message_read",event({record_id:conversation}),"read_locally");
 await deny(tenant,"n5_message_send",msg);
 await call("/rest/v1/ly_n5_conversation?id=eq."+conversation,{active:false},key,"PATCH");
 await deny(owner,"n5_message_send",msg);
 assert.ok(!(await rows(owner,"n5_conversation_list")).some(x=>x.id===conversation));
 const link=event({site_id:site,camera_id:camera});await state(owner,"n5_camera_link",link,"pending_verification");
 await deny(tenant,"n5_camera_link",event({site_id:site,camera_id:camera}));
 assert.ok((await rows(owner,"n5_camera_list")).some(x=>x.id===link.event_id&&x.state==="pending_verification"));
 await state(owner,"n5_camera_unlink",event({record_id:link.event_id,note}),"revoked");
 console.log("LOYABLE_B5_POSITIVE_HTTP_PASS",JSON.stringify({checks:count,externalFixtures:true}));return s;
}
