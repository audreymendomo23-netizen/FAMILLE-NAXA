// Disposable GoTrue/PostgREST/Edge replay; no hosted access, no production keys, no paid entitlement.
import assert from "node:assert/strict";
import {randomUUID,randomBytes} from "node:crypto";
import {spawn} from "node:child_process";
import {readFile,writeFile,unlink,stat} from "node:fs/promises";
import {createServer} from "node:https";
import {resolve,extname,sep} from "node:path";
import {chromium} from "@playwright/test";
import {dispatchPush} from "../../packages/widemeet-domain/push-delivery.mjs";
import {purgeRevokedChatMedia} from "../../packages/media-core/widemeet-chat-media-purge.mjs";
const base=process.env.SUPABASE_URL,service=process.env.SUPABASE_SERVICE_ROLE_KEY,anon=process.env.SUPABASE_ANON_KEY;
assert.equal(base,"http://127.0.0.1:54321");assert.ok(service&&anon);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const children=[];
let server,browser;
const roomCopy="supabase/functions/widemeet-room/replay-local.ts";
const pass=s=>console.log("PASS "+s);
async function json(url,body,token=service,key=service,method="POST"){
 const r=await fetch(url,{method,headers:{apikey:key,Authorization:"Bearer "+token,"Content-Type":"application/json",Prefer:"return=representation"},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await r.json().catch(()=>null);return {status:r.status,data};
}
async function success(url,body,token=service,key=service,method="POST"){
 const r=await json(url,body,token,key,method);assert.ok(r.status>=200&&r.status<300,"HTTP "+r.status+" at "+new URL(url).pathname);return r.data;
}
const rest=(table,body)=>success(base+"/rest/v1/"+table,body);
async function createWorkspace(name){
 const [w]=await rest("wm_workspaces",{kind:"enterprise",name});await rest("wm_room_entitlements",{workspace_id:w.id,plan:"premium",valid_until:new Date(Date.now()+7200000).toISOString(),enabled:true});return w.id;
}
async function fixture(w,role){
 const email="wm-replay-"+randomUUID()+"@example.test",password="Qa7!"+randomBytes(18).toString("hex"),login="WM-"+randomBytes(8).toString("hex").toUpperCase();
 const user=await success(base+"/auth/v1/admin/users",{email,password,email_confirm:true,app_metadata:{app_code:"widemeet"}});
 const [a]=await rest("wm_accounts",{auth_user_id:user.id,login_id:login,auth_alias:email,display_name:"Replay "+role});
 await rest("wm_memberships",{account_id:a.id,workspace_id:w,role});return{id:a.id,login,password};
}
async function launch(file,port){
 const child=spawn("deno",["run","--allow-env","--allow-net=127.0.0.1:54321,0.0.0.0:"+port+",127.0.0.1:"+port,file],{stdio:["ignore","ignore","inherit"]});children.push(child);
 for(let i=0;i<60;i++){try{if((await fetch("http://127.0.0.1:"+port,{method:"OPTIONS"})).ok)return;}catch{}if(child.exitCode!==null)break;await wait(250)}
 throw Error("GATEWAY_START_FAILED_"+port);
}
const auth="http://127.0.0.1:8000",room="http://127.0.0.1:8001";
const request=(url,body,token)=>json(url,{...body,app_id:"WIDEMEET"},token??anon,anon);
async function ok(url,body,token){const r=await request(url,body,token);assert.ok(r.status>=200&&r.status<300,"HTTP "+r.status+" "+new URL(url).pathname+" "+String(r.data?.error??""));return r.data}
async function login(f){return ok(auth+"/login",{identifier:f.login,password:f.password,installation_id:randomUUID(),platform:"web"});}
try{
 const w=await createWorkspace("Replay A"),other=await createWorkspace("Replay B");
 const h=await fixture(w,"promoteur"),g=await fixture(w,"staff"),o=await fixture(other,"promoteur");
 process.env.WM_CHAT_MEDIA_QUALIFIED="true";
 process.env.WM_DIRECT_CALL_SIGNAL_QUALIFIED="true";
 // Simulated approval strictly in the disposable runner, never a legal approval of the product.
 process.env.WM_LEGAL_APPROVED_VERSION="wm-commercial-20261128-v1";
 const pushKey=randomBytes(32).toString("hex");process.env.WM_PUSH_QUALIFIED="true";process.env.WM_PUSH_ENCRYPTION_KEY=pushKey;
 await success(base+"/storage/v1/bucket",{id:"wm-chat-media",name:"wm-chat-media",public:false,file_size_limit:1048576});
 const code=await readFile("supabase/functions/widemeet-room/index.ts","utf8");
 const anchor="Deno.serve(async request=>{";
 assert.equal(code.split(anchor).length,2);
 await writeFile(roomCopy,code.replace(anchor,"Deno.serve({port:8001},async request=>{"));
 await launch("supabase/functions/widemeet-auth/index.ts",8000);await launch(roomCopy,8001);
 let individualSession;
 // Register real GoTrue accounts through the product gateway (test-only policy versions).
 for(const kind of ["individual","enterprise"]){
 const password="Qa7!"+randomBytes(18).toString("hex"),registration={installation_id:randomUUID(),request_id:randomUUID(),kind,display_name:"Replay "+kind,workspace_name:"Registration "+kind,password,accepted_terms:true,terms_version:"wm-replay-draft-20261126",privacy_version:"wm-replay-draft-20261126"};
 const registered=await ok(auth+"/register",registration);
 assert.match(registered.login_id,/^WM-[A-Z0-9]{8,24}$/);
 assert.deepEqual(await ok(auth+"/register",registration),registered);
 const session=await login({login:registered.login_id,password});
 assert.equal(session.workspaces.length,1);
 assert.equal(session.workspaces[0].kind,kind);
 if(kind==="individual")individualSession=session;
 assert.equal((await request(room+"/list",{},session.access_token)).status,403);
 assert.ok((await request(auth+"/register",{...registration,display_name:"Changed"})).status>=400);
 }
 pass("actual autonomous individual and enterprise registration, stable retry, no automatic entitlement");
 const commercialVersion="wm-commercial-20261128-v1";
 const policy=await ok(auth+"/registration-policy",{});
 assert.equal(policy.available,true);assert.equal(policy.terms_version,commercialVersion);assert.equal(policy.privacy_version,commercialVersion);
 const commercialPassword="Qa7!"+randomBytes(18).toString("hex");
 const commercialRegistration={installation_id:randomUUID(),request_id:randomUUID(),kind:"individual",display_name:"Commercial flow fixture",workspace_name:"Commercial flow fixture",password:commercialPassword,accepted_terms:true,accepted_privacy:true,terms_version:commercialVersion,privacy_version:commercialVersion};
 assert.equal((await request(auth+"/register",{...commercialRegistration,accepted_terms:false})).status,400);
 assert.equal((await request(auth+"/register",{...commercialRegistration,accepted_privacy:false})).status,400);
 assert.equal((await request(auth+"/register",{...commercialRegistration,privacy_version:"obsolete"})).status,400);
 const commercialAccount=await ok(auth+"/register",commercialRegistration);
 const commercialSession=await login({login:commercialAccount.login_id,password:commercialPassword});
 assert.equal(commercialSession.workspaces[0].kind,"individual");
 const receipt=await success(base+"/rest/v1/wm_registration_receipts?select=terms_version,privacy_version&request_id=eq."+commercialRegistration.request_id,undefined,service,service,"GET");
 assert.equal(receipt.length,1);assert.equal(receipt[0].terms_version,commercialVersion);assert.equal(receipt[0].privacy_version,commercialVersion);
 pass("commercial registration: both acceptances, exact versions, durable receipt and real login");
 // Exercise the pass using a synthetic receipt in this disposable database only.
 assert.ok(individualSession);
 const ps=individualSession.access_token;
 const passIntent=await ok(auth+"/identity",{action:"billing-create",data:{request_id:randomUUID(),offer:"pass",period:"once",capacity:20,channel:"OM"}},ps);
 assert.equal(passIntent.amount,1000);
 assert.deepEqual(await ok(room+"/pass-list",{},ps),[]);
 const settled=await success(base+"/rest/v1/rpc/wm_settle_verified_receipt",{p_id:passIntent.id,p_channel:"OM",p_reference:"fixture-pass-"+randomUUID(),p_amount:1000,p_currency:"XAF",p_proof_hash:randomBytes(32).toString("hex"),p_paid_at:new Date().toISOString()});
 assert.equal(settled,true);
 const paidPasses=await ok(room+"/pass-list",{},ps);assert.equal(paidPasses.length,1);assert.equal(paidPasses[0].room_id,null);
 const meeting={room_id:randomUUID(),title:"Paid pass replay",description:"Isolated fixture",scheduled_ms:Date.now(),duration_minutes:30,invitees:[],pass_id:passIntent.id};
 const attempts=await Promise.all([request(room+"/create",meeting,ps),request(room+"/create",{...meeting,room_id:randomUUID()},ps)]);
 assert.equal(attempts.filter(x=>x.status===201).length,1);
 assert.equal(attempts.filter(x=>x.status>=400).length,1);
 const passRoom=attempts.find(x=>x.status===201).data;
 const replayedCreate={...meeting,room_id:passRoom.id};assert.equal((await request(room+"/create",replayedCreate,ps)).status,200);assert.ok((await request(room+"/create",{...replayedCreate,title:"Changed"},ps)).status>=400);pass("actual N1 exact paid room creation replay consumes no additional pass");
 const after=await ok(room+"/pass-list",{},ps);assert.equal(after[0].room_id,passRoom.id);assert.ok(Date.parse(after[0].valid_until)<=Date.now()+86400000);
 assert.equal((await ok(room+"/list",{},ps)).length,1);
 const noPass={...meeting,room_id:randomUUID()};delete noPass.pass_id;
 assert.equal((await request(room+"/create",noPass,ps)).status,403);
 const guestLogin=await login(g),unrelatedLogin=await login(o);
 const passLobby=await ok(room+"/command",{room_id:passRoom.id,request_id:randomUUID(),expected_revision:passRoom.revision,action:"lobby_config",value:true},ps);
 const inviteToken=randomBytes(32).toString("hex"),inviteId=randomUUID(),exReq=(token,action,data)=>request(room+"/external-invite",{action,data},token),exOk=(token,action,data)=>ok(room+"/external-invite",{action,data},token);
 await exOk(ps,"issue",{room_id:passRoom.id,invite_id:inviteId,login_id:g.login,token:inviteToken});
 assert.equal((await exReq(unrelatedLogin.access_token,"redeem",{token:inviteToken})).status,403);
 assert.equal((await exOk(guestLogin.access_token,"redeem",{token:inviteToken})).room_id,passRoom.id);
 assert.equal((await exOk(guestLogin.access_token,"redeem",{token:inviteToken})).room_id,passRoom.id);
 const guestRoom=await ok(room+"/read",{room_id:passRoom.id},guestLogin.access_token);assert.equal(guestRoom.participants.length,0);
 assert.ok((await ok(room+"/list",{},guestLogin.access_token)).some(x=>x.id===passRoom.id));
 assert.equal((await request(room+"/command",{room_id:passRoom.id,request_id:randomUUID(),expected_revision:guestRoom.revision,action:"start"},guestLogin.access_token)).status,409);
 assert.equal((await request(room+"/media-grant",{room_id:passRoom.id},guestLogin.access_token)).status,403);
 const startedPass=await ok(room+"/command",{room_id:passRoom.id,request_id:randomUUID(),expected_revision:guestRoom.revision,action:"start"},ps);
 const requested=await ok(room+"/command",{room_id:passRoom.id,request_id:randomUUID(),expected_revision:startedPass.revision,action:"lobby_request"},guestLogin.access_token);
 const admitted=await ok(room+"/command",{room_id:passRoom.id,request_id:randomUUID(),expected_revision:requested.revision,action:"lobby_admit",target:g.id},ps);
 assert.equal((await ok(room+"/read",{room_id:passRoom.id},guestLogin.access_token)).lobbyStatus,"admitted");
 await exOk(ps,"revoke",{room_id:passRoom.id,invite_id:inviteId});
 assert.ok((await request(room+"/read",{room_id:passRoom.id},guestLogin.access_token)).status>=400);
 assert.equal((await exReq(guestLogin.access_token,"redeem",{token:inviteToken})).status,403);
 pass("actual N1-N2 named external guest on paid pass, no cross-account token reuse, lobby and revocation");
 const currentPass=await ok(room+"/read",{room_id:passRoom.id},ps);
 assert.equal(startedPass.status,"open");
 const endedPass=await ok(room+"/command",{room_id:passRoom.id,request_id:randomUUID(),expected_revision:currentPass.revision,action:"end"},ps);
 assert.equal(endedPass.status,"ended");
 assert.ok((await request(room+"/create",{...meeting,room_id:randomUUID()},ps)).status>=400);
 pass("actual N1 paid-pass fixture binds exactly one concurrent room, agenda, scoped lifecycle and no global entitlement");

 const hs=await login(h),gs=await login(g),os=await login(o);
 // A separate fixture proves real password rotation without disturbing the room accounts.
 const rotationUser=await fixture(other,"manager");
 const oldSession=await login(rotationUser),otherDevice=await login(rotationUser);
 const newPassword="Qa8!"+randomBytes(18).toString("hex"),changeId=randomUUID();
 const changed=await ok(auth+"/change-password",{current_password:rotationUser.password,new_password:newPassword,request_id:changeId},oldSession.access_token);
 assert.equal(changed.changed,true);assert.equal(changed.reconnect,true);
 assert.equal((await request(room+"/list",{},oldSession.access_token)).status,403);
 assert.equal((await request(room+"/list",{},otherDevice.access_token)).status,403);
 assert.equal((await request(auth+"/login",{identifier:rotationUser.login,password:rotationUser.password,installation_id:randomUUID(),platform:"web"})).status,401);
 const rotated=await login({login:rotationUser.login,password:newPassword});assert.equal(rotated.member_id,rotationUser.id);
 pass("actual GoTrue password rotation and revocation of two devices");
 // Independent synthetic recovery fixture. Never print the password or key.
 const recoverable=await fixture(other,"staff");
 const recoverSession=await login(recoverable),recoverOther=await login(recoverable);
 assert.equal((await request(auth+"/recovery-enroll",{current_password:"incorrect"},recoverSession.access_token)).status,401);
 const keyResult=await ok(auth+"/recovery-enroll",{current_password:recoverable.password},recoverSession.access_token);
 assert.match(keyResult.recovery_key,/^[a-f0-9]{64}$/);
 const replacement="Qa9!"+randomBytes(18).toString("hex"),recoveryRequest={identifier:recoverable.login,recovery_key:keyResult.recovery_key,new_password:replacement,request_id:randomUUID(),installation_id:randomUUID(),platform:"web"};
 assert.equal((await request(auth+"/recover-key",{...recoveryRequest,recovery_key:randomBytes(32).toString("hex")})).status,401);
 assert.equal((await ok(auth+"/recover-key",recoveryRequest)).recovered,true);
 assert.equal((await request(room+"/list",{},recoverSession.access_token)).status,403);
 assert.equal((await request(room+"/list",{},recoverOther.access_token)).status,403);
 assert.equal((await request(auth+"/recover-key",recoveryRequest)).status,401);
 assert.equal((await request(auth+"/login",{identifier:recoverable.login,password:recoverable.password,installation_id:randomUUID(),platform:"web"})).status,401);
 assert.equal((await login({login:recoverable.login,password:replacement})).member_id,recoverable.id);
 pass("actual offline recovery proof, one-use key, GoTrue credential replacement and two-device revocation");

 assert.equal(hs.member_id,h.id);assert.equal(gs.member_id,g.id);assert.equal(os.active_workspace_id,other);
 const centerReq=(token,action,data={})=>request(auth+"/identity",{action:"center-"+action,data},token);
 const centerOk=(token,action,data={})=>ok(auth+"/identity",{action:"center-"+action,data},token);
 const privateData={peer_id:g.id,message_id:randomUUID(),body:"Synthetic private workspace message"};
 assert.ok((await centerOk(hs.access_token,"contacts",{query:"staff"})).items.some(x=>x.member_id===g.id));
 assert.deepEqual((await centerOk(hs.access_token,"contacts",{query:"not present"})).items,[]);
 assert.equal((await centerReq(hs.access_token,"contacts",{query:"x".repeat(101)})).status,403);
 // V2-02.4: presence is private by default, opt-in is tenant/member scoped and the server owns the TTL.
 const wmOnline=async(token,id,onlineOnly=false)=>(await centerOk(token,"contacts",{online_only:onlineOnly})).items.find(x=>x.member_id===id);
 assert.equal((await centerOk(gs.access_token,"presence",{})).visible,false);
 assert.equal((await centerOk(gs.access_token,"presence-beat",{})).visible,false);
 assert.equal((await wmOnline(hs.access_token,g.id)).online,false);
 assert.equal(await wmOnline(hs.access_token,g.id,true),undefined);
 assert.equal((await centerReq(gs.access_token,"presence-save",{visible:true,member_id:h.id})).status,403);
 assert.equal((await centerReq(hs.access_token,"contacts",{online_only:"true"})).status,403);
 assert.equal((await centerOk(gs.access_token,"presence-save",{visible:true})).visible,true);
 const wmVisibleContact=await wmOnline(hs.access_token,g.id,true);
 assert.equal(wmVisibleContact.online,true);assert.equal("presence_at" in wmVisibleContact,false);assert.equal("presence_visible" in wmVisibleContact,false);
 assert.equal(await wmOnline(os.access_token,g.id,true),undefined);
 // Only disposable service-role fixtures can age timestamps; avoid waiting 90 seconds or altering a production database.
 const wmPresenceSecond=await login(g);
 assert.equal((await centerOk(wmPresenceSecond.access_token,"presence-beat",{})).visible,true);
 const wmAgePresence=async id=>success(base+"/rest/v1/wm_device_sessions?id=eq."+id,{presence_at:new Date(Date.now()-120000).toISOString()},service,service,"PATCH");
 await wmAgePresence(gs.device_id);assert.equal((await wmOnline(hs.access_token,g.id)).online,true);
 await wmAgePresence(wmPresenceSecond.device_id);assert.equal((await wmOnline(hs.access_token,g.id)).online,false);
 assert.equal((await centerOk(wmPresenceSecond.access_token,"presence-beat",{})).visible,true);
 assert.equal((await wmOnline(hs.access_token,g.id)).online,true);
 assert.equal((await request(auth+"/logout",{},wmPresenceSecond.access_token)).status,204);
 assert.equal((await centerReq(wmPresenceSecond.access_token,"presence-beat",{})).status,403);
 assert.equal((await wmOnline(hs.access_token,g.id)).online,false);
 assert.equal((await centerOk(gs.access_token,"presence-beat",{})).visible,true);
 assert.equal((await wmOnline(hs.access_token,g.id)).online,true);
 assert.equal((await centerOk(gs.access_token,"presence-save",{visible:false})).visible,false);
 assert.equal((await centerOk(gs.access_token,"presence-beat",{})).visible,false);
 assert.equal((await wmOnline(hs.access_token,g.id)).online,false);
 assert.equal(await wmOnline(hs.access_token,g.id,true),undefined);
 pass("PASS V2 Edge presence opt-in, hidden heartbeat, server filter and tenant isolation");
 // V2-02.2: signaling lifecycle only; no media transport or device capture.
 {
 const callH=hs.access_token,callG=gs.access_token,callO=os.access_token;
 const directCall={call_id:randomUUID(),peer_id:g.id,kind:"video"},callId={call_id:directCall.call_id};
 assert.equal((await centerReq(callH,"call-request",{...directCall,peer_id:o.id})).status,403);
 assert.equal((await centerReq(callH,"call-request",{...directCall,peer_id:h.id})).status,403);
 assert.equal((await centerReq(callH,"call-request",{...directCall,kind:"screen"})).status,403);
 assert.equal((await centerReq(callH,"call-request",{...directCall,caller_id:g.id})).status,403);
 const signal=await centerOk(callH,"call-request",directCall);
 assert.equal(signal.state,"requested");assert.equal(signal.direction,"outgoing");assert.equal(signal.kind,"video");
 assert.deepEqual(await centerOk(callH,"call-request",directCall),signal);
 assert.equal((await centerReq(callH,"call-request",{...directCall,kind:"audio"})).status,403);
 assert.equal((await centerReq(callG,"call-request",{call_id:randomUUID(),peer_id:h.id,kind:"audio"})).status,403);
 assert.equal((await centerReq(callO,"call-read",callId)).status,403);
 assert.equal((await centerReq(callO,"call-accept",callId)).status,403);
 assert.deepEqual((await centerOk(callO,"call-list",{})).items,[]);
 assert.equal((await centerReq(callH,"call-accept",callId)).status,403);
 const incoming=(await centerOk(callG,"call-list",{})).items.find(x=>x.id===directCall.call_id);
 assert.equal(incoming.direction,"incoming");assert.equal(incoming.peer_id,h.id);assert.equal(incoming.state,"requested");
 for(const key of ["caller_session","callee_session","workspace_id","token","url"])assert.equal(key in incoming,false);
 assert.equal((await centerOk(callG,"call-accept",callId)).state,"accepted");
 assert.equal((await centerOk(callG,"call-accept",callId)).state,"accepted");
 assert.equal((await centerOk(callH,"call-read",callId)).state,"accepted");
 assert.equal((await centerReq(callH,"call-cancel",callId)).status,403);
 assert.equal((await centerOk(callG,"call-end",callId)).state,"ended");
 assert.equal((await centerOk(callG,"call-end",callId)).state,"ended");
 const declined={call_id:randomUUID(),peer_id:g.id,kind:"audio"};
 await centerOk(callH,"call-request",declined);assert.equal((await centerOk(callG,"call-decline",{call_id:declined.call_id})).state,"declined");
 const cancelled={call_id:randomUUID(),peer_id:g.id,kind:"audio"};
 await centerOk(callH,"call-request",cancelled);assert.equal((await centerOk(callH,"call-cancel",{call_id:cancelled.call_id})).state,"cancelled");
 const expired={call_id:randomUUID(),peer_id:g.id,kind:"audio"};
 await centerOk(callH,"call-request",expired);
 await success(base+"/rest/v1/wm_direct_calls?id=eq."+expired.call_id,{created_at:new Date(Date.now()-120000).toISOString(),deadline:new Date(Date.now()-60000).toISOString()},service,service,"PATCH");
 assert.equal((await centerOk(callG,"call-read",{call_id:expired.call_id})).state,"expired");
 assert.equal((await centerReq(callG,"call-accept",{call_id:expired.call_id})).status,403);
 assert.equal((await centerOk(callH,"call-list",{})).items.length,4);
 assert.ok((await json(base+"/rest/v1/wm_direct_calls",undefined,anon,anon,"GET")).status>=400);
 pass("PASS V2 direct call signaling: scoped request, accept, decline, cancel, end, expiration and history; no media");
 }
 await centerOk(hs.access_token,"send",privateData);await centerOk(hs.access_token,"send",privateData);
 assert.equal((await centerReq(hs.access_token,"send",{...privateData,body:"changed"})).status,403);
 assert.equal((await centerReq(hs.access_token,"send",{...privateData,peer_id:o.id})).status,403);
 assert.equal((await centerReq(os.access_token,"thread",{peer_id:g.id})).status,403);
 assert.equal((await centerOk(gs.access_token,"thread",{peer_id:h.id})).items.length,1);
 assert.equal((await centerReq(hs.access_token,"seen",{peer_id:g.id,message_id:privateData.message_id})).status,403);
 await centerOk(gs.access_token,"seen",{peer_id:h.id,message_id:privateData.message_id});
 assert.ok((await centerOk(hs.access_token,"thread",{peer_id:g.id,query:"workspace"})).items[0].read_at);
 assert.deepEqual((await centerOk(gs.access_token,"thread",{peer_id:h.id,query:"not present"})).items,[]);
 assert.equal((await centerReq(gs.access_token,"statistics",{days:30})).status,403);
 const consolidated=await centerOk(hs.access_token,"statistics",{days:30});assert.equal(consolidated.scope,"enterprise");assert.ok(Number.isInteger(consolidated.polls_closed)&&consolidated.polls_closed>=0);assert.ok(Number.isInteger(consolidated.tasks_done)&&consolidated.tasks_done>=0);
 assert.equal((await centerReq(hs.access_token,"statistics",{days:999})).status,403);
 for(const period of ["daily","weekly","monthly","quarterly","yearly"]){const m=await centerOk(hs.access_token,"statistics",{period});assert.equal(m.period,period);assert.ok(Number.isSafeInteger(m.start_ms)&&m.start_ms<=m.end_ms);assert.ok(m.polls_effectively_closed>=m.polls_closed);}
 assert.equal((await centerReq(gs.access_token,"statistics",{period:"monthly"})).status,403);
 assert.equal((await centerReq(hs.access_token,"statistics",{period:"invalid"})).status,403);
 assert.equal((await centerReq(hs.access_token,"statistics",{period:"weekly",days:7})).status,403);
  // Regression: the real Edge router must reach the specialized, service-only periodic RPC.
  const periodicInitial=await centerOk(hs.access_token,"periodic-list");assert.equal(periodicInitial.timezone,"Africa/Douala");assert.equal(periodicInitial.scope,"enterprise");
  assert.equal((await centerReq(gs.access_token,"periodic-list")).status,403);
  assert.equal((await centerReq(gs.access_token,"periodic-save",{cadence:"weekly",enabled:true})).status,403);
  assert.equal((await centerReq(hs.access_token,"periodic-save",{cadence:"invalid",enabled:true})).status,403);
  assert.equal((await centerReq(hs.access_token,"periodic-save",{cadence:"weekly",enabled:"true"})).status,403);
  const periodicOn=await centerOk(hs.access_token,"periodic-save",{cadence:"weekly",enabled:true});assert.ok(periodicOn.preferences.some(p=>p.cadence==="weekly"&&p.enabled===true));
  const periodicOff=await centerOk(hs.access_token,"periodic-save",{cadence:"weekly",enabled:false});assert.ok(periodicOff.preferences.some(p=>p.cadence==="weekly"&&p.enabled===false));
  pass("B4 Edge periodic route: list, explicit consent, disable, invalid input and staff denial");
 pass("B4 actual calendar statistics and scope");
 const page=await centerOk(gs.access_token,"thread",{peer_id:h.id,query:"workspace",page_size:1});assert.equal(page.items[0].id,privateData.message_id);assert.equal(page.next_before,null);
 assert.deepEqual((await centerOk(gs.access_token,"thread",{peer_id:h.id,query:"workspace",page_size:1,before_id:privateData.message_id})).items,[]);
 assert.equal((await centerReq(os.access_token,"thread",{peer_id:g.id,before_id:privateData.message_id})).status,403);
 assert.equal((await centerReq(gs.access_token,"thread",{peer_id:h.id,before_id:"invalid"})).status,403);
 pass("B2 actual direct chat scoped keyset page and invalid cursor denial");
 const directReply={peer_id:h.id,message_id:randomUUID(),body:"Synthetic threaded answer",reply_to:privateData.message_id};
 await centerOk(gs.access_token,"send",directReply);await centerOk(gs.access_token,"send",directReply);
 const answer=(await centerOk(hs.access_token,"thread",{peer_id:g.id,query:"threaded answer"})).items;
 assert.equal(answer.length,1);assert.equal(answer[0].reply_to,privateData.message_id);assert.equal(answer[0].reply_excerpt,privateData.body);
 assert.equal((await centerReq(gs.access_token,"send",{...directReply,reply_to:directReply.message_id})).status,403);
 const {reply_to,...noReply}=directReply;assert.equal((await centerReq(gs.access_token,"send",noReply)).status,403);
 assert.equal((await centerReq(hs.access_token,"send",{peer_id:o.id,message_id:randomUUID(),body:"forbidden reference",reply_to:privateData.message_id})).status,403);
 assert.equal((await centerReq(gs.access_token,"send",{...directReply,message_id:randomUUID(),reply_to:randomUUID()})).status,403);
 pass("B2 actual direct reply source excerpt, exact retry and forbidden reference denial");
 pass("workspace private chat exact retry, peer/tenant denial, search, explicit read acknowledgement and role-scoped summary");
 // V2-02.3: private deletion is per account; withdrawal belongs to the sender.
 const deletionFixture={peer_id:g.id,message_id:randomUUID(),body:"V2 synthetic deletion fixture"};
 await centerOk(hs.access_token,"send",deletionFixture);
 const deletionReply={peer_id:h.id,message_id:randomUUID(),body:"V2 synthetic deletion reply",reply_to:deletionFixture.message_id};
 await centerOk(gs.access_token,"send",deletionReply);
 const recipientDeletion={peer_id:h.id,message_id:deletionFixture.message_id};
 const senderDeletion={peer_id:g.id,message_id:deletionFixture.message_id};
 assert.equal((await centerReq(gs.access_token,"delete-all",recipientDeletion)).status,403);
 assert.equal((await centerReq(os.access_token,"delete-self",senderDeletion)).status,403);
 await centerOk(gs.access_token,"delete-self",recipientDeletion);
 await centerOk(gs.access_token,"delete-self",recipientDeletion);
 assert.deepEqual((await centerOk(gs.access_token,"thread",{peer_id:h.id,query:deletionFixture.body})).items,[]);
 assert.equal((await centerOk(hs.access_token,"thread",{peer_id:g.id,query:deletionFixture.body})).items.length,1);
 assert.equal((await centerOk(gs.access_token,"thread",{peer_id:h.id,query:deletionReply.body})).items[0].reply_excerpt,null);
 assert.equal((await centerReq(gs.access_token,"seen",recipientDeletion)).status,403);
 await centerOk(hs.access_token,"delete-all",senderDeletion);
 await centerOk(hs.access_token,"delete-all",senderDeletion);
 await centerOk(hs.access_token,"send",deletionFixture);
 assert.deepEqual((await centerOk(hs.access_token,"thread",{peer_id:g.id,query:deletionFixture.body})).items,[]);
 assert.equal((await centerOk(hs.access_token,"thread",{peer_id:g.id,query:deletionReply.body})).items[0].reply_excerpt,null);
 assert.equal((await centerReq(gs.access_token,"send",{...deletionReply,message_id:randomUUID()})).status,403);
 // Hide the extra reply on both accounts to preserve historical fixture counts.
 await centerOk(gs.access_token,"delete-all",{peer_id:h.id,message_id:deletionReply.message_id});
 pass("PASS V2 private chat deletion: self isolation, sender withdrawal, retry, search, reply excerpt and tenant denial");


 // B2 collective conversations: three genuine accounts, no implicit administrator or tenant access.
 const b2groupW=await createWorkspace("B2 dedicated group workspace");
 const b2gh=await fixture(b2groupW,"promoteur"),b2ga=await fixture(b2groupW,"staff"),b2gc=await fixture(b2groupW,"staff"),b2gd=await fixture(b2groupW,"manager");
 const b2ghs=await login(b2gh),b2gas=await login(b2ga),b2gcs=await login(b2gc),b2gds=await login(b2gd);
 const groupReq=(token,action,data={})=>request(auth+"/identity",{action:"group-chat-"+action,data},token);
 const groupOk=(token,action,data={})=>ok(auth+"/identity",{action:"group-chat-"+action,data},token);
 const chatGroupId=randomUUID(),groupPayload={group_id:chatGroupId,name:"B2 discussion",member_ids:[b2ga.id,b2gc.id]};
 assert.equal((await groupReq(b2ghs.access_token,"create",{...groupPayload,member_ids:[b2ga.id,o.id]})).status,403);
 await groupOk(b2ghs.access_token,"create",groupPayload);
 await groupOk(b2ghs.access_token,"create",{...groupPayload,member_ids:[b2gc.id,b2ga.id]});
 assert.equal((await groupReq(b2ghs.access_token,"create",{...groupPayload,name:"Changed"})).status,403);
 const groupMessage={group_id:chatGroupId,message_id:randomUUID(),body:"B2 group message"};
 await groupOk(b2gas.access_token,"send",groupMessage);await groupOk(b2gas.access_token,"send",groupMessage);
 assert.equal((await groupReq(b2gas.access_token,"send",{...groupMessage,body:"Changed"})).status,403);
 for(const s of [b2ghs,b2gcs]){const t=await groupOk(s.access_token,"thread",{group_id:chatGroupId});assert.equal(t.items.length,1);assert.equal(t.items[0].body,groupMessage.body)}
 assert.ok((await groupOk(b2gcs.access_token,"list")).items.some(x=>x.id===chatGroupId));
 assert.equal((await groupOk(b2ghs.access_token,"members",{group_id:chatGroupId})).items.length,3);
 for(const s of [b2gds,os]){assert.equal((await groupReq(s.access_token,"thread",{group_id:chatGroupId})).status,403);assert.equal((await groupReq(s.access_token,"send",groupMessage)).status,403);assert.ok(!(await groupOk(s.access_token,"list")).items.some(x=>x.id===chatGroupId))}
 assert.equal((await groupReq(b2gas.access_token,"seen",groupMessage)).status,403);
 await groupOk(b2gcs.access_token,"seen",groupMessage);
 assert.ok((await groupOk(b2gcs.access_token,"thread",{group_id:chatGroupId})).items[0].read_at);
 assert.equal((await groupReq(b2gas.access_token,"remove",{group_id:chatGroupId,member_id:b2gc.id})).status,403);
 // Actual isolated Storage + Edge + ACL: same binary, stable UUID, no public URL.
 const mediaReq=(token,action,data)=>request(auth+"/chat-media",{action,data},token),mediaOk=(token,action,data)=>ok(auth+"/chat-media",{action,data},token);
 const pdf=Buffer.from("%PDF-1.4\nB2 disposable test\n%%EOF"),pdfId=randomUUID(),pdfPayload={group_id:chatGroupId,id:pdfId,kind:"file",mime:"application/pdf",name:"fixture.pdf",content:pdf.toString("base64")};
 const storedPdf=await mediaOk(b2ghs.access_token,"upload",pdfPayload);
 assert.equal(storedPdf.state,"ready");assert.equal(storedPdf.key,undefined);
 assert.deepEqual(await mediaOk(b2ghs.access_token,"upload",pdfPayload),storedPdf);
 assert.equal((await mediaReq(b2ghs.access_token,"upload",{...pdfPayload,name:"changed.pdf"})).status,403);
 assert.equal((await mediaReq(b2ghs.access_token,"upload",{...pdfPayload,id:randomUUID(),content:Buffer.from("<svg>test</svg>").toString("base64")})).status,400);
 const gotPdf=await mediaOk(b2gcs.access_token,"download",{group_id:chatGroupId,id:pdfId});
 assert.deepEqual(Buffer.from(gotPdf.content,"base64"),pdf);
 for(const x of [b2gds,os])assert.equal((await mediaReq(x.access_token,"download",{group_id:chatGroupId,id:pdfId})).status,403);
 const unauth=await fetch(base+"/storage/v1/object/public/wm-chat-media/"+b2groupW+"/"+pdfId);assert.ok(!unauth.ok);
 // Audio container fixture validates bytes and ACL, not actual microphone playback.
 const ogg=Buffer.from("OggS B2 synthetic container"),voiceId=randomUUID(),voicePayload={peer_id:b2ga.id,id:voiceId,kind:"voice",mime:"audio/ogg",name:"voice.ogg",content:ogg.toString("base64")};
 await mediaOk(b2ghs.access_token,"upload",voicePayload);
 assert.deepEqual(Buffer.from((await mediaOk(b2gas.access_token,"download",{peer_id:b2gh.id,id:voiceId})).content,"base64"),ogg);
 assert.equal((await mediaReq(b2gcs.access_token,"download",{peer_id:b2gh.id,id:voiceId})).status,403);
 assert.equal((await mediaReq(b2gas.access_token,"revoke",{peer_id:b2gh.id,id:voiceId})).status,403);
 await mediaOk(b2ghs.access_token,"revoke",{peer_id:b2ga.id,id:voiceId});
 assert.equal((await mediaReq(b2gas.access_token,"download",{peer_id:b2gh.id,id:voiceId})).status,403);
 // Advance only the disposable revoked row beyond cleanup grace; fresh PDF stays intact.
 await success(base+"/rest/v1/wm_chat_media?id=eq."+voiceId,{revoked_at:new Date(Date.now()-180000).toISOString()},service,service,"PATCH");
 assert.deepEqual(await purgeRevokedChatMedia({base,serviceKey:service}),{removed:1});
 assert.deepEqual(await purgeRevokedChatMedia({base,serviceKey:service}),{removed:0});
 const gone=await fetch(base+"/storage/v1/object/authenticated/wm-chat-media/"+b2groupW+"/"+voiceId,{headers:{apikey:service,Authorization:"Bearer "+service}});assert.ok(!gone.ok);
 assert.deepEqual(Buffer.from((await mediaOk(b2gcs.access_token,"download",{group_id:chatGroupId,id:pdfId})).content,"base64"),pdf);
 pass("B2 real private Storage verified deletion, durable revoke, repeat cleanup and fresh media preserved");
 await groupOk(b2ghs.access_token,"remove",{group_id:chatGroupId,member_id:b2gc.id});
 assert.equal((await mediaReq(b2gcs.access_token,"download",{group_id:chatGroupId,id:pdfId})).status,403);
 assert.equal((await groupReq(b2gcs.access_token,"thread",{group_id:chatGroupId})).status,403);
 assert.equal((await groupReq(b2gcs.access_token,"send",{...groupMessage,message_id:randomUUID()})).status,403);
 assert.equal((await groupOk(b2ghs.access_token,"members",{group_id:chatGroupId})).items.length,2);
 assert.equal((await groupReq(b2gas.access_token,"rename",{group_id:chatGroupId,name:"Denied"})).status,403);
 assert.equal((await groupReq(b2gas.access_token,"add",{group_id:chatGroupId,member_id:b2gd.id})).status,403);
 assert.equal((await groupReq(b2ghs.access_token,"add",{group_id:chatGroupId,member_id:o.id})).status,403);
 await groupOk(b2ghs.access_token,"rename",{group_id:chatGroupId,name:"B2 renamed"});
 assert.ok((await groupOk(b2ghs.access_token,"list")).items.some(x=>x.id===chatGroupId&&x.name==="B2 renamed"));
 await groupOk(b2ghs.access_token,"create",groupPayload); // exact original request after rename must not overwrite it
 // Separate group deletion fixture: do not alter historical scenario counts.
 const deletionGroupId=randomUUID();
 await groupOk(b2ghs.access_token,"create",{group_id:deletionGroupId,name:"V2 group deletion fixture",member_ids:[b2ga.id,b2gd.id]});
 const deletedGroupMessage={group_id:deletionGroupId,message_id:randomUUID(),body:"V2 group message withdrawal"};
 await groupOk(b2gas.access_token,"send",deletedGroupMessage);
 const groupDeleteReply={group_id:deletionGroupId,message_id:randomUUID(),body:"V2 group withdrawal reply",reply_to:deletedGroupMessage.message_id};
 await groupOk(b2ghs.access_token,"send",groupDeleteReply);
 const groupDeleteData={group_id:deletionGroupId,message_id:deletedGroupMessage.message_id};
 assert.equal((await groupReq(b2ghs.access_token,"delete-all",groupDeleteData)).status,403);
 assert.equal((await groupReq(os.access_token,"delete-self",groupDeleteData)).status,403);
 await groupOk(b2ghs.access_token,"delete-self",groupDeleteData);
 await groupOk(b2ghs.access_token,"delete-self",groupDeleteData);
 assert.deepEqual((await groupOk(b2ghs.access_token,"thread",{group_id:deletionGroupId,query:deletedGroupMessage.body})).items,[]);
 assert.equal((await groupOk(b2gds.access_token,"thread",{group_id:deletionGroupId,query:deletedGroupMessage.body})).items.length,1);
 assert.equal((await groupOk(b2ghs.access_token,"thread",{group_id:deletionGroupId,query:groupDeleteReply.body})).items[0].reply_preview,null);
 await groupOk(b2gas.access_token,"delete-all",groupDeleteData);
 await groupOk(b2gas.access_token,"delete-all",groupDeleteData);
 await groupOk(b2gas.access_token,"send",deletedGroupMessage);
 assert.deepEqual((await groupOk(b2gds.access_token,"thread",{group_id:deletionGroupId,query:deletedGroupMessage.body})).items,[]);
 assert.equal((await groupOk(b2gds.access_token,"thread",{group_id:deletionGroupId,query:groupDeleteReply.body})).items[0].reply_preview,null);
 assert.equal((await groupReq(b2gds.access_token,"seen",groupDeleteData)).status,403);
 assert.equal((await groupReq(b2gds.access_token,"send",{...groupDeleteReply,message_id:randomUUID()})).status,403);
 pass("PASS V2 group chat deletion: independent visibility, sender-only withdrawal, idempotence and reply denial");

 await groupOk(b2ghs.access_token,"add",{group_id:chatGroupId,member_id:b2gc.id});
 await groupOk(b2ghs.access_token,"add",{group_id:chatGroupId,member_id:b2gd.id});
 for(const x of [b2gcs,b2gds]){assert.equal((await mediaReq(x.access_token,"download",{group_id:chatGroupId,id:pdfId})).status,403);assert.equal((await mediaOk(x.access_token,"list",{group_id:chatGroupId})).items.length,0)}
 pass("B2 actual private Storage chat file/voice integrity, retry, tenant ACL, revoke and no pre-admission media");
 for(const x of [b2gcs,b2gds]){assert.equal((await groupOk(x.access_token,"thread",{group_id:chatGroupId})).items.length,0);assert.equal((await groupReq(x.access_token,"seen",groupMessage)).status,403)}
 const newMessage={group_id:chatGroupId,message_id:randomUUID(),body:"B2 new after admission"};
 await groupOk(b2ghs.access_token,"send",newMessage);
 for(const x of [b2gcs,b2gds])assert.deepEqual((await groupOk(x.access_token,"thread",{group_id:chatGroupId})).items.map(m=>m.id),[newMessage.message_id]);
 // Scoped replies, explicit mentions, stable keyset cursor and owner-only reports.
 const advanced={group_id:chatGroupId,message_id:randomUUID(),body:"B2 reply mention fixture",reply_to:newMessage.message_id,mention_ids:[b2ga.id]};
 await groupOk(b2ghs.access_token,"send",advanced);await groupOk(b2ghs.access_token,"send",advanced);
 assert.equal((await groupReq(b2ghs.access_token,"send",{...advanced,mention_ids:[b2gc.id]})).status,403);
 assert.equal((await groupReq(b2ghs.access_token,"send",{...advanced,message_id:randomUUID(),mention_ids:[o.id]})).status,403);
 assert.equal((await groupReq(b2gcs.access_token,"send",{...advanced,message_id:randomUUID(),reply_to:groupMessage.message_id})).status,403);
 const pageOne=await groupOk(b2gas.access_token,"thread",{group_id:chatGroupId,limit:1});
 assert.deepEqual(pageOne.items.map(m=>m.id),[advanced.message_id]);assert.equal(pageOne.items[0].reply_preview,newMessage.body);assert.deepEqual(pageOne.items[0].mention_ids,[b2ga.id]);
 const pageTwo=await groupOk(b2gas.access_token,"thread",{group_id:chatGroupId,limit:1,before_id:pageOne.next_before_id});
 assert.deepEqual(pageTwo.items.map(m=>m.id),[newMessage.message_id]);
 assert.equal((await groupReq(b2gcs.access_token,"thread",{group_id:chatGroupId,before_id:groupMessage.message_id})).status,403);
 const report={group_id:chatGroupId,message_id:advanced.message_id,reason:"spam"};
 await groupOk(b2gas.access_token,"report",report);await groupOk(b2gas.access_token,"report",report);
 assert.equal((await groupReq(b2gas.access_token,"reports",{group_id:chatGroupId})).status,403);
 assert.equal((await groupReq(b2ghs.access_token,"report",report)).status,403);
 assert.equal((await groupOk(b2ghs.access_token,"reports",{group_id:chatGroupId})).items.length,1);
 await groupOk(b2ghs.access_token,"resolve-report",{group_id:chatGroupId,message_id:advanced.message_id,reporter_id:b2ga.id});
 assert.equal((await groupOk(b2ghs.access_token,"reports",{group_id:chatGroupId})).items.length,0);
 {
 const watchGroup=randomUUID();
 await groupOk(b2ghs.access_token,"create",{group_id:watchGroup,name:"B2 watch fixture",member_ids:[b2ga.id,b2gc.id]});
 const watched=await groupOk(b2gas.access_token,"watch",{group_id:watchGroup,limit:50});
 assert.equal(watched.changed,true);assert.match(watched.version,/^[a-f0-9]{64}$/);
 assert.equal((await groupReq(os.access_token,"watch",{group_id:watchGroup,limit:50})).status,403);
 const changeWatch=groupOk(b2gas.access_token,"watch",{group_id:watchGroup,limit:50,after:watched.version});
 await wait(900);
 const watchMessage={group_id:watchGroup,message_id:randomUUID(),body:"B2 authenticated change notification"};
 await groupOk(b2ghs.access_token,"send",watchMessage);
 const changed=await changeWatch;assert.equal(changed.changed,true);assert.notEqual(changed.version,watched.version);assert.ok(changed.thread.items.some(m=>m.id===watchMessage.message_id&&m.body===watchMessage.body));
 const revokedWatch=groupReq(b2gas.access_token,"watch",{group_id:watchGroup,limit:50,after:changed.version});
 await wait(900);await groupOk(b2ghs.access_token,"remove",{group_id:watchGroup,member_id:b2ga.id});
 assert.equal((await revokedWatch).status,403);
 await groupOk(b2ghs.access_token,"add",{group_id:watchGroup,member_id:b2ga.id});
 assert.equal((await groupOk(b2gas.access_token,"watch",{group_id:watchGroup,limit:50})).thread.items.length,0);
 pass("B2 actual authenticated bounded watch: change delivery, tenant denial, in-flight revocation and readmission history");
 }
 pass("B2 group cursor, reply/mention scope, idempotent report and owner resolution");
 // Dedicated room scoped attachments and voice; no effect on existing fixture/statistics.
 const b2room=randomUUID();
 let b2state=await ok(room+"/create",{room_id:b2room,title:"B2 media room",description:"Disposable",scheduled_ms:Date.now(),duration_minutes:30,invitees:[b2ga.id]},b2ghs.access_token);
 const b2cmd=async(token,action,value=null,target=null)=>{b2state=await ok(room+"/command",{room_id:b2room,request_id:randomUUID(),expected_revision:b2state.revision,action,value,target},token);return b2state};
 const agendaScope={room_id:b2room,channel:"agenda"},chatScope={room_id:b2room,channel:"room-chat"},b2AgendaMediaId=randomUUID(),roomVoiceId=randomUUID();
 const agendaFile={...agendaScope,id:b2AgendaMediaId,kind:"file",mime:"application/pdf",name:"agenda.pdf",content:pdf.toString("base64")};
 await mediaOk(b2ghs.access_token,"upload",agendaFile);
 assert.equal((await mediaReq(b2gas.access_token,"download",{...agendaScope,id:b2AgendaMediaId})).status,403);
 await b2cmd(b2gas.access_token,"respond","accepted");
 assert.deepEqual(Buffer.from((await mediaOk(b2gas.access_token,"download",{...agendaScope,id:b2AgendaMediaId})).content,"base64"),pdf);
 assert.equal((await mediaReq(b2gas.access_token,"upload",{...agendaFile,id:randomUUID()})).status,403);
 assert.equal((await mediaReq(b2gcs.access_token,"download",{...agendaScope,id:b2AgendaMediaId})).status,403);
 assert.equal((await mediaReq(os.access_token,"download",{...agendaScope,id:b2AgendaMediaId})).status,403);
 assert.equal((await mediaReq(b2ghs.access_token,"download",{...chatScope,id:b2AgendaMediaId})).status,403);
 await b2cmd(b2ghs.access_token,"start");
 const qualityBefore=b2state.participants.map(p=>({memberId:p.memberId,mic:p.mic,screen:p.screen}));
 await b2cmd(b2ghs.access_token,"presentation_quality","low");
 assert.equal(b2state.presentationCeiling,"low");assert.deepEqual(b2state.participants.map(p=>({memberId:p.memberId,mic:p.mic,screen:p.screen})),qualityBefore);
 assert.equal((await request(room+"/command",{room_id:b2room,request_id:randomUUID(),expected_revision:b2state.revision,action:"presentation_quality",value:"high"},b2gas.access_token)).status,409);
 await b2cmd(b2ghs.access_token,"presentation_quality","high");
 pass("B2 server-authorized presentation ceiling changes without altering camera/microphone rights");
 const roomVoice={...chatScope,id:roomVoiceId,kind:"voice",mime:"audio/ogg",name:"room-voice.ogg",content:ogg.toString("base64")};
 await mediaOk(b2gas.access_token,"upload",roomVoice);
 assert.deepEqual(Buffer.from((await mediaOk(b2ghs.access_token,"download",{...chatScope,id:roomVoiceId})).content,"base64"),ogg);
 await b2cmd(b2ghs.access_token,"chat_permission",false,b2ga.id);
 assert.equal((await mediaReq(b2gas.access_token,"upload",{...roomVoice,id:randomUUID()})).status,403);
 await b2cmd(b2ghs.access_token,"pause");
 assert.equal((await mediaReq(b2gas.access_token,"download",{...chatScope,id:roomVoiceId})).status,403);
 await b2cmd(b2ghs.access_token,"resume");
 await b2cmd(b2ghs.access_token,"end");
 assert.equal((await mediaReq(b2ghs.access_token,"download",{...agendaScope,id:b2AgendaMediaId})).status,403);
 assert.equal((await mediaReq(b2ghs.access_token,"download",{...chatScope,id:roomVoiceId})).status,403);
 pass("B2 actual agenda and room media: host upload, RSVP and tenant scope, chat permission, pause and closure");
 pass("B2 group rename, add/rejoin, exact original retry and pre-admission history isolation");
 pass("B2 collective group: three accounts, exact retry, explicit read, nonmember/tenant denial and removal");

 // Dedicated support agents, no implicit rights for a tenant promoter.
 const sa=await fixture(other,"staff"),sb=await fixture(other,"staff"),sas=await login(sa),sbs=await login(sb);
 await rest("wm_support_agents",{account_id:sa.id,enabled:true});await rest("wm_support_agents",{account_id:sb.id,enabled:true});
 const sr=(token,action,data={})=>request(auth+"/identity",{action:"support-"+action,data},token);
 const sk=(token,action,data={})=>ok(auth+"/identity",{action:"support-"+action,data},token);
 assert.equal((await sk(hs.access_token,"capabilities")).agent,false);
 const supportTicket={ticket_id:randomUUID(),message_id:randomUUID(),subject:"Synthetic support request",category:"meeting",body:"Synthetic issue"};
 await sk(hs.access_token,"create",supportTicket);await sk(hs.access_token,"create",supportTicket);
 assert.equal((await sr(gs.access_token,"read",{ticket_id:supportTicket.ticket_id})).status,403);
 assert.equal((await sr(os.access_token,"queue")).status,403);
 assert.equal((await sr(sas.access_token,"read",{ticket_id:supportTicket.ticket_id})).status,403);
 assert.equal((await sr(sas.access_token,"reply",{ticket_id:supportTicket.ticket_id,message_id:randomUUID(),body:"Must not write before claim"})).status,403);
 assert.equal((await sr(sas.access_token,"close",{ticket_id:supportTicket.ticket_id})).status,403);
 const claim=await Promise.all([sr(sas.access_token,"claim",{ticket_id:supportTicket.ticket_id}),sr(sbs.access_token,"claim",{ticket_id:supportTicket.ticket_id})]);
 assert.equal(claim.filter(x=>x.status===200).length,1);
 const winner=claim[0].status===200?sas:sbs,loser=claim[0].status===200?sbs:sas;
 assert.equal((await sr(loser.access_token,"read",{ticket_id:supportTicket.ticket_id})).status,403);
 const replyData={ticket_id:supportTicket.ticket_id,message_id:randomUUID(),body:"Synthetic answer"};
 await sk(winner.access_token,"reply",replyData);await sk(winner.access_token,"reply",replyData);
 assert.equal((await sk(hs.access_token,"read",{ticket_id:supportTicket.ticket_id})).messages.length,2);
 // B5: feedback and assignment lifecycle, same disposable real accounts.
 assert.equal((await sr(hs.access_token,"feedback",{ticket_id:supportTicket.ticket_id,rating:5})).status,403);
 assert.equal((await sr(loser.access_token,"release",{ticket_id:supportTicket.ticket_id})).status,403);
 assert.equal((await sr(hs.access_token,"release",{ticket_id:supportTicket.ticket_id})).status,403);
 const releasePayload={ticket_id:supportTicket.ticket_id,assignment_version:(await sk(winner.access_token,"read",{ticket_id:supportTicket.ticket_id})).assignment_version};
 await sk(winner.access_token,"release",releasePayload);
 await sk(winner.access_token,"release",releasePayload);
 assert.equal((await sr(winner.access_token,"read",{ticket_id:supportTicket.ticket_id})).status,403);
 await sk(winner.access_token,"claim",{ticket_id:supportTicket.ticket_id});
 assert.equal((await sr(winner.access_token,"release",releasePayload)).status,403);
 const nextRelease={...releasePayload,assignment_version:(await sk(winner.access_token,"read",{ticket_id:supportTicket.ticket_id})).assignment_version};
 await sk(winner.access_token,"release",nextRelease);
 await sk(loser.access_token,"claim",{ticket_id:supportTicket.ticket_id});
 assert.equal((await sr(winner.access_token,"release",releasePayload)).status,403);
 // B5 control plane: actual database actions, never a claim of media capture.
 const control={ticket_id:supportTicket.ticket_id,call_id:randomUUID()};
 const cp=(token,action,data={})=>sr(token,action,{...control,...data});
 const ck=(token,action,data={})=>sk(token,action,{...control,...data});
 assert.equal((await cp(loser.access_token,"call-request")).status,403);
 assert.equal((await ck(hs.access_token,"call-request")).state,"requested");
 assert.equal((await ck(hs.access_token,"call-request")).transport_ready,false);
 assert.equal((await cp(hs.access_token,"call-accept")).status,403);
 assert.equal((await cp(winner.access_token,"call-read")).status,403);
 assert.equal((await ck(loser.access_token,"call-accept")).state,"active");
 assert.equal((await cp(hs.access_token,"screen-start",{share_id:randomUUID()})).status,403);
 const share_id=randomUUID();
 assert.equal((await cp(loser.access_token,"screen-consent",{share_id})).status,403);
 assert.equal((await ck(hs.access_token,"screen-consent",{share_id})).screen_state,"consented");
 assert.equal((await ck(hs.access_token,"screen-start",{share_id})).screen_state,"active");
 assert.equal((await ck(loser.access_token,"screen-stop",{share_id})).screen_state,null);
 assert.equal((await cp(hs.access_token,"screen-consent",{share_id})).status,403);
 await ck(hs.access_token,"call-heartbeat");await ck(loser.access_token,"call-heartbeat");
 assert.equal((await ck(hs.access_token,"call-end")).state,"ended");
 assert.equal((await ck(loser.access_token,"call-read")).state,"idle");
 const control2={...control,call_id:randomUUID()};
 await sk(hs.access_token,"call-request",control2);await sk(loser.access_token,"call-accept",control2);
 await sk(hs.access_token,"close",{ticket_id:supportTicket.ticket_id});
 assert.equal((await sk(loser.access_token,"call-read",control2)).state,"idle");
 pass("B5 persisted assistance call and screen consent lifecycle, access denial, replay, bilateral lease and ticket closure (no transport)");
 assert.equal((await sr(loser.access_token,"feedback",{ticket_id:supportTicket.ticket_id,rating:5})).status,403);
 assert.equal((await sr(hs.access_token,"feedback",{ticket_id:supportTicket.ticket_id,rating:6})).status,403);
 assert.equal((await sr(hs.access_token,"feedback",{ticket_id:supportTicket.ticket_id,rating:"5"})).status,403);
 assert.equal((await sk(hs.access_token,"feedback",{ticket_id:supportTicket.ticket_id,rating:4})).saved,true);
 assert.equal((await sk(hs.access_token,"feedback",{ticket_id:supportTicket.ticket_id,rating:4})).saved,true);
 assert.equal((await sr(hs.access_token,"feedback",{ticket_id:supportTicket.ticket_id,rating:5})).status,403);
 assert.equal((await sk(hs.access_token,"read",{ticket_id:supportTicket.ticket_id})).feedback,4);
 assert.equal((await sk(loser.access_token,"read",{ticket_id:supportTicket.ticket_id})).feedback,null);
 pass("B5 real requester feedback, exact replay, reassignment, old agent revocation and private rating");
 assert.equal((await sr(winner.access_token,"reply",{...replyData,message_id:randomUUID()})).status,403);
 pass("private support ticket: exact retry, cross-account denial, atomic agent claim, isolated reply and closure");

 const denied=await request(auth+"/login",{identifier:h.login,password:"wrong",installation_id:randomUUID(),platform:"web"});assert.equal(denied.status,401);
 const rec=await ok(auth+"/request-recovery",{identifier:h.login,installation_id:randomUUID(),platform:"web"});const unknown=await ok(auth+"/request-recovery",{identifier:"WM-UNKNOWN123",installation_id:randomUUID(),platform:"web"});assert.deepEqual(rec,unknown);assert.equal(rec.accepted,true);
 pass("actual GoTrue login and neutral recovery intake");
 // Review is intentionally not a password reset. Two separately provisioned staff record distinct references.
 assert.equal((await sr(sas.access_token,"recovery-queue")).status,403);
 await rest("wm_support_recovery_reviewers",{account_id:sa.id,enabled:true});
 await rest("wm_support_recovery_reviewers",{account_id:sb.id,enabled:true});
 const cases=await sk(sas.access_token,"recovery-queue");assert.ok(cases.items.length>0);
 const target=cases.items[0].id,evidence_ref=randomUUID(),reviewData={request_id:target,evidence_ref,decision:"escalate"};
 assert.equal((await sk(sas.access_token,"recovery-review",reviewData)).recorded,true);
 assert.equal((await sk(sas.access_token,"recovery-review",reviewData)).recorded,true);
 assert.equal((await sr(sas.access_token,"recovery-review",{...reviewData,decision:"reject"})).status,403);
 assert.equal((await sr(sbs.access_token,"recovery-review",reviewData)).status,403);
 assert.equal((await sk(sbs.access_token,"recovery-review",{...reviewData,evidence_ref:randomUUID()})).recorded,true);
 assert.equal((await sk(sbs.access_token,"recovery-queue")).items.find(x=>x.id===target).escalations,2);
 const independentHost=await login(h);assert.equal(independentHost.member_id,h.id);
 pass("B5 independent supervised recovery triage, separate role, immutable review, distinct references, no credential reset");
 const identity=(token,action,data={})=>ok(auth+"/identity",{action,data},token);
 const identityRequest=(token,action,data={})=>request(auth+"/identity",{action,data},token);
  const v2Title={member_id:g.id,job_title:"Comptable"};
  assert.equal((await identityRequest(gs.access_token,"professional-title-update",v2Title)).status,403);
  assert.equal((await identityRequest(hs.access_token,"professional-title-update",{member_id:o.id,job_title:"Other"})).status,403);
  assert.equal((await identity(hs.access_token,"professional-title-update",v2Title)).updated,true);
  assert.equal((await identity(gs.access_token,"profile")).job_title,"Comptable");
  assert.equal((await identity(hs.access_token,"contacts")).contacts.find(x=>x.member_id===g.id).job_title,"Comptable");
  assert.ok(!(await identity(hs.access_token,"contacts")).contacts.some(x=>x.member_id===o.id));
  console.log("PASS V2 professional position: persisted, scoped, staff and foreign writes denied");
  const chatProfessional=(await centerOk(hs.access_token,"contacts",{query:"Comptable"})).items;
  assert.ok(chatProfessional.some(x=>x.member_id===g.id&&x.job_title==="Comptable"));
  assert.equal((await centerOk(hs.access_token,"contact-profile",{member_id:g.id})).job_title,"Comptable");
  assert.equal((await centerReq(os.access_token,"contact-profile",{member_id:g.id})).status,403);
  assert.equal((await centerReq(hs.access_token,"contact-profile",{member_id:o.id})).status,403);
  pass("PASS V2 chat professional identity scoped title search and profile");
 const newsId=randomUUID(),announcementId=randomUUID();
 const companyMediaPost=randomUUID(),companyMediaId=randomUUID(),companyMediaBytes=Buffer.from("%PDF-1.4\nActualités fixture\n%%EOF");
 assert.equal((await identity(hs.access_token,"center-company-publish",{id:companyMediaPost,kind:"news",body:"Pièce jointe synthétique"})).published,true);
 const companyAttachment={post_id:companyMediaPost,id:companyMediaId,kind:"file",mime:"application/pdf",name:"actualites.pdf",content:companyMediaBytes.toString("base64")};
 const cmReq=(token,action,data)=>request(auth+"/chat-media",{action,data},token),cmOk=(token,action,data)=>ok(auth+"/chat-media",{action,data},token);
 assert.equal((await cmReq(gs.access_token,"upload",companyAttachment)).status,403);
 assert.equal((await cmReq(os.access_token,"upload",companyAttachment)).status,403);
 assert.equal((await cmOk(hs.access_token,"upload",companyAttachment)).state,"ready");
 assert.equal((await cmOk(hs.access_token,"upload",companyAttachment)).state,"ready");
 assert.deepEqual(Buffer.from((await cmOk(gs.access_token,"download",{post_id:companyMediaPost,id:companyMediaId})).content,"base64"),companyMediaBytes);
 assert.equal((await cmOk(gs.access_token,"list",{post_id:companyMediaPost})).items.length,1);
 assert.equal((await cmReq(os.access_token,"download",{post_id:companyMediaPost,id:companyMediaId})).status,403);
 assert.equal((await cmReq(gs.access_token,"revoke",{post_id:companyMediaPost,id:companyMediaId})).status,403);
 assert.equal((await cmReq(gs.access_token,"download",{peer_id:h.id,id:companyMediaId})).status,403);
 assert.equal((await identity(hs.access_token,"center-company-remove",{id:companyMediaPost})).removed,true);
 assert.equal((await cmReq(gs.access_token,"download",{post_id:companyMediaPost,id:companyMediaId})).status,403);
 console.log("PASS V2 private company post attachment: actual Storage bytes, author only, foreign denial and withdrawal");

 const companyNews={id:newsId,kind:"news",body:"Actualité staff synthétique"};
 const companyAnnouncement={id:announcementId,kind:"announcement",body:"Annonce officielle synthétique"};
 assert.equal((await identity(gs.access_token,"center-company-publish",companyNews)).published,true);
 assert.equal((await identity(gs.access_token,"center-company-publish",companyNews)).published,true);
 assert.equal((await identityRequest(gs.access_token,"center-company-publish",{...companyNews,body:"changed"})).status,403);
 assert.equal((await identityRequest(gs.access_token,"center-company-publish",companyAnnouncement)).status,403);
 assert.equal((await identity(hs.access_token,"center-company-publish",companyAnnouncement)).published,true);
 const newsFeed=await identity(hs.access_token,"center-company-list",{kind:"news"});
 assert.equal(newsFeed.items.filter(p=>p.id===newsId).length,1);
 assert.equal(newsFeed.items.find(p=>p.id===newsId).job_title,"Comptable");
 assert.ok(!newsFeed.items.some(p=>p.id===announcementId));
 const announcements=await identity(gs.access_token,"center-company-list",{kind:"announcement"});
 assert.equal(announcements.can_publish,false);assert.equal(announcements.items.find(p=>p.id===announcementId).confirmed,false);
 assert.ok(!announcements.items.some(p=>p.id===newsId));
 assert.ok(!(await identity(os.access_token,"center-company-list",{kind:"news"})).items.some(p=>p.id===newsId));
 assert.equal((await identityRequest(os.access_token,"center-company-confirm",{id:announcementId})).status,403);
 assert.equal((await identityRequest(gs.access_token,"center-company-confirm",{id:newsId})).status,403);
 assert.equal((await identityRequest(gs.access_token,"center-company-remove",{id:announcementId})).status,403);
 assert.equal((await identity(gs.access_token,"center-company-confirm",{id:announcementId})).confirmed,true);
 assert.equal((await identity(gs.access_token,"center-company-confirm",{id:announcementId})).confirmed,true);
 assert.equal((await identity(hs.access_token,"center-company-list",{kind:"announcement"})).items.find(p=>p.id===announcementId).confirmation_count,1);
 console.log("PASS V2 enterprise feed and official announcement: exact replay, role/tenant denial and explicit read");
 const pollId=randomUUID(),pollData={id:pollId,kind:"news",body:"Sondage synthétique",poll_options:["Matin","Après-midi","Soir"]};
 assert.equal((await identity(hs.access_token,"center-company-publish",pollData)).published,true);
 assert.equal((await identity(hs.access_token,"center-company-publish",pollData)).published,true);
 assert.equal((await identityRequest(hs.access_token,"center-company-publish",{...pollData,poll_options:["A","B"]})).status,403);
 assert.equal((await identityRequest(hs.access_token,"center-company-publish",{...pollData,id:randomUUID(),poll_options:["A","a"]})).status,403);
 const findPoll=async(token)=>(await identity(token,"center-company-list",{kind:"news"})).items.find(p=>p.id===pollId).poll;
 assert.equal((await findPoll(gs.access_token)).counts,null);
 assert.equal((await identityRequest(os.access_token,"center-company-vote",{id:pollId,choice:0})).status,403);
 assert.equal((await identityRequest(gs.access_token,"center-company-poll-close",{id:pollId})).status,403);
 assert.equal((await identityRequest(gs.access_token,"center-company-vote",{id:pollId,choice:5})).status,403);
 assert.equal((await identity(gs.access_token,"center-company-vote",{id:pollId,choice:1})).voted,true);
 assert.equal((await identity(gs.access_token,"center-company-vote",{id:pollId,choice:1})).voted,true);
 assert.equal((await identityRequest(gs.access_token,"center-company-vote",{id:pollId,choice:0})).status,403);
 assert.deepEqual((await findPoll(gs.access_token)).counts,[0,1,0]);
 assert.equal((await findPoll(hs.access_token)).counts,null);
 assert.equal((await identity(hs.access_token,"center-company-poll-close",{id:pollId})).closed,true);
 assert.deepEqual((await findPoll(hs.access_token)).counts,[0,1,0]);
 assert.equal((await identityRequest(hs.access_token,"center-company-vote",{id:pollId,choice:2})).status,403);
 assert.equal((await identity(hs.access_token,"center-company-remove",{id:pollId})).removed,true);
 console.log("PASS V2 company poll: idempotent creation/vote, aggregate privacy, close and tenant denial");
 const commentId=randomUUID(),commentPayload={id:newsId,comment_id:commentId,body:"Commentaire synthétique"};
 assert.equal((await identity(hs.access_token,"center-company-reaction",{id:newsId,reaction:"like"})).saved,true);
 assert.equal((await identity(hs.access_token,"center-company-reaction",{id:newsId,reaction:"like"})).saved,true);
 for(const reaction of ["like","love","insightful","support","funny","celebrate"]){
  assert.equal((await identity(hs.access_token,"center-company-reaction",{id:newsId,reaction})).saved,true);
  const current=(await identity(hs.access_token,"center-company-list",{kind:"news"})).items.find(p=>p.id===newsId);
  assert.equal(current.my_reaction,reaction);assert.equal(current.reaction_count,1);
 }
 assert.equal((await identityRequest(hs.access_token,"center-company-reaction",{id:newsId,reaction:"invalid"})).status,403);
 console.log("PASS V2 six professional reactions and strict single-reaction constraint");
 assert.equal((await identity(hs.access_token,"center-company-favorite",{id:newsId,enabled:true})).saved,true);
 assert.equal((await identity(hs.access_token,"center-company-comment",commentPayload)).created,true);
 assert.equal((await identity(hs.access_token,"center-company-comment",commentPayload)).created,true);
 assert.equal((await identityRequest(hs.access_token,"center-company-comment",{...commentPayload,body:"changed"})).status,403);
 for(const [action,payload] of [["reaction",{id:newsId,reaction:"love"}],["favorite",{id:newsId,enabled:true}],["comments",{id:newsId}],["comment",commentPayload],["comment-remove",{id:newsId,comment_id:commentId}]]){
  assert.equal((await identityRequest(os.access_token,"center-company-"+action,payload)).status,403);
 }
 const hFavorite=(await identity(hs.access_token,"center-company-list",{kind:"news",favorites:true})).items.find(p=>p.id===newsId);
 assert.equal(hFavorite.favorite,true);assert.equal(hFavorite.reaction_count,1);assert.equal(hFavorite.my_reaction,"celebrate");assert.equal(hFavorite.comment_count,1);
 assert.ok(!(await identity(gs.access_token,"center-company-list",{kind:"news",favorites:true})).items.some(p=>p.id===newsId));
 const gPost=(await identity(gs.access_token,"center-company-list",{kind:"news"})).items.find(p=>p.id===newsId);
 assert.equal(gPost.my_reaction,null);assert.equal(gPost.favorite,false);assert.equal(gPost.reaction_count,1);
 const gComments=await identity(gs.access_token,"center-company-comments",{id:newsId});assert.equal(gComments.items.length,1);assert.equal(gComments.items[0].body,commentPayload.body);assert.equal(gComments.items[0].can_remove,false);
 assert.equal((await identityRequest(gs.access_token,"center-company-comment-remove",{id:newsId,comment_id:commentId})).status,403);
 assert.equal((await identity(hs.access_token,"center-company-comment-remove",{id:newsId,comment_id:commentId})).removed,true);
 assert.equal((await identity(gs.access_token,"center-company-comments",{id:newsId})).items.length,0);
 assert.equal((await identity(hs.access_token,"center-company-reaction",{id:newsId,reaction:null})).saved,true);
 assert.equal((await identity(hs.access_token,"center-company-favorite",{id:newsId,enabled:false})).saved,true);
 assert.equal((await identity(hs.access_token,"center-company-list",{kind:"news"})).items.find(p=>p.id===newsId).reaction_count,0);
 assert.equal((await identityRequest(hs.access_token,"center-company-comment",{...commentPayload,id:announcementId})).status,403);
 console.log("PASS V2 company interactions: private favorites, reaction replacement, idempotent comments, moderation and tenant denial");
 assert.equal((await identity(hs.access_token,"center-company-remove",{id:announcementId})).removed,true);
 assert.equal((await identity(gs.access_token,"center-company-remove",{id:newsId})).removed,true);
 assert.ok(!(await identity(hs.access_token,"center-company-list",{kind:"news"})).items.some(p=>p.id===newsId));
 assert.equal((await identityRequest(gs.access_token,"center-company-confirm",{id:announcementId})).status,403);
 assert.equal((await identityRequest(hs.access_token,"center-company-comments",{id:newsId})).status,403);

 const original=await identity(hs.access_token,"profile");
 const languagePref={interface:"fr",spoken:"ff",listening:"en",subtitles:"original",pdf:"en",rate:"1.25"};
 assert.deepEqual(await identity(hs.access_token,"language-save",languagePref),languagePref);
 assert.deepEqual(await identity(hs.access_token,"language-preferences"),languagePref);
 assert.equal((await identity(gs.access_token,"language-preferences")).spoken,"auto");
 assert.equal((await identityRequest(gs.access_token,"language-preferences",{account_id:h.id})).status,403);
 assert.equal((await identityRequest(hs.access_token,"language-save",{...languagePref,interface:"ff"})).status,403);
 assert.equal((await identityRequest(hs.access_token,"language-save",{...languagePref,rate:1.25})).status,403);
 assert.equal((await identityRequest(hs.access_token,"language-save",{...languagePref,account_id:g.id})).status,403);
 assert.equal((await identity(hs.access_token,"language-reset")).listening,"original");
 pass("actual individual language preferences persisted, strict validation, reset and account isolation");
 // Synthetic 8x8 JPEG; no real personal data. Private self-profile only.
 const photo="/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAAIAAgBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAAP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AP//Z";
 assert.equal((await identity(hs.access_token,"photo-read")).jpeg,null);
 assert.equal((await identityRequest(hs.access_token,"photo-save",{jpeg:"bm90IGFuIGltYWdl"})).status,400);
 assert.equal((await identity(hs.access_token,"photo-save",{jpeg:photo})).updated,true);
 assert.equal((await identity(hs.access_token,"photo-read")).jpeg,photo);
 assert.equal((await identity(gs.access_token,"photo-read")).jpeg,null);
 assert.equal((await identityRequest(gs.access_token,"photo-read",{account_id:h.id})).status,403);
 assert.equal((await identityRequest(gs.access_token,"photo-delete",{account_id:h.id})).status,403);
 assert.equal((await identity(hs.access_token,"photo-delete")).updated,true);
 assert.equal((await identity(hs.access_token,"photo-read")).jpeg,null);
 pass("actual N1 private profile JPEG save/read/delete, validation and account isolation");

 assert.equal(original.role,"promoteur");
 await identity(hs.access_token,"profile-update",{display_name:"Replay promoteur",locale:"fr"});
 for(let step=1;step<=5;step++)assert.equal((await identity(hs.access_token,"onboarding-step",{step})).step,step);
 assert.equal((await identity(hs.access_token,"profile")).onboarding_step,5);
 await identity(hs.access_token,"favorite",{member_id:g.id,enabled:true});
 assert.equal((await identity(hs.access_token,"contacts")).contacts.find(x=>x.member_id===g.id).favorite,true);
 assert.equal((await identityRequest(hs.access_token,"favorite",{member_id:o.id,enabled:true})).status,403);
 const groupId=randomUUID();
 const groupData={id:groupId,name:"Replay group",member_ids:[g.id]};
 assert.equal((await identityRequest(hs.access_token,"group-save",{...groupData,member_ids:[o.id]})).status,403);
 await identity(hs.access_token,"group-save",groupData);
 await identity(hs.access_token,"group-save",{...groupData,name:"Edited replay group"});
 assert.deepEqual((await identity(hs.access_token,"groups")).groups,[{id:groupId,name:"Edited replay group",member_ids:[g.id]}]);
 assert.deepEqual((await identity(gs.access_token,"groups")).groups,[]);
 assert.equal((await identityRequest(gs.access_token,"group-delete",{id:groupId})).status,403);
 assert.equal((await identityRequest(os.access_token,"group-save",{...groupData,member_ids:[]})).status,403);
 await identity(hs.access_token,"group-delete",{id:groupId});
 assert.deepEqual((await identity(hs.access_token,"groups")).groups,[]);
 pass("actual N1 contact group CRUD and account/workspace isolation");
 // Separate enterprise: direct manager assignment does not leak rights to unassigned staff.
 const scopeW=await createWorkspace("Manager scope replay");
 const scopeOwner=await fixture(scopeW,"promoteur"),scopeManager=await fixture(scopeW,"manager"),scopeStaff=await fixture(scopeW,"staff"),scopeOther=await fixture(scopeW,"staff");
 const so=await login(scopeOwner),sm=await login(scopeManager),ss=await login(scopeStaff),su=await login(scopeOther);
 assert.equal((await identityRequest(sm.access_token,"revoke-member",{member_id:scopeStaff.id})).status,403);
 assert.equal((await identityRequest(sm.access_token,"manager-assign",{member_id:scopeStaff.id,manager_id:scopeManager.id})).status,403);
 assert.equal((await identityRequest(so.access_token,"manager-assign",{member_id:scopeStaff.id,manager_id:o.id})).status,403);
 await identity(so.access_token,"manager-assign",{member_id:scopeStaff.id,manager_id:scopeManager.id});
 const companyTeamPostId=randomUUID(),targetPayload={id:companyTeamPostId,kind:"announcement",body:"Annonce équipe synthétique",team_id:scopeManager.id};
 assert.ok((await identity(sm.access_token,"center-company-list",{kind:"announcement"})).teams.some(t=>t.id===scopeManager.id));
 assert.ok((await identity(ss.access_token,"center-company-list",{kind:"news"})).teams.some(t=>t.id===scopeManager.id));
 assert.equal((await identity(su.access_token,"center-company-list",{kind:"news"})).teams.length,0);
 assert.equal((await identityRequest(su.access_token,"center-company-publish",{...targetPayload,id:randomUUID(),kind:"news"})).status,403);
 assert.equal((await identityRequest(sm.access_token,"center-company-publish",{...targetPayload,id:randomUUID(),team_id:o.id})).status,403);
 assert.equal((await identity(sm.access_token,"center-company-publish",targetPayload)).published,true);
 assert.equal((await identity(sm.access_token,"center-company-publish",targetPayload)).published,true);
 assert.equal((await identityRequest(sm.access_token,"center-company-publish",{id:companyTeamPostId,kind:"announcement",body:targetPayload.body})).status,403);
 assert.ok((await identity(ss.access_token,"center-company-list",{kind:"announcement"})).items.some(p=>p.id===companyTeamPostId));
 assert.ok(!(await identity(su.access_token,"center-company-list",{kind:"announcement"})).items.some(p=>p.id===companyTeamPostId));
 assert.equal((await identityRequest(su.access_token,"center-company-confirm",{id:companyTeamPostId})).status,403);
 const teamNoticeKey="company:"+companyTeamPostId;
 const teamNotice=(await ok(room+"/notices",{},ss.access_token)).items.find(n=>n.k===teamNoticeKey);
 assert.ok(teamNotice);assert.equal(teamNotice.kind,"company_announcement");assert.equal(teamNotice.title,null);
 assert.ok(!(await ok(room+"/notices",{},su.access_token)).items.some(n=>n.k===teamNoticeKey));
 assert.ok(!(await ok(room+"/notices",{},sm.access_token)).items.some(n=>n.k===teamNoticeKey));
 assert.equal((await request(room+"/notices",{read:teamNoticeKey},su.access_token)).status,403);
 assert.equal((await ok(room+"/notices",{read:teamNoticeKey},ss.access_token)).read,true);
 assert.ok((await ok(room+"/notices",{},ss.access_token)).items.find(n=>n.k===teamNoticeKey).read_at);
 assert.equal((await identity(ss.access_token,"center-company-list",{kind:"announcement"})).items.find(p=>p.id===companyTeamPostId).confirmed,false);
 assert.equal((await identity(ss.access_token,"center-company-confirm",{id:companyTeamPostId})).confirmed,true);
 const teamMedia={post_id:companyTeamPostId,id:randomUUID(),kind:"file",mime:"application/pdf",name:"team.pdf",content:Buffer.from("%PDF-1.4\nteam\n%%EOF").toString("base64")};
 assert.equal((await cmOk(sm.access_token,"upload",teamMedia)).state,"ready");
 assert.equal((await cmReq(su.access_token,"download",{post_id:companyTeamPostId,id:teamMedia.id})).status,403);
 assert.equal((await cmOk(ss.access_token,"list",{post_id:companyTeamPostId})).items.length,1);
 const companyAgencyId=randomUUID(),agencyPayload={id:companyAgencyId,kind:"news",body:"Actualité agence synthétique",agency_key:"douala"};
 assert.equal((await identityRequest(sm.access_token,"professional-agency-update",{member_id:scopeStaff.id,agency_name:"Douala"})).status,403);
 assert.equal((await identityRequest(so.access_token,"professional-agency-update",{member_id:o.id,agency_name:"Douala"})).status,403);
 for(const member of [scopeManager,scopeStaff])assert.equal((await identity(so.access_token,"professional-agency-update",{member_id:member.id,agency_name:"Douala"})).updated,true);
 assert.equal((await identity(so.access_token,"professional-agency-update",{member_id:scopeOther.id,agency_name:"Yaoundé"})).updated,true);
 assert.equal((await identityRequest(su.access_token,"center-company-publish",agencyPayload)).status,403);
 assert.equal((await identity(sm.access_token,"center-company-publish",agencyPayload)).published,true);
 assert.ok((await identity(ss.access_token,"center-company-list",{kind:"news"})).items.some(p=>p.id===companyAgencyId));
 assert.ok(!(await identity(su.access_token,"center-company-list",{kind:"news"})).items.some(p=>p.id===companyAgencyId));
 assert.equal((await identity(ss.access_token,"center-company-profile",{id:companyAgencyId,member_id:scopeManager.id})).agency_name,"Douala");
 assert.equal((await identityRequest(su.access_token,"center-company-profile",{id:companyAgencyId,member_id:scopeManager.id})).status,403);
 assert.equal((await identityRequest(ss.access_token,"center-company-profile",{id:companyAgencyId,member_id:scopeOther.id})).status,403);
 assert.equal((await identity(so.access_token,"professional-agency-update",{member_id:scopeStaff.id,agency_name:"Yaoundé"})).updated,true);
 assert.ok(!(await identity(ss.access_token,"center-company-list",{kind:"news"})).items.some(p=>p.id===companyAgencyId));
 assert.equal((await identityRequest(ss.access_token,"center-company-profile",{id:companyAgencyId,member_id:scopeManager.id})).status,403);
 console.log("PASS V2 company agency targeting and scoped professional profile");
 const scopedContacts=(await identity(sm.access_token,"contacts")).contacts;
 assert.equal((await identity(so.access_token,"dashboard")).team_count,3);
 assert.equal((await identity(sm.access_token,"dashboard")).team_count,1);
 assert.equal((await identity(ss.access_token,"dashboard")).team_count,null);

 assert.deepEqual(scopedContacts.filter(c=>c.can_revoke).map(c=>c.member_id),[scopeStaff.id]);
 assert.equal((await identityRequest(sm.access_token,"revoke-member",{member_id:scopeOther.id})).status,403);
 assert.equal((await identityRequest(sm.access_token,"revoke-member",{member_id:scopeOwner.id})).status,403);
 await identity(so.access_token,"manager-assign",{member_id:scopeStaff.id,manager_id:null});
 assert.ok(!(await identity(ss.access_token,"center-company-list",{kind:"announcement"})).items.some(p=>p.id===companyTeamPostId));
 assert.equal((await cmReq(ss.access_token,"download",{post_id:companyTeamPostId,id:teamMedia.id})).status,403);
 assert.equal((await identityRequest(ss.access_token,"center-company-confirm",{id:companyTeamPostId})).status,403);
 assert.equal((await identity(sm.access_token,"center-company-list",{kind:"announcement"})).items.find(p=>p.id===companyTeamPostId).confirmation_count,0);
 assert.ok(!(await ok(room+"/notices",{},ss.access_token)).items.some(n=>n.k===teamNoticeKey));
 assert.equal((await request(room+"/notices",{read:teamNoticeKey},ss.access_token)).status,403);
 console.log("PASS V2 company team targeting and attachment revocation on reassignment");
 console.log("PASS V2 company notices audience isolation and independent explicit announcement confirmation");
 assert.equal((await identityRequest(sm.access_token,"revoke-member",{member_id:scopeStaff.id})).status,403);
 await identity(so.access_token,"manager-assign",{member_id:scopeStaff.id,manager_id:scopeManager.id});
 const revokedChat={peer_id:scopeStaff.id,message_id:randomUUID(),body:"Revocation fixture"};
 await centerOk(sm.access_token,"send",revokedChat);
 assert.equal((await centerOk(sm.access_token,"statistics",{days:30})).scope,"organizer");
 await identity(sm.access_token,"revoke-member",{member_id:scopeStaff.id});
 assert.equal((await centerReq(sm.access_token,"thread",{peer_id:scopeStaff.id})).status,403);
 assert.equal((await centerReq(ss.access_token,"thread",{peer_id:scopeManager.id})).status,403);
 assert.equal((await identityRequest(ss.access_token,"profile")).status,403);
 assert.equal((await identity(su.access_token,"profile")).role,"staff");
 assert.equal((await identity(sm.access_token,"dashboard")).team_count,0);
 assert.equal((await identity(so.access_token,"dashboard")).team_count,2);
 pass("actual N1 role-scoped dashboard counters after assignment and revocation");
 assert.ok(!(await identity(so.access_token,"contacts")).contacts.some(c=>c.member_id===scopeStaff.id));
 pass("actual N1 manager scope, promoter-only assignment, foreign and unassigned denials, scoped revocation");

 assert.equal((await identityRequest(gs.access_token,"billing")).status,403);
 assert.equal((await identity(hs.access_token,"billing")).plan,"premium");
 const billingRequest={request_id:randomUUID(),offer:"premium",period:"month",capacity:50,channel:"OM"};
 assert.equal((await identityRequest(gs.access_token,"billing-create",billingRequest)).status,403);
 const intent=await identity(hs.access_token,"billing-create",billingRequest);
 assert.equal(intent.amount,10000);assert.equal(intent.currency,"XAF");assert.equal(intent.status,"pending");
 assert.deepEqual(await identity(hs.access_token,"billing-create",billingRequest),intent);
 assert.equal((await identityRequest(hs.access_token,"billing-create",{...billingRequest,channel:"MOMO"})).status,403);
 const listed=(await identity(hs.access_token,"billing-list")).intents;assert.ok(listed.some(x=>x.id===intent.id&&x.status==="pending"));
 assert.equal((await identityRequest(os.access_token,"billing-cancel",{id:intent.id})).status,403);
 assert.equal((await identity(hs.access_token,"billing-cancel",{id:intent.id})).status,"cancelled");
 assert.equal((await identity(hs.access_token,"billing")).plan,"premium");
 pass("actual N1 isolated payment intent creation, exact quote, replay, payer and tenant isolation, cancellation; no transfer");

 assert.equal((await identity(hs.access_token,"dashboard")).role,"promoteur");
 await identity(hs.access_token,"invite",{login_id:o.login,role:"staff"});
 const incoming=(await identity(os.access_token,"invitations")).invitations;
 assert.equal(incoming.length,1);
 assert.equal((await identityRequest(gs.access_token,"respond-invite",{id:incoming[0].id,accept:true})).status,403);
 await identity(os.access_token,"respond-invite",{id:incoming[0].id,accept:true});
 const fresh=await login(o);assert.equal(fresh.workspaces.length,2);
 const switched=await ok(auth+"/switch-workspace",{workspace_id:w},fresh.access_token);
 assert.equal(switched.active_workspace_id,w);
 assert.equal((await identity(switched.access_token,"profile")).role,"staff");
 await identity(hs.access_token,"revoke-member",{member_id:o.id});
 assert.equal((await identityRequest(switched.access_token,"profile")).status,403);
 // Original foreign session remains confined to its own company.
 assert.equal((await identity(os.access_token,"profile")).workspace_name,"Replay B");
 pass("actual N1 profile and onboarding persistence, scoped favorites, payer-only billing, invitation and membership revocation");
 const renewable=await fixture(other,"manager"),installation=randomUUID();
 const first=await ok(auth+"/login",{identifier:renewable.login,password:renewable.password,installation_id:installation,platform:"android",remember_me:true});
 assert.match(first.refresh_token,/^[a-f0-9]{64}$/);
 const renewed=await ok(auth+"/refresh",{refresh_token:first.refresh_token,installation_id:installation,platform:"android"});
 assert.notEqual(renewed.refresh_token,first.refresh_token);
 assert.notEqual(renewed.access_token,first.access_token);
 assert.equal(renewed.member_id,renewable.id);
 assert.equal((await identityRequest(first.access_token,"profile")).status,403);
 assert.equal((await request(auth+"/refresh",{refresh_token:first.refresh_token,installation_id:installation,platform:"android"})).status,401);
 assert.equal((await request(auth+"/refresh",{refresh_token:renewed.refresh_token,installation_id:randomUUID(),platform:"android"})).status,401);
 const second=await ok(auth+"/login",{identifier:renewable.login,password:renewable.password,installation_id:randomUUID(),platform:"android",remember_me:true});
 const devices=(await identity(renewed.access_token,"devices")).devices;
 assert.ok(devices.some(d=>d.id===second.device_id&&!d.current));
 await identity(renewed.access_token,"revoke-device",{id:second.device_id});
 assert.equal((await identityRequest(second.access_token,"profile")).status,403);
 await ok(auth+"/logout",{},renewed.access_token);
 assert.equal((await request(auth+"/refresh",{refresh_token:renewed.refresh_token,installation_id:installation,platform:"android"})).status,401);
 pass("actual N1 native refresh rotation, old secret and wrong installation denial, device revocation and logout");


 const contacts=await ok(room+"/contacts",{},hs.access_token);assert.equal(contacts.length,1);assert.equal(contacts[0].member_id,g.id);
 const rid=randomUUID(),create={room_id:rid,title:"Replay real meeting",description:"Scoped control plane",scheduled_ms:Date.now(),duration_minutes:30,invitees:[g.id]};
 assert.equal((await request(room+"/create",create,gs.access_token)).status,409);
 assert.equal((await request(room+"/create",{...create,invitees:[o.id]},hs.access_token)).status,409);
 let state=await ok(room+"/create",create,hs.access_token);
 assert.equal(state.status,"scheduled");
 assert.equal((await request(room+"/read",{room_id:rid},os.access_token)).status,404);
 assert.equal((await ok(room+"/list",{},os.access_token)).length,0);
 async function cmd(token,action,value=null,target=null){state=await ok(room+"/command",{room_id:rid,request_id:randomUUID(),expected_revision:state.revision,action,value,target},token);return state;}
 await cmd(gs.access_token,"respond","accepted");
 await cmd(hs.access_token,"reschedule",{title:"Replay revised meeting",description:"Updated agenda",scheduledMs:Date.now()+60000,durationMinutes:30});
 assert.equal(state.participants.find(p=>p.memberId===g.id).response,"pending");
 await cmd(gs.access_token,"respond","accepted");await cmd(hs.access_token,"start");assert.equal(state.status,"open");
 await cmd(gs.access_token,"chat","Hello from real account");
 assert.equal(state.events[0].value,"Hello from real account");
 await cmd(gs.access_token,"private_chat","Private fixture message",h.id);
 assert.ok(state.events.some(e=>e.action==="private_chat"&&e.target===h.id));
 const receivedPrivate=await ok(room+"/read",{room_id:rid},hs.access_token);
 assert.ok(receivedPrivate.events.some(e=>e.action==="private_chat"&&e.value==="Private fixture message"));
 assert.equal((await request(room+"/read",{room_id:rid},os.access_token)).status,404);
 pass("actual rescheduling requires new RSVP, private message delivery and foreign tenant denial");
 await cmd(gs.access_token,"hand",true);
 await cmd(hs.access_token,"mute",null,g.id);
 assert.equal(state.participants.find(p=>p.memberId===g.id).mic,false);
 await cmd(hs.access_token,"consent",true);await cmd(gs.access_token,"consent",true);await cmd(hs.access_token,"record",true);
 assert.equal(state.recording,"requested");await cmd(gs.access_token,"consent",false);assert.equal(state.recording,"off");
 const pid=randomUUID();await cmd(hs.access_token,"poll",["Yes","No"],pid);await cmd(gs.access_token,"vote",0,pid);assert.equal(state.polls[0].counts[0],1);assert.equal(state.polls[0].votes,undefined);await cmd(hs.access_token,"close_poll",null,pid);
 const originalDeadline=state.endMs;
 await cmd(hs.access_token,"extend",15);assert.equal(state.endMs,originalDeadline+900000);
 const sid=randomUUID();await cmd(hs.access_token,"survey",{question:"Choose dates",kind:"multiple",options:["A","B","C"],anonymous:true,visibility:"closed",quorum:100,threshold:50},sid);
 await cmd(gs.access_token,"survey_vote",[0,2],sid);let survey=state.polls.find(p=>p.id===sid);
 assert.equal(survey.counts,null);assert.equal(survey.responses,null);assert.equal(survey.votes,undefined);
 await cmd(hs.access_token,"survey_vote",[0],sid);await cmd(hs.access_token,"close_poll",null,sid);survey=state.polls.find(p=>p.id===sid);
 assert.deepEqual(survey.counts,[2,0,1]);assert.equal(survey.quorumMet,true);assert.deepEqual(survey.accepted,[true,false,true]);
 pass("real duration extension and delayed anonymous multiple choice survey");
 const nid=randomUUID();
 await cmd(hs.access_token,"survey",{question:"Nominative test",kind:"single",options:["A","B"],anonymous:false,editable:true,visibility:"closed",quorum:0,threshold:50},nid);
 await cmd(gs.access_token,"survey_vote",[0],nid);assert.equal(state.polls.find(p=>p.id===nid).nominativeResponses,null);
 await cmd(gs.access_token,"survey_vote",[1],nid);await cmd(hs.access_token,"close_poll",null,nid);
 assert.deepEqual(state.polls.find(p=>p.id===nid).nominativeResponses,[{memberId:g.id,selection:[1]}]);
 pass("actual editable nominative survey preserves secrecy until closure");
 const targetId=randomUUID();await cmd(hs.access_token,"survey",{question:"B4 targeted rating",kind:"rating",options:Array.from({length:10},(_,i)=>String(i+1)),anonymous:true,visibility:"closed",quorum:100,threshold:50,eligibleIds:[g.id]},targetId);
 assert.equal(state.polls.find(p=>p.id===targetId).canVote,false);await cmd(gs.access_token,"survey_vote",[9],targetId);await cmd(hs.access_token,"close_poll",null,targetId);const targetResult=state.polls.find(p=>p.id===targetId);assert.equal(targetResult.eligible,1);assert.equal(targetResult.nonresponses,0);assert.equal(targetResult.optionShares[9],100);assert.equal(targetResult.nominativeResponses,null);pass("B4 targeted ten point survey and transparent denominator");
 for(const rule of ["simple_majority","absolute_majority"]){const mid=randomUUID();await cmd(hs.access_token,"survey",{question:"B4 decision rule",kind:"single",options:["Oui","Non","Abstention"],anonymous:true,visibility:"closed",quorum:100,threshold:50,decisionMode:rule,abstentionIndex:2,eligibleIds:[h.id,g.id]},mid);await cmd(hs.access_token,"survey_vote",[0],mid);await cmd(gs.access_token,"survey_vote",[2],mid);assert.equal(state.polls.find(p=>p.id===mid).abstentions,null);await cmd(hs.access_token,"close_poll",null,mid);const s=state.polls.find(p=>p.id===mid);assert.equal(s.abstentions,1);assert.equal(s.nonresponses,0);assert.equal(s.expressed,1);assert.equal(s.accepted[0],rule==="simple_majority");assert.equal(s.accepted[2],false);}pass("B4 actual Edge majority rules, abstention secrecy and denominator");
 await cmd(hs.access_token,"pause");await cmd(hs.access_token,"resume");await cmd(hs.access_token,"exclude",null,g.id);
 assert.equal((await request(room+"/read",{room_id:rid},gs.access_token)).status,404);
 await cmd(hs.access_token,"end");assert.equal(state.status,"ended");
 pass("actual Edge/PostgREST room create, RSVP, chat, moderation, consent, vote, exclusion, tenant isolation; no media capture");
 // Isolated N4 fixture: three admitted members, explicit selective publication.
 const minuteW=await createWorkspace("Minutes isolated replay"),mh=await fixture(minuteW,"promoteur"),mg=await fixture(minuteW,"staff"),mo=await fixture(minuteW,"staff");
 const mhs=await login(mh),mgs=await login(mg),mos=await login(mo),mid=randomUUID();
 let ms=await ok(room+"/create",{room_id:mid,title:"Minutes qualification",description:"Synthetic meeting",scheduled_ms:Date.now(),duration_minutes:10,invitees:[mg.id]},mhs.access_token);
 async function mcmd(token,action,value=null,target=null){ms=await ok(room+"/command",{room_id:mid,request_id:randomUUID(),expected_revision:ms.revision,action,value,target},token)}
 await mcmd(mhs.access_token,"lobby_config",true);
 const agendaId=randomUUID();await mcmd(mhs.access_token,"set_agenda",[{id:agendaId,title:"Synthetic agenda",minutes:5,owner:mg.id}]);await mcmd(mhs.access_token,"confidentiality","confidential");
 await mcmd(mgs.access_token,"respond","accepted");await mcmd(mhs.access_token,"start");
 const waiting=await ok(room+"/read",{room_id:mid},mgs.access_token);assert.equal(waiting.lobbyRequired,true);assert.equal(waiting.participants.length,0);assert.equal(waiting.events.length,0);
 assert.equal((await request(room+"/media-grant",{room_id:mid},mgs.access_token)).status,403);
 await mcmd(mgs.access_token,"lobby_request");await mcmd(mhs.access_token,"lobby_reject",null,mg.id);
 await mcmd(mgs.access_token,"lobby_request");await mcmd(mhs.access_token,"lobby_admit",null,mg.id);
 assert.equal((await ok(room+"/read",{room_id:mid},mgs.access_token)).lobbyStatus,"admitted");
 await mcmd(mhs.access_token,"agenda_status","active",agendaId);await mcmd(mhs.access_token,"agenda_status","done",agendaId);assert.equal((await ok(room+"/read",{room_id:mid},mgs.access_token)).agenda[0].status,"done");assert.equal(ms.confidentiality,"confidential");
 assert.equal((await request(room+"/command",{room_id:mid,request_id:randomUUID(),expected_revision:ms.revision,action:"screen",target:mg.id,value:true},mhs.access_token)).status,409);
 pass("actual structured agenda progression and confidential screen restriction");
 pass("actual N2 internal waiting room rejects live state until explicit admission and permits controlled retry");
 await mcmd(mhs.access_token,"invite_member",null,mo.id);
 await mcmd(mhs.access_token,"lock_admission",true);
 const lateAccept={room_id:mid,request_id:randomUUID(),expected_revision:ms.revision,action:"respond",value:"accepted"};
 assert.equal((await request(room+"/command",lateAccept,mos.access_token)).status,409);
 await mcmd(mhs.access_token,"lock_admission",false);await mcmd(mos.access_token,"respond","accepted");await mcmd(mos.access_token,"lobby_request");await mcmd(mhs.access_token,"lobby_admit",null,mo.id);
 await mcmd(mgs.access_token,"private_chat","Private among two of three",mh.id);
 assert.ok((await ok(room+"/read",{room_id:mid},mhs.access_token)).events.some(e=>e.value==="Private among two of three"));
 assert.ok(!(await ok(room+"/read",{room_id:mid},mos.access_token)).events.some(e=>e.value==="Private among two of three"));
 pass("actual N2 late invitation, admission lock/unlock and private chat denied to admitted third member");
 await mcmd(mhs.access_token,"set_moderator",["microphone"],mg.id);await mcmd(mgs.access_token,"mute",null,mo.id);
 assert.equal((await ok(room+"/read",{room_id:mid},mos.access_token)).participants.find(p=>p.memberId===mo.id).mic,false);
 const forbiddenMod={room_id:mid,request_id:randomUUID(),expected_revision:ms.revision,action:"exclude",target:mo.id};assert.equal((await request(room+"/command",forbiddenMod,mgs.access_token)).status,409);
 await mcmd(mhs.access_token,"set_moderator",[],mg.id);assert.equal((await request(room+"/command",{...forbiddenMod,request_id:randomUUID(),expected_revision:ms.revision,action:"allow_mic"},mgs.access_token)).status,409);
 pass("actual N2 temporary moderator permission, denied escalation and immediate revocation");
 await mcmd(mhs.access_token,"end");
 await success(base+"/rest/v1/wm_room_entitlements?workspace_id=eq."+minuteW,{valid_until:new Date(Date.now()+60*86400000).toISOString()},service,service,"PATCH");
 const series={series_id:randomUUID(),room_ids:[randomUUID(),randomUUID(),randomUUID()],title:"Series fixture",description:"UTC recurring",scheduled_ms:Date.now()+60000,duration_minutes:10,invitees:[mg.id],recurrence:"weekly",interval:1};
 assert.equal((await request(room+"/series-create",series,mgs.access_token)).status,403);
 const badSeries={...series,series_id:randomUUID(),room_ids:[randomUUID(),mid,randomUUID()]};
 assert.equal((await request(room+"/series-create",badSeries,mhs.access_token)).status,409);
 assert.ok(!(await ok(room+"/list",{},mhs.access_token)).some(x=>x.id===badSeries.room_ids[0]));
 assert.equal((await ok(room+"/series-create",series,mhs.access_token)).count,3);
 assert.equal((await ok(room+"/series-create",series,mhs.access_token)).count,3);
 const dates=(await ok(room+"/list",{},mhs.access_token)).filter(x=>series.room_ids.includes(x.id)).map(x=>x.scheduled_ms).sort((a,b)=>a-b);
 assert.equal(dates.length,3);assert.equal(dates[1]-dates[0],604800000);
 assert.equal((await request(room+"/series-cancel",{series_id:series.series_id},mgs.access_token)).status,403);
 assert.equal((await ok(room+"/series-cancel",{series_id:series.series_id},mhs.access_token)).cancelled,3);
 assert.ok((await ok(room+"/list",{},mhs.access_token)).filter(x=>series.room_ids.includes(x.id)).every(x=>x.status==="ended"));
 pass("actual N2 atomic recurrence creation, retry, rollback, tenant rights and whole series cancellation");
 const mreq=(token,action,data={})=>request(room+"/minutes",{action,data},token);
 const mok=(token,action,data={})=>ok(room+"/minutes",{action,data},token);
 const prep=await mok(mhs.access_token,"prepare",{room_id:mid});assert.equal(prep.latest_version,0);assert.equal(prep.premium,true);
 assert.ok(prep.snapshot.participants.every(x=>x.attendance==="unknown"));
 // Valid rights at closure, not a live subscription for archive access.
 await success(base+"/rest/v1/wm_room_entitlements?workspace_id=eq."+minuteW,{valid_until:new Date(Date.now()-60000).toISOString()},service,service,"PATCH");
 const mv1=randomUUID(),draft={room_id:mid,version_id:mv1,expected_version:0,body:"Synthetic human minutes"};
 assert.equal((await mreq(mgs.access_token,"draft",draft)).status,403);
 assert.equal((await mok(mhs.access_token,"draft",draft)).version,1);
 assert.deepEqual(await mok(mhs.access_token,"draft",draft),{version_id:mv1,version:1});
 assert.equal((await mreq(mhs.access_token,"draft",{...draft,body:"Altered"})).status,403);
 const publication={room_id:mid,version_id:mv1,recipients:[mg.id]};
 assert.equal((await mreq(mhs.access_token,"publish",publication)).status,403);
 assert.equal((await mreq(mgs.access_token,"read",publication)).status,403);
 assert.equal((await mreq(mhs.access_token,"export",{...publication,request_id:randomUUID()})).status,403);
 await mok(mhs.access_token,"approve",publication);
 assert.equal((await mreq(mhs.access_token,"publish",{...publication,recipients:[o.id]})).status,403);
 await mok(mhs.access_token,"publish",publication);
 assert.equal((await mreq(mos.access_token,"read",publication)).status,403);
 assert.equal((await mreq(os.access_token,"read",publication)).status,403);
 assert.ok((await mok(mgs.access_token,"list")).items.some(x=>x.room_id===mid&&x.unread));
 assert.equal((await mok(mgs.access_token,"read",publication)).body,draft.body);
 const guestNotices=await ok(room+"/notices",{},mgs.access_token),otherNotices=await ok(room+"/notices",{},mos.access_token);const notice=guestNotices.items.find(x=>x.k==="minutes:"+mv1);assert.ok(notice);assert.ok(!otherNotices.items.some(x=>x.k===notice.k));assert.equal((await request(room+"/notices",{read:notice.k},mos.access_token)).status,403);{
 const push=(token,action,data={})=>ok(auth+"/push",{action,...data},token);
 const syntheticToken="fixture-"+randomBytes(40).toString("hex");
 assert.deepEqual(await push(mgs.access_token,"status"),{enabled:false});
 assert.deepEqual(await push(mgs.access_token,"register",{platform:"web",token:syntheticToken}),{enabled:true});
 assert.equal((await request(auth+"/push",{action:"register",platform:"web",token:syntheticToken},mos.access_token)).status,403);
 // Direct service-role RPC: unlike product ok(), success() does not inject app_id or use anon apikey.
 const rpc=(name,args)=>success(base+"/rest/v1/rpc/"+name,args,service,service);
 let sends=0;const project="naxameet";
 const provider=async(url,opts)=>{assert.equal(url,"https://fcm.googleapis.com/v1/projects/"+project+"/messages:send");const b=JSON.parse(opts.body).message;assert.equal(b.token,syntheticToken);assert.deepEqual(Object.keys(b.data).sort(),["app_id","notification_id"]);assert.equal(b.notification.title,"WideMeet");sends++;return new Response(JSON.stringify({name:"projects/"+project+"/messages/fixture-"+sends}),{status:200})};
 const outcome=await dispatchPush({rpc,encryptionKey:pushKey,project,access:"fixture",fetcher:provider,limit:25});
 assert.ok(outcome.accepted>0);assert.equal(outcome.uncertain,0);
 assert.equal((await dispatchPush({rpc,encryptionKey:pushKey,project,access:"fixture",fetcher:provider,limit:25})).accepted,0);
 assert.ok(!(await ok(room+"/notices",{},mgs.access_token)).items.find(x=>x.k===notice.k).read_at);
 assert.equal((await push(mgs.access_token,"revoke")).revoked,true);assert.equal((await push(mgs.access_token,"status")).enabled,false);
 pass("B2 push actual encrypted device registration, cross-device denial, scoped SQL claim, simulated provider acceptance, idempotence and no false read receipt");
 }assert.equal((await ok(room+"/notices",{read:notice.k},mgs.access_token)).read,true);assert.ok((await ok(room+"/notices",{},mgs.access_token)).items.find(x=>x.k===notice.k).read_at);pass("actual N4 recipient-scoped in-app notice, read receipt and forbidden third party");
 const exportRequest={...publication,request_id:randomUUID()};assert.equal((await mreq(mos.access_token,"export",exportRequest)).status,403);const exportData=await mok(mgs.access_token,"export",exportRequest);assert.equal(exportData.body,draft.body);assert.equal(exportData.verification_id,mv1);assert.ok(exportData.recipient_name);assert.equal((await mreq(mhs.access_token,"export",exportRequest)).status,403);pass("actual N4 exact published PDF export payload, recipient watermark identity and audit request isolation");
 const treq=(token,action,data={})=>request(room+"/tasks",{action,data},token);
 const tok=(token,action,data={})=>ok(room+"/tasks",{action,data},token);
 const task={id:randomUUID(),room_id:mid,version_id:mv1,assignee_id:mg.id,title:"Verify human decision",due_at:new Date(Date.now()+86400000).toISOString()};
 assert.equal((await treq(mgs.access_token,"create",task)).status,403);
 assert.equal((await treq(mhs.access_token,"create",{...task,assignee_id:mo.id})).status,403);
 assert.equal((await tok(mhs.access_token,"create",task)).revision,1);
 assert.equal((await tok(mhs.access_token,"create",task)).revision,1);
 assert.equal((await tok(mos.access_token,"list")).items.length,0);
 assert.equal((await tok(os.access_token,"list")).items.length,0);
 assert.equal((await tok(mgs.access_token,"list")).items[0].id,task.id);
 const evidence={id:task.id,expected_revision:1,evidence:"Synthetic proof"};
 assert.equal((await treq(mos.access_token,"submit",evidence)).status,403);
 await tok(mgs.access_token,"submit",evidence);
 assert.equal((await treq(mgs.access_token,"approve",{id:task.id,expected_revision:2})).status,403);
 await tok(mhs.access_token,"return",{id:task.id,expected_revision:2});
 await tok(mgs.access_token,"submit",{...evidence,expected_revision:3});
 await tok(mhs.access_token,"approve",{id:task.id,expected_revision:4});
 const completedTask=(await tok(mgs.access_token,"list")).items[0];assert.equal(completedTask.state,"done");assert.deepEqual(completedTask.history.map(x=>x.action),["create","submit","return","submit","approve"]);
 pass("actual N4 task assignment, evidence, correction, approval, idempotence and tenant/recipient isolation");
 const reportBody={app_id:"WIDEMEET",room_id:mid,request_id:randomUUID(),locale:"fr"};const reportReq=token=>fetch(room+"/report-xlsx",{method:"POST",headers:{apikey:anon,Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(reportBody)});assert.equal((await reportReq(mgs.access_token)).status,403);const excel=await reportReq(mhs.access_token);assert.equal(excel.status,200);const xlsx=Buffer.from(await excel.arrayBuffer());assert.equal(xlsx.subarray(0,2).toString(),"PK");assert.ok(xlsx.includes(Buffer.from("Verify human decision")));pass("actual N4 authorized Excel report, real OOXML and recipient denial");

 assert.ok((await mok(mgs.access_token,"list")).items.some(x=>x.room_id===mid&&!x.unread));
 const mv2=randomUUID(),rev={room_id:mid,version_id:mv2,expected_version:1,body:"Revised synthetic human minutes"};
 await mok(mhs.access_token,"draft",rev);
 assert.equal((await mreq(mgs.access_token,"read",rev)).status,403);
 await mok(mhs.access_token,"approve",rev);await mok(mhs.access_token,"publish",{...rev,recipients:[mg.id]});
 assert.equal((await mreq(mgs.access_token,"read",publication)).status,403);
 assert.equal((await tok(mgs.access_token,"list")).items.length,0);
 assert.equal((await mok(mgs.access_token,"read",rev)).body,rev.body);
 await mok(mhs.access_token,"revoke",rev);assert.equal((await mreq(mgs.access_token,"read",rev)).status,403);
 pass("actual N4 closed-room minutes versioning, expiry-independent archives, approval, selected recipients, read audit and revocation");

 assert.equal((await request(room+"/media-grant",{room_id:rid},hs.access_token)).status,403);
 await ok(auth+"/logout",{},hs.access_token);assert.equal((await request(room+"/list",{},hs.access_token)).status,403);pass("real opaque session logout and revocation");
 // Test real browser with TLS restricted to isolated loopback. No mock HTTP or fake login.
 const dir=resolve("apps/web/widemeet/dist");
 server=createServer({key:await readFile(process.env.WM_REPLAY_KEY),cert:await readFile(process.env.WM_REPLAY_CERT)},async(req,res)=>{
 try{
 const u=new URL(req.url,"https://127.0.0.1:8443");
 if(u.pathname.startsWith("/functions/v1/widemeet-auth/")||u.pathname.startsWith("/functions/v1/widemeet-room/")){
 const target=u.pathname.includes("/widemeet-auth/")?auth:room;
 const chunks=[];for await(const chunk of req)chunks.push(chunk);
 const rr=await fetch(target+u.pathname,{method:req.method,headers:{...req.headers,host:"127.0.0.1",connection:"close"},body:req.method==="POST"?Buffer.concat(chunks):undefined});
 res.writeHead(rr.status,Object.fromEntries(rr.headers));res.end(Buffer.from(await rr.arrayBuffer()));return;
 }
 const p=resolve(dir,"."+u.pathname);if(p!==dir&&!p.startsWith(dir+sep)){res.writeHead(403);res.end();return}
 const file=(await stat(p).catch(()=>null))?.isFile()?p:resolve(dir,"index.html");
 const types={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".png":"image/png",".svg":"image/svg+xml",".webmanifest":"application/manifest+json"};
 res.writeHead(200,{"Content-Type":types[extname(file)]??"application/octet-stream","Cache-Control":"no-store"});res.end(await readFile(file));
 }catch{res.writeHead(502);res.end();}
 });
 await new Promise((r,reject)=>{server.once("error",reject);server.listen(8443,"127.0.0.1",r)});
 browser=await chromium.launch({headless:true,args:["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"]});
 const hc=await browser.newContext({ignoreHTTPSErrors:true,locale:"fr-FR"}),gc=await browser.newContext({ignoreHTTPSErrors:true,locale:"fr-FR"}),hp=await hc.newPage(),gp=await gc.newPage();
 async function sign(page,f,remember=false,workspaceName="Replay A"){
 await page.goto("https://127.0.0.1:8443");
 await page.getByRole("button",{name:"Se connecter",exact:true}).click();
 await page.getByLabel("Identifiant WideMeet",{exact:true}).fill(f.login);
 await page.getByLabel("Mot de passe",{exact:true}).fill(f.password);
 if(remember)await page.getByLabel("Rester connecté",{exact:true}).check();
 await page.getByRole("button",{name:"Se connecter",exact:true}).click();
 await page.getByText(workspaceName,{exact:true}).waitFor();
 await page.getByRole("navigation").getByRole("button",{name:"Agenda"}).click();
 await page.getByRole("region",{name:"Réunions"}).waitFor();
 }
 await sign(hp,h,true);await hp.getByRole("region",{name:"Réunions"}).getByRole("button",{name:"Nouvelle réunion",exact:true}).click();
 await hp.getByLabel("Titre",{exact:true}).fill("Replay browser room");
 await hp.getByLabel("Replay staff",{exact:true}).check();
 await hp.getByRole("button",{name:"Créer",exact:true}).click();
 await hp.getByRole("heading",{name:"Replay browser room",exact:true}).waitFor();
 await sign(gp,g);await gp.getByRole("button",{name:/Replay browser room/}).click();
 // Do not race the guest RSVP against the host's expected room revision.
 const roomCommandResponse=(page,action)=>page.waitForResponse(r=>new URL(r.url()).pathname.endsWith("/widemeet-room/command")&&r.request().method()==="POST"&&r.request().postDataJSON()?.action===action);
 const [rsvpResponse]=await Promise.all([roomCommandResponse(gp,"respond"),gp.getByRole("button",{name:"Accepter",exact:true}).click()]);
 assert.equal(rsvpResponse.status(),200);const rsvpState=await rsvpResponse.json();assert.equal(rsvpState.response,"accepted");
 const [hostRead]=await Promise.all([hp.waitForResponse(r=>new URL(r.url()).pathname.endsWith("/widemeet-room/read")&&r.request().method()==="POST"),hp.getByRole("button",{name:"Actualiser",exact:true}).click()]);
 assert.equal(hostRead.status(),200);assert.ok((await hostRead.json()).revision>=rsvpState.revision);
 const [opened]=await Promise.all([roomCommandResponse(hp,"start"),hp.getByRole("button",{name:"Ouvrir la salle",exact:true}).click()]);
 assert.equal(opened.status(),200);assert.equal((await opened.json()).status,"open");
 await hp.getByText("Audio et vidéo indisponibles pour le moment.",{exact:true}).waitFor();
 await hp.getByRole("button",{name:"Oui / Non / Abstention",exact:true}).click();
 assert.equal(await hp.getByLabel("Choix du vote, séparés par |",{exact:true}).inputValue(),"Oui|Non|Abstention");
 await hp.getByLabel("Choix du vote, séparés par |",{exact:true}).fill("");
 pass("WAVE05 real host simple vote preset does not submit");
 await gp.getByRole("button",{name:"Actualiser",exact:true}).click();await gp.getByLabel("Message",{exact:true}).fill("Bonjour réel");
 await gp.getByRole("button",{name:"Envoyer",exact:true}).click();await gp.getByText(/Bonjour réel/).waitFor();
 // Host must receive the message through automatic polling, not a manual refresh.
 await hp.getByText(/Bonjour réel/).waitFor({timeout:15000});
 pass("two real browser accounts: login, agenda, creation, RSVP, start, chat and automatic refresh");
 const cookies=await hc.cookies();const refreshCookie=cookies.find(c=>c.name==="__Host-widemeet_refresh");assert.ok(refreshCookie?.httpOnly&&refreshCookie?.secure&&refreshCookie?.sameSite==="Strict");
 await hp.reload();await hp.getByText("Replay A",{exact:true}).waitFor({timeout:20000});
 assert.equal(await hp.evaluate(()=>localStorage.getItem("widemeet.remember.preference")),"yes");
 assert.equal(await hp.evaluate(()=>Object.values(localStorage).some(v=>/^[a-f0-9]{64}$/.test(v))),false);
 assert.equal(await hp.evaluate(()=>document.cookie.includes("__Host-widemeet_refresh")),false);
 pass("actual remembered Web session restored after reload using HttpOnly secure cookie without exposed refresh token");
 await hp.getByRole("navigation").getByRole("button",{name:"Profil",exact:true}).click();
 const picker=hp.getByLabel("Choisir une photo",{exact:true});
 await picker.waitFor();
 await hp.waitForFunction(()=>{const el=document.querySelector('input[type="file"][accept*="image/webp"]');return el&&!el.disabled});
 await picker.setInputFiles({name:"synthetic-profile.jpg",mimeType:"image/jpeg",buffer:Buffer.from(photo,"base64")});
 const photoPreview=hp.getByRole("img",{name:"Votre photo de profil",exact:true});
 await photoPreview.waitFor({timeout:15000});
 assert.ok(await photoPreview.evaluate(img=>img.complete&&img.naturalWidth>0));
 await hp.getByRole("button",{name:"Supprimer la photo",exact:true}).click();
 await photoPreview.waitFor({state:"detached",timeout:15000});
 pass("actual Web profile photo selection, re-encoding, private preview and removal");
 // All new meeting centers must render real authorized data, not placeholder navigation.
 await hp.getByRole("navigation").getByRole("button",{name:"Chat",exact:true}).click();
 const search=hp.getByLabel("Rechercher une réunion",{exact:true});
 await search.fill("Replay browser room");
 await hp.getByRole("button",{name:/Replay browser room/}).click();
 await hp.getByRole("heading",{name:"Replay browser room",exact:true}).waitFor();
 await hp.getByText(/Bonjour réel/).waitFor();
 async function menuPage(label){
  await hp.getByRole("button",{name:"Options",exact:true}).click();
  await hp.getByRole("button",{name:label+" ›",exact:true}).click();
 }
 for(const label of ["Réunions simultanées","Votes et enquêtes","Statistiques"]){
  await menuPage(label);
  await hp.getByRole("heading",{name:label,exact:true}).first().waitFor();
  await hp.getByLabel("Rechercher une réunion",{exact:true}).fill("Replay browser room");
  await hp.getByRole("button",{name:/Replay browser room/}).waitFor();
 }
 await hp.getByRole("navigation").getByRole("button",{name:"Accueil",exact:true}).click();
 const waveInbox=hp.getByRole("region",{name:"Notifications",exact:true});
 await waveInbox.getByLabel("Filtrer les notifications").waitFor();
 await waveInbox.getByLabel("Filtrer les notifications").selectOption("unread");
 await waveInbox.getByRole("status").filter({hasText:/Non lues : /}).waitFor();
 await waveInbox.getByLabel("Filtrer les notifications").selectOption("read");
 await waveInbox.getByLabel("Filtrer les notifications").selectOption("all");
 pass("WAVE03 notification filter and authorized inbox view");
  await hp.getByRole("button",{name:"Annuaire professionnel ›",exact:true}).click();
  await hp.getByLabel("Rechercher un collaborateur").fill("aucun-resultat-synthetique-xyz");
  await hp.getByRole("status").filter({hasText:"Aucun collaborateur trouvé"}).waitFor();
  assert.equal(await hp.locator(".wm-v2-contact-name").count(),0);
  await hp.getByLabel("Rechercher un collaborateur").fill("Comptable");
  const professionalRow=hp.locator(".wm-v2-contact-name").filter({hasText:"Comptable"});
  await professionalRow.waitFor();assert.equal(await professionalRow.count(),1);
  await professionalRow.click();await hp.locator(".wm-v2-professional").getByText("Comptable",{exact:true}).waitFor();
  await hp.getByLabel("Poste professionnel",{exact:true}).fill("Responsable comptable");
  await hp.getByRole("button",{name:"Enregistrer le poste",exact:true}).click();
  await hp.locator(".wm-v2-professional").getByText("Responsable comptable",{exact:true}).waitFor();
  await hp.getByRole("button",{name:"Fermer",exact:true}).click();
  await hp.getByLabel("Rechercher un collaborateur").fill("responsable comptable");
  await hp.locator(".wm-v2-contact-name").filter({hasText:"Responsable comptable"}).waitFor();
  await gp.getByRole("navigation").getByRole("button",{name:"Accueil",exact:true}).click();
  await gp.getByRole("button",{name:"Annuaire professionnel ›",exact:true}).click();
  await gp.getByLabel("Rechercher un collaborateur").fill("Replay promoteur");
  await gp.locator(".wm-v2-contact-name").filter({hasText:"Replay promoteur"}).click();
  await gp.locator(".wm-v2-professional").waitFor();
  assert.equal(await gp.getByRole("button",{name:"Enregistrer le poste",exact:true}).count(),0);
  await hp.getByRole("navigation").getByRole("button",{name:"Accueil",exact:true}).click();
  await hp.locator(".wm-v2-primary").waitFor();
  assert.ok((await hp.locator(".wm-v2-primary").innerText()).includes("Nouvelle réunion"));
  console.log("PASS V2 Chromium professional directory and Meet-first home");
  await gp.getByRole("navigation").getByRole("button",{name:"Accueil",exact:true}).click();
  await gp.getByRole("button",{name:"Actualités ›",exact:true}).click();
  const gf=gp.getByRole("region",{name:"Actualités",exact:true});
  assert.equal(await gf.getByRole("button",{name:"Actualités",exact:true}).count(),0);
  await gf.getByLabel("Votre actualité").fill("Actualité réelle Chromium");
  await gf.getByRole("button",{name:"Publier",exact:true}).click();
  await gf.getByText("Actualité réelle Chromium",{exact:true}).waitFor();
  await gf.getByRole("button",{name:"Annonces",exact:true}).click();
  await gf.getByText("Aucune annonce pour le moment.",{exact:true}).waitFor();
  assert.equal(await gf.getByRole("button",{name:"Publier",exact:true}).count(),0);
  await hp.getByRole("button",{name:"Actualités ›",exact:true}).click();
  const hf=hp.getByRole("region",{name:"Actualités",exact:true});
  await hf.getByText("Actualité réelle Chromium",{exact:true}).waitFor();
  const hPost=hf.locator("article").filter({hasText:"Actualité réelle Chromium"});
  await hPost.locator(".wm-v2-contact-name").first().click();
  const newsProfile=hf.getByRole("region",{name:"Fiche professionnelle",exact:true});
  await newsProfile.getByText("Responsable comptable",{exact:true}).waitFor();
  // Navigating to announcements must close the previous source-scoped profile.
  await hf.getByRole("button",{name:"Annonces",exact:true}).click();
  await newsProfile.waitFor({state:"detached"});
  await hf.getByRole("button",{name:"Retour au fil",exact:true}).click();
  await hPost.waitFor();
  pass("PASS V2 Chromium news author profile freshness and route isolation");
  await hPost.getByRole("button",{name:"J’aime",exact:true}).click();
  await hPost.getByRole("button",{name:"J’aime",exact:true,pressed:true}).waitFor();
  for(const label of ["Bravo","J’adore","Instructif","Soutien","Amusant"]){
   await hPost.getByRole("button",{name:label,exact:true}).click();
   await hPost.getByRole("button",{name:label,exact:true,pressed:true}).waitFor();
   assert.equal(await hPost.getByRole("group",{name:"Réactions"}).getByRole("button",{pressed:true}).count(),1);
  }
  await hPost.getByRole("button",{name:"Amusant",exact:true}).click();
  await hPost.getByRole("button",{name:"Amusant",exact:true,pressed:false}).waitFor();
  await hPost.getByRole("button",{name:"Ajouter aux favoris",exact:true}).click();
  await hPost.getByRole("button",{name:"Retirer des favoris",exact:true,pressed:true}).waitFor();
  await hPost.getByRole("button",{name:/Commentaires \(/}).click();
  await hPost.getByLabel("Votre commentaire").fill("Commentaire réel Chromium");
  await hPost.getByRole("button",{name:"Commenter",exact:true}).click();
  await hPost.getByText("Commentaire réel Chromium",{exact:true}).waitFor();
  const commentLostPattern="**/widemeet-auth/identity";let commentLost=false;const commentAttempts=[];
  await hp.route(commentLostPattern,async route=>{const payload=route.request().postDataJSON();if(payload?.action==="center-company-comment"&&payload?.data?.body==="Commentaire V2 réponse perdue"){commentAttempts.push(payload.data.comment_id);if(!commentLost){commentLost=true;const committed=await route.fetch();assert.equal(committed.status(),200);await route.abort();return;}}await route.continue();});
  try{await hPost.getByLabel("Votre commentaire").fill("Commentaire V2 réponse perdue");await hPost.getByRole("button",{name:"Commenter",exact:true}).click();await hf.getByRole("alert").waitFor();await hf.getByRole("button",{name:"Réessayer le commentaire",exact:true}).click();await hPost.getByText("Commentaire V2 réponse perdue",{exact:true}).waitFor();assert.equal(commentLost,true);assert.equal(commentAttempts.length,2);assert.equal(commentAttempts[0],commentAttempts[1]);assert.equal(await hPost.getByText("Commentaire V2 réponse perdue",{exact:true}).count(),1);pass("PASS V2 Chromium company comment committed lost response and idempotent retry");}finally{await hp.unrouteAll({behavior:"wait"})}
  await hPost.getByRole("button",{name:/Commentaires \(/}).click();
  await hf.getByRole("button",{name:"Mes favoris",exact:true}).click();
  await hf.getByText("Actualité réelle Chromium",{exact:true}).waitFor();
  await hf.getByRole("button",{name:"Tous les articles",exact:true}).click();
  await hf.getByText("Actualité réelle Chromium",{exact:true}).waitFor();
  console.log("PASS V2 Chromium reaction, comment and private favorite controls");
  await hf.getByLabel("Votre actualité").fill("Sondage réel Chromium");
  await hf.getByLabel("Ajouter un sondage").check();
  await hf.getByLabel("Choix 1",{exact:true}).fill("Matin");
  await hf.getByLabel("Choix 2",{exact:true}).fill("Soir");
  await hf.getByRole("button",{name:"Publier",exact:true}).click();
  const hPoll=hf.locator("article").filter({hasText:"Sondage réel Chromium"});
  await hPoll.getByText("Sondage en cours",{exact:true}).waitFor();
  await gf.getByRole("button",{name:"Retour au fil",exact:true}).click();
  const gPoll=gf.locator("article").filter({hasText:"Sondage réel Chromium"});
  await gPoll.getByRole("button",{name:"Matin",exact:true}).waitFor();
  gp.once("dialog",d=>d.accept());
  await gPoll.getByRole("button",{name:"Matin",exact:true}).click();
  await gPoll.getByText("Matin ✓ — 1 vote(s)",{exact:true}).waitFor();
  await hf.getByRole("button",{name:"Actualiser",exact:true}).click();
  await hPoll.getByRole("button",{name:"Clôturer le sondage",exact:true}).waitFor();
  hp.once("dialog",d=>d.accept());
  await hPoll.getByRole("button",{name:"Clôturer le sondage",exact:true}).click();
  await hPoll.getByText("Sondage clôturé",{exact:true}).waitFor();
  await hPoll.getByText("Matin — 1 vote(s)",{exact:true}).waitFor();
  await gf.getByRole("button",{name:"Annonces",exact:true}).click();
  console.log("PASS V2 Chromium company poll creation, voting and closure");
  const previewPng=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aC1sAAAAASUVORK5CYII=","base64");
  await hPoll.getByRole("button",{name:"Pièces jointes",exact:true}).click();
  const previewSection=hPoll.getByRole("region",{name:"Pièces jointes"});
  await previewSection.getByLabel("Choisir une pièce jointe",{exact:true}).setInputFiles({name:"preview.png",mimeType:"image/png",buffer:previewPng});
  await previewSection.getByRole("button",{name:"Envoyer le fichier",exact:true}).click();
  await previewSection.getByRole("button",{name:"Afficher l’image",exact:true}).click();
  const picture=previewSection.getByRole("img",{name:"preview.png"});
  await picture.waitFor();
  await picture.evaluate(img=>img.decode());
  assert.ok(await picture.evaluate(img=>img.naturalWidth>0));
  await previewSection.getByRole("button",{name:"Fermer l’aperçu"}).click();
  assert.equal(await picture.count(),0);
  console.log("PASS V2 Chromium private image preview and close");
  // Actual synthetic video, generated in Chromium without camera or microphone access.
  const videoBytes=Buffer.from(await hp.evaluate(async()=>{
   const canvas=document.createElement("canvas");canvas.width=80;canvas.height=60;
   const ctx=canvas.getContext("2d"),stream=canvas.captureStream(12);
   const recorder=new MediaRecorder(stream,{mimeType:"video/webm;codecs=vp8",videoBitsPerSecond:80000});
   const chunks=[];recorder.ondataavailable=e=>chunks.push(e.data);
   const stopped=new Promise((resolve,reject)=>{recorder.onstop=resolve;recorder.onerror=reject});
   recorder.start();for(let i=0;i<12;i++){ctx.fillStyle=i%2?"#008040":"#ffce34";ctx.fillRect(0,0,80,60);await new Promise(r=>setTimeout(r,90))}
   recorder.stop();await stopped;stream.getTracks().forEach(t=>t.stop());
   return Array.from(new Uint8Array(await new Blob(chunks,{type:"video/webm"}).arrayBuffer()));
  }));
  assert.ok(videoBytes.length>100&&videoBytes.length<1048576);
  await previewSection.getByLabel("Choisir une pièce jointe",{exact:true}).setInputFiles({name:"professionnel.webm",mimeType:"video/webm",buffer:videoBytes});
  await previewSection.getByRole("button",{name:"Envoyer le fichier",exact:true}).click();
  await previewSection.getByRole("button",{name:"Lire la vidéo",exact:true}).click();
  const movie=previewSection.locator("video");
  await movie.waitFor();
  await movie.evaluate(async v=>{await v.play();if(!v.videoWidth)throw Error("no decoded video");await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error("no playback progress")),5000);v.addEventListener("timeupdate",()=>{if(v.currentTime>0){clearTimeout(timer);resolve()}},{once:true})})});
  await previewSection.getByRole("button",{name:"Fermer la vidéo",exact:true}).click();
  assert.equal(await movie.count(),0);
  console.log("PASS V2 Chromium private professional video upload and actual playback");

  // A delayed announcement list must never expose the old news publication form.
  const announcementRoute="**/widemeet-auth/identity";let announcementEntered=false;let releaseAnnouncement,completeAnnouncement;
  const announcementGate=new Promise(resolve=>{releaseAnnouncement=resolve});
  const announcementForwarded=new Promise(resolve=>{completeAnnouncement=resolve});
  const isAnnouncementList=req=>{if(req.method()!=="POST"||!req.url().endsWith("/widemeet-auth/identity"))return false;const p=req.postDataJSON();return p?.action==="center-company-list"&&p?.data?.kind==="announcement"};
  // Keep the interceptor installed until the held request is forwarded and the real response has arrived.
  await hp.route(announcementRoute,async route=>{
   if(isAnnouncementList(route.request())&&!announcementEntered){
    announcementEntered=true;
    try{await announcementGate;await route.continue()}finally{completeAnnouncement()}
    return;
   }
   await route.continue();
  });
  try{
   await hf.getByRole("button",{name:"Annonces",exact:true}).click();
   for(let i=0;i<100&&!announcementEntered;i++)await wait(50);
   assert.equal(announcementEntered,true);
   assert.equal(await hf.getByLabel("Votre annonce").count(),0);
   assert.equal(await hf.getByLabel("Votre actualité").count(),0);
   assert.equal(await hf.getByRole("button",{name:"Publier",exact:true}).count(),0);
   const responsePending=hp.waitForResponse(r=>isAnnouncementList(r.request()),{timeout:20000});
   releaseAnnouncement();
   await announcementForwarded;
   const announcementResponse=await responsePending;
   assert.equal(announcementResponse.status(),200);
   await hf.getByLabel("Votre annonce",{exact:true}).waitFor();
   pass("PASS V2 Chromium announcement transition: stale form absent, real authorized response received");
  }finally{
   releaseAnnouncement();
   if(announcementEntered)await announcementForwarded;
   // The test page has no persistent routes. Drain any concurrent identity handlers instead of removing an active route.
   await hp.unrouteAll({behavior:"wait"});
  }
  await hf.getByLabel("Votre annonce").fill("Annonce réelle Chromium");
  assert.equal(await hf.getByLabel("Votre annonce").inputValue(),"Annonce réelle Chromium");
  await hf.getByRole("button",{name:"Publier",exact:true}).click();
  await hf.getByText("Annonce réelle Chromium",{exact:true}).waitFor();
  await gf.getByRole("button",{name:"Actualiser",exact:true}).click();
  const ga=gf.locator("article").filter({hasText:"Annonce réelle Chromium"});
  await ga.getByRole("button",{name:"Confirmer la lecture",exact:true}).click();
  await ga.getByText("Lecture confirmée",{exact:true}).waitFor();
  await hf.getByRole("button",{name:"Actualiser",exact:true}).click();
  await hf.locator("article").filter({hasText:"Annonce réelle Chromium"}).getByText(/Lectures confirmées\s*:\s*1/).waitFor();
  await hf.getByRole("button",{name:"Retour au fil",exact:true}).click();
  await hf.getByText("Actualité réelle Chromium",{exact:true}).waitFor();
  assert.equal(await hf.getByRole("button",{name:"Actualités",exact:true}).count(),0);
  await hp.getByRole("button",{name:"Collaborateurs et invitations",exact:true}).click();
  await hp.getByRole("heading",{name:"Contacts",exact:true}).waitFor();
  await hp.getByRole("navigation").getByRole("button",{name:"Accueil",exact:true}).click();
  console.log("PASS V2 Chromium enterprise news, announcement confirmation and preserved member management");

 await hp.getByRole("button",{name:"Mes rapports",exact:true}).click();
 await hp.getByRole("heading",{name:"Archives et comptes rendus",exact:true}).waitFor();
 pass("real browser workspace chat, concurrent rooms, polls, visible statistics and reports routes backed by GoTrue and Edge");
 await hp.getByRole("navigation").getByRole("button",{name:"Chat",exact:true}).click();
 await hp.getByRole("button",{name:"Messages privés",exact:true}).click();
 const wmVisibilityControl=hp.getByLabel("Afficher mon statut En ligne",{exact:true});
 // This is a server-confirmed controlled input, not an optimistic local checkbox.
 // Click once and assert the actual response, then the settled UI and independent account read.
 const wmSettled=(label,checked)=>hp.waitForFunction(({label,checked})=>[...document.querySelectorAll("label")].some(l=>l.textContent.trim()===label&&l.querySelector("input")?.checked===checked&&!l.querySelector("input")?.disabled),{label,checked},{timeout:20000});
 const wmResponse=(action,key,value)=>hp.waitForResponse(r=>{
  const req=r.request();if(req.method()!=="POST"||!req.url().endsWith("/widemeet-auth/identity"))return false;
  const p=req.postDataJSON();return p?.action===action&&p?.data?.[key]===value;
 },{timeout:20000});
 async function wmChangeVisibility(visible){
  await wmSettled("Afficher mon statut En ligne",!visible);
  const [response]=await Promise.all([wmResponse("center-presence-save","visible",visible),wmVisibilityControl.click()]);
  assert.equal(response.status(),200);assert.equal((await response.json()).visible,visible);
  await wmSettled("Afficher mon statut En ligne",visible);
  assert.equal(await wmVisibilityControl.isChecked(),visible);
  assert.equal((await centerOk(independentHost.access_token,"presence",{})).visible,visible);
  assert.equal((await wmOnline(gs.access_token,h.id)).online,visible);
 }
 await wmChangeVisibility(true);
 await wmChangeVisibility(false);
 const wmOnly=hp.getByLabel("En ligne uniquement",{exact:true});
 const wmGuest=hp.locator(`button[data-member-id="${g.id}"]`);
 async function wmChangeFilter(onlineOnly){
  await wmSettled("En ligne uniquement",!onlineOnly);
  const [response]=await Promise.all([wmResponse("center-contacts","online_only",onlineOnly),wmOnly.click()]);
  assert.equal(response.status(),200);
  const result=await response.json();
  await wmSettled("En ligne uniquement",onlineOnly);
  assert.equal(await wmOnly.isChecked(),onlineOnly);
  return result.items;
 }
 // Prove the filter both includes an explicitly visible colleague and excludes that same
 // colleague after opt-out, without changing the underlying permission or spoofing a response.
 assert.equal((await centerOk(gs.access_token,"presence-save",{visible:true})).visible,true);
 try{
  const shown=await wmChangeFilter(true);
  assert.ok(shown.some(x=>x.member_id===g.id&&x.online===true));
  await wmGuest.waitFor({state:"visible"});
 }finally{assert.equal((await centerOk(gs.access_token,"presence-save",{visible:false})).visible,false)}
 const [hiddenResponse]=await Promise.all([wmResponse("center-contacts","online_only",true),hp.getByRole("button",{name:"Actualiser les contacts",exact:true}).click()]);
 assert.equal(hiddenResponse.status(),200);
 assert.equal((await hiddenResponse.json()).items.some(x=>x.member_id===g.id),false);
 await wmSettled("En ligne uniquement",true);
 await wmGuest.waitFor({state:"detached"});
 const all=await wmChangeFilter(false);
 assert.ok(all.some(x=>x.member_id===g.id&&x.online===false));
 await wmGuest.waitFor({state:"visible"});
 pass("PASS V2 Chromium presence privacy and online contact filter");
 await hp.getByLabel("Rechercher un contact",{exact:true}).fill("staff");await hp.getByRole("button",{name:"Rechercher",exact:true}).click();const staffContact=hp.locator(`button[data-member-id="${g.id}"]`);await staffContact.waitFor();assert.match(await staffContact.innerText(),/^Replay staff(?: · \d+ non lus)?$/);await staffContact.click();
 await hp.getByRole("heading",{name:"Replay staff",exact:true}).getByRole("button").click();
 const professionalDialog=hp.getByRole("dialog",{name:"Fiche professionnelle",exact:true});
 await professionalDialog.getByText("Responsable comptable",{exact:true}).waitFor();
 assert.equal(await professionalDialog.getByText("Comptable",{exact:true}).count(),0);
 await professionalDialog.getByRole("button",{name:"Fermer",exact:true}).click();
 pass("PASS V2 Chromium chat professional profile");
 await hp.getByText("Synthetic private workspace message",{exact:true}).waitFor();
 await hp.getByLabel("Votre message",{exact:true}).fill("Synthetic private browser message");
 await hp.getByRole("button",{name:"Envoyer",exact:true}).click();
 await hp.getByText("Synthetic private browser message",{exact:true}).waitFor();
 await gp.getByRole("navigation").getByRole("button",{name:"Chat",exact:true}).click();
 await gp.getByRole("button",{name:"Messages privés",exact:true}).click();
 await gp.getByRole("button",{name:/Replay promoteur/}).click();
 await gp.getByText("Synthetic private browser message",{exact:true}).waitFor();
 const directIncoming=gp.locator("article").filter({hasText:"Synthetic private browser message"});
 await directIncoming.getByRole("button",{name:"Marquer comme lu",exact:true}).click();
 await directIncoming.getByText(/Consultation déclarée/).waitFor();
 await hp.locator("article").filter({hasText:"Synthetic private browser message"}).getByText(/Consultation déclarée/).waitFor({timeout:15000});

 // The server commits, but the transport drops the first response. Polling must continue while retry is pending.
 const lostPattern="**/widemeet-auth/identity";let lostOnce=false;
 await hp.route(lostPattern,async route=>{
  const payload=route.request().postDataJSON();
  if(!lostOnce&&payload?.action==="center-send"&&payload?.data?.body==="B2 lost response fixture"){
   lostOnce=true;const committed=await route.fetch();assert.equal(committed.status(),200);await route.abort();return;
  }await route.continue();
 });
 try{
  await hp.getByLabel("Votre message",{exact:true}).fill("B2 lost response fixture");
  await hp.getByRole("button",{name:"Envoyer",exact:true}).click();
  await hp.getByText(/Accès ou action non confirmé/).waitFor();
  await hp.getByText("B2 lost response fixture",{exact:true}).waitFor({timeout:20000});assert.equal(lostOnce,true);
  await gp.getByText("B2 lost response fixture",{exact:true}).waitFor({timeout:20000});
  await hp.getByRole("button",{name:"Envoyer",exact:true}).click();
  await hp.waitForFunction(()=>document.querySelector("textarea")?.value==="");
  await hp.getByText("B2 lost response fixture",{exact:true}).waitFor();
  const b2checkSession=independentHost;assert.equal((await centerOk(b2checkSession.access_token,"thread",{peer_id:g.id,query:"B2 lost response fixture"})).items.length,1);
  pass("B2 direct chat committed lost response, polling remains active and retry stays idempotent");
 }finally{await hp.unrouteAll({behavior:"wait"})}
 // V2-02.3 — exercise the actual private chat page and propagation in two authenticated browsers.
 const directDeleteRow=p=>p.locator("article").filter({has:p.getByText("B2 lost response fixture",{exact:true})});
 assert.equal(await directDeleteRow(gp).getByRole("button",{name:"Effacer pour tous",exact:true}).count(),0);
 gp.once("dialog",d=>d.accept());await directDeleteRow(gp).getByRole("button",{name:"Effacer pour moi",exact:true}).click();
 await directDeleteRow(gp).waitFor({state:"detached",timeout:20000});
 await directDeleteRow(hp).waitFor({state:"visible",timeout:20000});
 hp.once("dialog",d=>d.accept());await directDeleteRow(hp).getByRole("button",{name:"Effacer pour tous",exact:true}).click();
 await directDeleteRow(hp).waitFor({state:"detached",timeout:20000});
 assert.deepEqual((await centerOk(independentHost.access_token,"thread",{peer_id:g.id,query:"B2 lost response fixture"})).items,[]);
 pass("PASS V2 Chromium direct chat deletion controls and independent visibility");
 await menuPage("Statistiques");
 await hp.getByRole("heading",{name:"Bilan consolidé Premium",exact:true}).waitFor();
 const period=hp.getByRole("combobox",{name:"Période écoulée",exact:true});await period.selectOption("7");assert.equal(await period.inputValue(),"7");
 await hp.getByText("Toutes les réunions de votre entreprise",{exact:true}).waitFor();await hp.getByText("Votes clôturés explicitement",{exact:true}).waitFor();await hp.getByText("Tâches approuvées",{exact:true}).waitFor();
 await hp.getByRole("button",{name:"Actualiser le bilan",exact:true}).click();
 await hp.getByText("Toutes les réunions de votre entreprise",{exact:true}).waitFor();
 assert.equal(await period.inputValue(),"7");
 const periodicRegion=hp.getByRole("region",{name:"Bilans automatiques",exact:true});
 const periodicToggle=periodicRegion.getByLabel("Hebdomadaire",{exact:true});await periodicToggle.waitFor();
 await hp.waitForFunction(()=>{const x=[...document.querySelectorAll('section[aria-label="Bilans automatiques"] input')].find(i=>i.parentElement.textContent.includes("Hebdomadaire"));return x&&!x.disabled});
 await periodicToggle.click();
 await hp.waitForFunction(()=>{const x=[...document.querySelectorAll('section[aria-label="Bilans automatiques"] input')].find(i=>i.parentElement.textContent.includes("Hebdomadaire"));return x&&x.checked&&!x.disabled});
 // Reuse a verified session on a separate installation; hs was explicitly revoked above.
 const periodicHost=independentHost;const periodic=await identity(periodicHost.access_token,"center-periodic-list");assert.equal(periodic.timezone,"Africa/Douala");assert.ok(periodic.preferences.some(p=>p.cadence==="weekly"&&p.enabled===true));
 await periodicToggle.click();await hp.waitForFunction(()=>{const x=[...document.querySelectorAll('section[aria-label="Bilans automatiques"] input')].find(i=>i.parentElement.textContent.includes("Hebdomadaire"));return x&&!x.checked&&!x.disabled});
 assert.ok((await identity(periodicHost.access_token,"center-periodic-list")).preferences.some(p=>p.cadence==="weekly"&&p.enabled===false));
 pass("B4 periodic report real browser opt-in, disable and timezone");
 pass("WAVE06 real authorized summary refresh retains selected period");
 pass("real two-browser direct chat, explicit read acknowledgement, automatic refresh and consolidated statistics period");
 // B2 group UI is exercised in separate contexts and workspace to preserve existing fixtures.
 const b2contexts=await Promise.all([0,1,2].map(()=>browser.newContext({ignoreHTTPSErrors:true,locale:"fr-FR"})));
 try{
  const [b2owner,b2first,b2second]=await Promise.all(b2contexts.map(c=>c.newPage()));
  await Promise.all([[b2owner,b2gh],[b2first,b2ga],[b2second,b2gc]].map(([p,f])=>sign(p,f,false,"B2 dedicated group workspace")));
  for(const p of [b2owner,b2first,b2second]){
   await p.getByRole("navigation").getByRole("button",{name:"Chat",exact:true}).click();
   await p.getByRole("button",{name:"Messages privés",exact:true}).click();
   await p.getByRole("button",{name:"Groupes de discussion",exact:true}).click();
   await p.getByRole("heading",{name:"Groupes de discussion",exact:true}).waitFor();
  }
  await b2owner.getByLabel("Nom du groupe de discussion",{exact:true}).fill("B2 UI group");
  const staff=b2owner.getByRole("checkbox",{name:"Replay staff",exact:true});await staff.nth(0).check();await staff.nth(1).check();
  await b2owner.getByRole("button",{name:"Créer le groupe de discussion",exact:true}).click();
  await b2owner.getByRole("button",{name:/B2 UI group/}).click();
  for(const p of [b2first,b2second]){await p.getByRole("button",{name:"Actualiser",exact:true}).click();await p.getByRole("button",{name:/B2 UI group/}).click();}
  await b2owner.getByLabel("Message de groupe",{exact:true}).fill("B2 browser group content");
  await b2owner.getByRole("button",{name:"Envoyer au groupe",exact:true}).click();
  for(const p of [b2owner,b2first,b2second])await p.getByText("B2 browser group content",{exact:true}).waitFor({timeout:20000});
  await b2first.getByRole("button",{name:"Marquer comme lu",exact:true}).click();
  await b2first.getByRole("button",{name:"Marquer comme lu",exact:true}).waitFor({state:"detached"});
  await b2first.locator("article").filter({hasText:"B2 browser group content"}).getByRole("button",{name:"Répondre",exact:true}).click();
  await b2first.getByLabel("Message de groupe",{exact:true}).fill("B2 UI reply");
  await b2first.getByRole("listbox",{name:"Mentionner des participants",exact:true}).selectOption({label:"Replay promoteur"});
  await b2first.getByRole("button",{name:"Envoyer au groupe",exact:true}).click();
  await b2owner.locator("article").filter({hasText:"B2 UI reply"}).getByText("Vous êtes mentionné",{exact:true}).waitFor({timeout:20000});
  await b2owner.locator("article").filter({hasText:"B2 UI reply"}).getByText("B2 browser group content",{exact:true}).waitFor();
  b2owner.once("dialog",d=>d.accept());await b2owner.locator("article").filter({hasText:"B2 UI reply"}).getByRole("button",{name:"Signaler",exact:true}).click();
  await b2owner.getByRole("button",{name:"Signalements du groupe",exact:true}).click();
  await b2owner.getByRole("button",{name:"Clôturer le signalement",exact:true}).click();
  await b2owner.getByRole("button",{name:"Clôturer le signalement",exact:true}).waitFor({state:"detached"});
 await b2owner.getByRole("region",{name:"Fichiers et messages vocaux",exact:true}).waitFor({timeout:30000});
  pass("B2 browser group reply, mention and report resolution");
  // Real Web file upload/download and microphone recording with explicit user actions.
  const mpanel=p=>p.getByRole("region",{name:"Fichiers et messages vocaux",exact:true});
  const uiPdf=Buffer.from("%PDF-1.4\nB2 UI fixture\n%%EOF");
  await mpanel(b2owner).getByLabel("Choisir une pièce jointe",{exact:true}).setInputFiles({name:"b2-ui.pdf",mimeType:"application/pdf",buffer:uiPdf});
  await mpanel(b2owner).getByRole("button",{name:"Envoyer le fichier",exact:true}).click();
  await mpanel(b2first).getByText(/b2-ui\.pdf/).waitFor({timeout:20000});
  const [dl]=await Promise.all([b2first.waitForEvent("download"),mpanel(b2first).getByRole("button",{name:"Télécharger",exact:true}).click()]);
  assert.deepEqual(await readFile(await dl.path()),uiPdf);
  await b2contexts[0].grantPermissions(["microphone"]);
  await mpanel(b2owner).getByRole("button",{name:"Enregistrer un message vocal",exact:true}).click();
  await mpanel(b2owner).getByRole("button",{name:"Terminer l’enregistrement",exact:true}).waitFor();
  await wait(1200);
  await mpanel(b2owner).getByRole("button",{name:"Terminer l’enregistrement",exact:true}).click();
  await mpanel(b2owner).getByRole("button",{name:"Envoyer le fichier",exact:true}).click();
  await mpanel(b2first).getByRole("button",{name:"Écouter",exact:true}).waitFor({timeout:20000});
  await mpanel(b2first).getByRole("button",{name:"Écouter",exact:true}).click();
  await b2first.waitForFunction(()=>{const a=document.querySelector("audio");return a&&a.readyState>=2},{},{timeout:15000});
  pass("B2 Web group actual attachment upload/download and synthetic microphone voice capture, delivery and decoded playback");
  const g2=(await groupOk(b2ghs.access_token,"list")).items.find(x=>x.name==="B2 UI group");assert.ok(g2);
  await groupOk(b2ghs.access_token,"remove",{group_id:g2.id,member_id:b2gc.id});
  await b2second.locator("article > p").filter({hasText:/^B2 browser group content$/}).waitFor({state:"detached",timeout:20000});
  await mpanel(b2second).getByText(/b2-ui\.pdf/).waitFor({state:"detached",timeout:20000});
  await b2first.locator("article").filter({has:b2first.locator("p",{hasText:/^B2 browser group content$/})}).getByText("B2 browser group content",{exact:true}).waitFor();
  pass("B2 three browser group creation, message delivery, read and revoked member purge");
  // The member removed above stays outside; verify deletion on the two remaining authorized accounts.
  const groupDeleteRow=p=>p.locator("article").filter({has:p.locator("p",{hasText:/^B2 browser group content$/})});
  assert.equal(await groupDeleteRow(b2first).getByRole("button",{name:"Effacer pour tous",exact:true}).count(),0);
  b2first.once("dialog",d=>d.accept());await groupDeleteRow(b2first).getByRole("button",{name:"Effacer pour moi",exact:true}).click();
  await groupDeleteRow(b2first).waitFor({state:"detached",timeout:20000});
  await groupDeleteRow(b2owner).waitFor({state:"visible",timeout:20000});
  b2owner.once("dialog",d=>d.accept());await groupDeleteRow(b2owner).getByRole("button",{name:"Effacer pour tous",exact:true}).click();
  await groupDeleteRow(b2owner).waitFor({state:"detached",timeout:20000});
  await b2first.locator("article").filter({hasText:"B2 UI reply"}).locator("blockquote").waitFor({state:"detached",timeout:20000});
  assert.deepEqual((await groupOk(b2ghs.access_token,"thread",{group_id:g2.id,query:"B2 browser group content"})).items,[]);
  pass("PASS V2 Chromium group chat deletion controls and quote propagation");
 }finally{await Promise.all(b2contexts.map(c=>c.close()))}


 await menuPage("Traduction et écoute");
 await hp.getByRole("combobox",{name:"Langue parlée préférée",exact:true}).selectOption("ff");
 await hp.getByLabel("Langue d’écoute préférée",{exact:true}).selectOption("en");
 await hp.getByLabel("Vitesse de lecture",{exact:true}).selectOption("1.25");
 await hp.getByRole("button",{name:"Enregistrer mes préférences",exact:true}).click();
 await hp.getByText("Préférences enregistrées.",{exact:true}).waitFor();
 await menuPage("Langue");
 await hp.getByLabel("Langue parlée préférée",{exact:true}).waitFor();
 assert.equal(await hp.getByLabel("Langue parlée préférée",{exact:true}).inputValue(),"ff");
 assert.equal(await hp.getByLabel("Vitesse de lecture",{exact:true}).inputValue(),"1.25");
 hp.once("dialog",d=>d.accept());await hp.getByRole("button",{name:"Réinitialiser",exact:true}).click();
 await hp.getByText("Préférences enregistrées.",{exact:true}).waitFor();
 assert.equal(await hp.getByLabel("Langue d’écoute préférée",{exact:true}).inputValue(),"original");
 pass("real browser language and listening preference pages persist and reset account settings");
 await menuPage("Sécurité");
 await hp.getByRole("heading",{name:"Confidentialité et droits sur les données",exact:true}).waitFor();
 await hp.getByText(/Pour demander accès, rectification ou effacement/).waitFor();
 await hp.getByText(/Les documents déjà téléchargés ne peuvent pas être rappelés/).waitFor();
 await hp.getByText("Le Web ne peut pas bloquer les captures système.",{exact:true}).waitFor();
 pass("B6 real authenticated privacy rights and truthful security notices");
 await menuPage("Livechat et support");
 await hp.getByLabel("Sujet",{exact:true}).fill("Replay support browser");
  await hp.getByLabel("Catégorie",{exact:true}).selectOption("privacy_access");
 await hp.getByLabel("Description du problème",{exact:true}).fill("Synthetic browser issue");
 await hp.getByRole("button",{name:"Envoyer la demande",exact:true}).click();
 await hp.getByRole("heading",{name:"Replay support browser",exact:true}).waitFor({timeout:20000});
 const browserSupportHost=periodicHost;
 const browserSupportList=await sk(browserSupportHost.access_token,"list");
 const browserSupportTicket=browserSupportList.items.find(x=>x.subject==="Replay support browser");assert.ok(browserSupportTicket);assert.equal(browserSupportTicket.category,"privacy_access");assert.equal((await identityRequest(gs.access_token,"support-read",{ticket_id:browserSupportTicket.id})).status,403);
 const browserAgent=await login(sa);
 assert.equal((await sr(browserAgent.access_token,"claim",{ticket_id:browserSupportTicket.id})).status,403,"ordinary agent must not claim a privacy case");
 assert.ok(!(await sk(browserAgent.access_token,"queue")).items.some(x=>x.id===browserSupportTicket.id),"privacy case must not appear in ordinary agent queue");
 await rest("wm_privacy_reviewers",{account_id:sa.id,workspace_id:w,enabled:true});
 const privacyQueue=(await sk(browserAgent.access_token,"queue")).items.find(x=>x.id===browserSupportTicket.id);assert.ok(privacyQueue);assert.equal(privacyQueue.subject,null,"unassigned queue subject remains private");
 await sk(browserAgent.access_token,"claim",{ticket_id:browserSupportTicket.id});
 const review={ticket_id:browserSupportTicket.id,event_id:randomUUID(),decision:"needs_information"};
 assert.equal((await sr(browserSupportHost.access_token,"privacy-review",review)).status,403,"requester cannot perform privacy review");
 assert.equal((await sk(browserAgent.access_token,"privacy-review",review)).recorded,true);
 assert.equal((await sk(browserAgent.access_token,"privacy-review",review)).recorded,true);
 const history=(await sk(browserSupportHost.access_token,"read",{ticket_id:browserSupportTicket.id})).privacy_history;
 assert.equal(history.filter(e=>e.id===review.event_id&&e.decision===review.decision).length,1,"review retry must not duplicate history");
 await sk(browserAgent.access_token,"reply",{ticket_id:browserSupportTicket.id,message_id:randomUUID(),body:"Synthetic agent browser answer"});
 await hp.getByText("Synthetic agent browser answer",{exact:true}).waitFor({timeout:20000});
 const requesterBody="Synthetic requester acknowledgement";
 await hp.getByLabel("Votre message",{exact:true}).fill(requesterBody);
 // Observe the actual mutation and its exact id, not merely a matching UI string.
 const [replyResponse]=await Promise.all([
  hp.waitForResponse(response=>{
   if(!response.url().endsWith("/widemeet-auth/identity")||response.request().method()!=="POST")return false;
   const payload=response.request().postDataJSON();
   return payload?.action==="support-reply"&&payload?.data?.ticket_id===browserSupportTicket.id&&payload?.data?.body===requesterBody;
  },{timeout:20000}),
  hp.getByRole("button",{name:"Envoyer",exact:true}).click()
 ]);
 assert.equal(replyResponse.status(),200,"support reply must be acknowledged by Edge");
 assert.equal((await replyResponse.json()).sent,true,"support reply must be committed");
 const requesterMessageId=replyResponse.request().postDataJSON().data.message_id;
 assert.match(requesterMessageId,/^[0-9a-f-]{36}$/i);
 await hp.locator("article").getByText(requesterBody,{exact:true}).waitFor({timeout:20000});
 // Read only (never retry the mutation). Retain exact cardinality, identity and author checks.
 const supportReadDeadline=Date.now()+5000;
 let agentRead;
 do{
  agentRead=await sk(browserAgent.access_token,"read",{ticket_id:browserSupportTicket.id});
  if(agentRead.messages.some(m=>m.id===requesterMessageId))break;
  await wait(100);
 }while(Date.now()<supportReadDeadline);
 assert.equal(agentRead.id,browserSupportTicket.id);
 assert.equal(agentRead.messages.length,3,"support reply must persist exactly once");
 assert.equal(agentRead.messages.filter(m=>m.id===requesterMessageId&&m.body===requesterBody&&m.author_kind==="requester").length,1,"agent must read the exact committed requester reply");
 hp.once("dialog",d=>d.accept());await hp.getByRole("button",{name:"Clôturer",exact:true}).click();
 await hp.getByText("Clôturée",{exact:true}).waitFor();
 await hp.getByLabel("Note sur 5",{exact:true}).selectOption("4");
 await hp.getByRole("button",{name:"Envoyer mon avis",exact:true}).click();
 await hp.getByText("Note enregistrée : 4/5",{exact:true}).waitFor();
 assert.equal((await sk(browserSupportHost.access_token,"read",{ticket_id:browserSupportTicket.id})).feedback,4);
 pass("B5 real browser requester feedback persisted on closed ticket");
 await hp.waitForFunction(()=>[...document.querySelectorAll("button")].some(x=>x.textContent==="Retour aux demandes"&&!x.disabled));
 await hp.getByRole("button",{name:"Retour aux demandes",exact:true}).click();
 const ticketRow=hp.getByText(/Replay support browser · Clôturée/);
 await ticketRow.waitFor({timeout:20000});
 await hp.getByLabel("État des demandes",{exact:true}).selectOption("open");await ticketRow.waitFor({state:"hidden"});
 await hp.getByLabel("État des demandes",{exact:true}).selectOption("closed");await ticketRow.waitFor();
 await hp.getByLabel("Catégorie des demandes",{exact:true}).selectOption("meeting");await ticketRow.waitFor({state:"hidden"});
 await hp.getByLabel("Catégorie des demandes",{exact:true}).selectOption("privacy_access");await ticketRow.waitFor();
 await hp.getByLabel("Rechercher une demande",{exact:true}).fill("no-match-"+randomUUID());await ticketRow.waitFor({state:"hidden"});
 await hp.getByRole("button",{name:"Réinitialiser les filtres",exact:true}).click();await ticketRow.waitFor();
 assert.equal(await hp.getByLabel("État des demandes",{exact:true}).inputValue(),"all");assert.equal(await hp.getByLabel("Catégorie des demandes",{exact:true}).inputValue(),"all");assert.equal(await hp.getByLabel("Rechercher une demande",{exact:true}).inputValue(),"");
 assert.equal((await sk(browserSupportHost.access_token,"read",{ticket_id:browserSupportTicket.id})).feedback,4,"list filters must not alter saved rating");
 pass("B5 real browser support status/category/search/reset independently of persisted satisfaction; privacy reviewer scope, masked queue and idempotent review");
 pass("real browser support intake, agent claim/reply, automatic refresh, requester message and closure");

 // Exercise the external invitation deep link through real GoTrue, Edge and Chromium.
 const deepGuest=await fixture(other,"staff");
 // Reuse the fresh, separate-installation host session already used by the support API.
 // Extra fixture logins exhaust the real per-identifier rate limit; do not weaken it.
 const deepHost=browserSupportHost,deepRoomId=randomUUID(),deepToken=randomBytes(32).toString("hex"),deepInviteId=randomUUID();
 const deepRoom=await ok(room+"/create",{room_id:deepRoomId,title:"Replay invitation link",description:"Isolated",scheduled_ms:Date.now(),duration_minutes:30,invitees:[]},deepHost.access_token);
 await ok(room+"/command",{room_id:deepRoomId,request_id:randomUUID(),expected_revision:deepRoom.revision,action:"lobby_config",value:true},deepHost.access_token);
 await ok(room+"/external-invite",{action:"issue",data:{room_id:deepRoomId,invite_id:deepInviteId,login_id:deepGuest.login,token:deepToken}},deepHost.access_token);
 const deepContext=await browser.newContext({ignoreHTTPSErrors:true,locale:"fr-FR"});
 try{
  const dp=await deepContext.newPage();
  let releaseList;const delayedList=new Promise(r=>{releaseList=r});let listArrived=false;
  await dp.route("**/widemeet-room/list",async route=>{if(!listArrived){listArrived=true;await delayedList}await route.continue()});
  await dp.goto("https://127.0.0.1:8443/#invite="+deepToken);
  await dp.getByLabel("Identifiant WideMeet",{exact:true}).fill(deepGuest.login);
  await dp.getByLabel("Mot de passe",{exact:true}).fill(deepGuest.password);
  await dp.getByRole("button",{name:"Se connecter",exact:true}).click();
  const field=dp.getByLabel("Code d’invitation",{exact:true});
  await field.waitFor({timeout:20000});
  assert.equal(await field.inputValue(),deepToken);
  assert.equal(await dp.evaluate(()=>location.hash),"");
  try{const until=Date.now()+10000;while(!listArrived&&Date.now()<until)await wait(50);assert.equal(listArrived,true);assert.equal(await dp.getByRole("button",{name:"Rejoindre",exact:true}).isDisabled(),true)}finally{releaseList()}
  const redeemed=dp.waitForResponse(r=>r.url().endsWith("/widemeet-room/external-invite")&&r.request().method()==="POST");
  await dp.getByRole("button",{name:"Rejoindre",exact:true}).click();
  assert.equal((await redeemed).status(),200);
  await dp.getByRole("heading",{name:"Replay invitation link",exact:true}).waitFor({timeout:20000});
  // A second link while already signed in must reopen the invitation entry, not silently redeem it.
  await dp.evaluate(t=>{location.hash="invite="+t},deepToken);
  await field.waitFor({timeout:20000});assert.equal(await field.inputValue(),deepToken);
  assert.equal(await dp.evaluate(()=>location.hash),"");
  pass("real external invitation URL: manual GoTrue sign-in, exact token, explicit redemption, room access and signed-in hash navigation");
 }finally{await deepContext.close()}


}finally{
 if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));
 for(const child of children)if(child.exitCode===null){child.kill("SIGTERM");await new Promise(r=>child.once("exit",r));}
 await unlink(roomCopy).catch(()=>{});
}
