import test from "node:test";import assert from "node:assert/strict";import {handleBrowserSession} from "../../../apps/web/loyable/src/session-bridge.mjs";
const session={app_code:"loyable",device_id:"d",expires_in:3600,require_password_change:true,access_token:"A".repeat(30),refresh_token:"shortopaque1",account:{member_id:"m",organization_id:"o",role_code:"owner",active_site_ids:[],accepted_legal_documents:[],auth_alias:"hidden@example.invalid"}};
function req(action,body={},headers={}){return new Request("https://loyable.test/session/"+action,{method:"POST",headers:{origin:"https://loyable.test","Content-Type":"application/json",...headers},body:JSON.stringify({app_code:"loyable",action,...body})})}
const cfg={endpoint:"https://auth.example.test/functions/v1/loyable-auth",publicKey:"public-test",fetcher:async(url,o)=>{assert.equal(o.redirect,"error");assert.equal(JSON.parse(o.body).app_code,"loyable");return Response.json(session)}};
test("login strips tokens and alias, sets secure HTTP-only cookies",async()=>{const r=await handleBrowserSession(req("login",{identifier:"LY-1234",password:"fixture",remember_device:true}),cfg);assert.equal(r.status,200);const j=await r.json();assert.equal(j.access_token,undefined);assert.equal(j.refresh_token,undefined);assert.equal(j.account.auth_alias,undefined);const c=r.headers.getSetCookie();assert.equal(c.length,4);assert.ok(c.every(x=>x.includes("HttpOnly")&&x.includes("Secure")&&x.includes("SameSite=Strict")));});
test("cross-origin and foreign app denied before fetch",async()=>{assert.equal((await handleBrowserSession(req("login",{}, {origin:"https://other.test"}),cfg)).status,403);assert.equal((await handleBrowserSession(req("login",{app_code:"naxa-services"}),cfg)).status,400)});
test("refresh without installation binding is denied even with refresh cookie",async()=>{assert.equal((await handleBrowserSession(req("refresh",{}, {cookie:"__Host-ly-remember=no; __Host-ly-refresh=fixture"}),cfg)).status,401)});
test("session-only browser restores after reload without persistent cookies",async()=>{
 const installation="12345678-1234-4234-8234-123456789abc";let calls=0;
 const upstream={...cfg,fetcher:async(_,opts)=>{const body=JSON.parse(opts.body);calls++;assert.equal(body.device.installation_id,installation);if(body.action==="login")assert.equal(body.remember_device,true);if(body.action==="refresh")assert.equal(body.refresh_token,session.refresh_token);return Response.json(session)}};
 const initial=await handleBrowserSession(req("login",{identifier:"LY-1234",password:"fixture",remember_device:false},{cookie:"__Host-ly-device="+installation}),upstream);
 assert.equal(initial.status,200);const cookies=initial.headers.getSetCookie();assert.equal(cookies.length,4);assert.ok(cookies.every(x=>!x.includes("Max-Age")&&x.includes("HttpOnly")&&x.includes("Secure")&&x.includes("SameSite=Strict")));
 const header=cookies.map(x=>x.split(";")[0]).join("; ");const restored=await handleBrowserSession(req("refresh",{},{cookie:header}),upstream);
 assert.equal(restored.status,200);assert.equal((await restored.json()).account.member_id,session.account.member_id);assert.ok(restored.headers.getSetCookie().every(x=>!x.includes("Max-Age")));assert.equal(calls,2);
 assert.equal((await handleBrowserSession(req("refresh"),upstream)).status,401);assert.equal(calls,2);
 const refused=await handleBrowserSession(req("refresh",{},{cookie:header}),{...upstream,fetcher:async()=>new Response(null,{status:401})});assert.equal(refused.status,401);assert.ok(refused.headers.getSetCookie().every(x=>x.includes("Max-Age=0")));
 const unavailable=await handleBrowserSession(req("refresh",{},{cookie:header}),{...upstream,fetcher:async()=>new Response(null,{status:503})});assert.equal(unavailable.status,503);assert.equal(unavailable.headers.getSetCookie().length,0);
});
test("missing gateway config fails closed",async()=>assert.equal((await handleBrowserSession(req("login"),{endpoint:"",publicKey:""})).status,503));

test("review route forwards identifier and strips unexpected fields",async()=>{const r=await handleBrowserSession(req("billing_referral_review",{identifier:"LY-1234"},{cookie:"__Host-ly-access=fixture"}),{...cfg,fetcher:async(_,o)=>{const b=JSON.parse(o.body);assert.equal(b.identifier,"LY-1234");return Response.json({state:"review",reason:"duplicate_name",reward_reviews:[{wave:1,applied:false,secret:"hidden"}],payer:"hidden"})}});assert.equal(r.status,200);assert.deepEqual(await r.json(),{state:"review",reason:"duplicate_name",reward_reviews:[{wave:1,applied:false}]})});

import {verifyMarketChallenge} from "../../../apps/web/loyable/src/market-ai-antibot.mjs";
test("market AI requires genuine challenge before upstream and strips provider token",async()=>{const input={message:"studio",criteria:{},challenge_token:"fixture-challenge"},headers={"cf-connecting-ip":"192.0.2.5"};let forwarded=0;const env={...cfg,marketChallengeRequired:true,marketAiSecret:"fixture-gateway-secret-at-least-32-characters",marketChallengeSecret:"fixture-only",challengeFetcher:async(url,init)=>{assert.equal(url,"https://challenges.cloudflare.com/turnstile/v0/siteverify");assert.equal(JSON.parse(init.body).response,input.challenge_token);return Response.json({success:true,hostname:"loyable.test",action:"loyable_market_ai",challenge_ts:new Date().toISOString()})},fetcher:async(_,init)=>{forwarded++;const b=JSON.parse(init.body);assert.equal(b.input.challenge_token,undefined);assert.equal(b.input.message,"studio");assert.match(b.market_proof.signature,/^[a-f0-9]{64}$/);return Response.json({ok:true,data:{intent:"search",criteria:{},rows:[],remaining:19}})}};
 const blocked=await handleBrowserSession(req("n6_market_ai",{input},headers),{...env,marketChallengeSecret:""});assert.equal(blocked.status,503);assert.equal(forwarded,0);
 const rejected=await handleBrowserSession(req("n6_market_ai",{input},headers),{...env,challengeFetcher:async()=>Response.json({success:false})});assert.equal((await rejected.json()).data.intent,"challenge");assert.equal(forwarded,0);
 const accepted=await handleBrowserSession(req("n6_market_ai",{input},headers),env);assert.equal(accepted.status,200);assert.equal((await accepted.json()).data.remaining,19);assert.equal(forwarded,1);
});
test("market challenge rejects wrong host/action/expiry and unavailable provider",async()=>{const now=Date.now(),base={success:true,hostname:"loyable.test",action:"loyable_market_ai",challenge_ts:new Date(now).toISOString()},opts={secret:"fixture",token:"token",hostname:"loyable.test",now};for(const patch of [{hostname:"foreign.test"},{action:"login"},{challenge_ts:new Date(now-300001).toISOString()},{success:false}])assert.equal(await verifyMarketChallenge({...opts,fetcher:async()=>Response.json({...base,...patch})}),false);assert.equal(await verifyMarketChallenge({...opts,fetcher:async()=>{throw Error("offline")}}),false);assert.equal(await verifyMarketChallenge({...opts,fetcher:async()=>Response.json(base)}),true)});

// Hosted bridge / Edge archive envelope parity; synthetic payload, no real storage or credentials.
test("four authorized backup envelopes reach the server unchanged, with session required",async()=>{
 const headers={cookie:"__Host-ly-access=fixture"};
 for(const operation of ["n6_backup_media_restore","n6_backup_business_preview","n6_backup_business_restore","n6_backup_n4_restore"]){
  const input={fixture:"x".repeat(3*1024*1024+32)};let calls=0;
  const env={...cfg,fetcher:async(_,o)=>{calls++;const j=JSON.parse(o.body);assert.equal(j.operation,operation);assert.equal(j.input.fixture.length,input.fixture.length);return Response.json({ok:true,data:{validated:true}})}};
  assert.equal((await handleBrowserSession(req("property_workspace",{operation,input}),env)).status,401);assert.equal(calls,0);
  assert.equal((await handleBrowserSession(req("property_workspace",{operation,input},headers),env)).status,200);assert.equal(calls,1);
 }
});
test("oversized archive or non-archive is denied without upstream request",async()=>{
 const headers={cookie:"__Host-ly-access=fixture"};const env={...cfg,fetcher:async()=>{assert.fail("unexpected upstream")}};
 for(const [operation,n] of [["n6_backup_n4_restore",7*1024*1024],["contract_put",3*1024*1024],["n6_notification_list",8192]]){
  assert.equal((await handleBrowserSession(req("property_workspace",{operation,input:{fixture:"x".repeat(n)}},headers),env)).status,400);
 }
});

// Simulate an older Workers runtime that rejects RequestInit.cache before sending the POST.
test("Pages relay works without cache compatibility flag and preserves no-store",async()=>{
 let calls=0;
 const res=await handleBrowserSession(req("n5_marketplace_public",{input:{limit:1}}),{...cfg,fetcher:async(url,init)=>{
  if("cache" in init)throw TypeError("The cache field on RequestInitializerDict is not implemented in fetch");
  calls++;assert.equal(init.method,"POST");assert.equal(init.redirect,"error");assert.equal(init.headers["Cache-Control"],"no-store");assert.equal(init.headers.Authorization,"Bearer public-test");assert.equal(init.headers.apikey,"public-test");
  return Response.json({ok:true,data:{rows:[],has_more:false}});
 }});
 assert.equal(calls,1);assert.equal(res.status,200);assert.equal(res.headers.get("Cache-Control"),"no-store");assert.deepEqual((await res.json()).data.rows,[]);
});
test("publishable key is apikey only for public calls; private calls keep session JWT",async()=>{
 const key="sb_publishable_fixture",seen=[];
 const env={...cfg,publicKey:key,fetcher:async(_,init)=>{seen.push(init.headers);return Response.json({ok:true,data:{rows:[]}})}};
 assert.equal((await handleBrowserSession(req("n5_marketplace_public",{input:{limit:1}}),env)).status,200);
 assert.equal((await handleBrowserSession(req("property_workspace",{operation:"list",input:{}},{cookie:"__Host-ly-access=fixture-session"}),env)).status,200);
 assert.equal(seen[0].apikey,key);assert.equal(seen[0].Authorization,undefined);assert.equal(seen[1].Authorization,"Bearer fixture-session");
});
test("diagnostics classify failure without credentials or response body",async()=>{
 const events=[],diagnostic=(...args)=>events.push(args);const request=()=>req("n5_marketplace_public",{input:{limit:1}});
 assert.equal((await handleBrowserSession(request(),{...cfg,endpoint:"",diagnostic})).status,503);
 assert.equal((await handleBrowserSession(request(),{...cfg,diagnostic,fetcher:async()=>{throw Error("private fixture")}})).status,503);
 assert.equal((await handleBrowserSession(request(),{...cfg,diagnostic,fetcher:async()=>new Response("private fixture",{status:502})})).status,503);
 assert.equal((await handleBrowserSession(request(),{...cfg,diagnostic,fetcher:async()=>new Response("private fixture",{status:200})})).status,503);
 assert.deepEqual(events,[["config",undefined],["upstream_fetch",undefined],["upstream_status",502],["upstream_response",undefined]]);
});
test("Turnstile uses portable POST and no-store header",async()=>{
 const now=Date.now();assert.equal(await verifyMarketChallenge({secret:"fixture",token:"fixture",hostname:"loyable.test",now,fetcher:async(_,init)=>{if("cache" in init)throw Error("unsupported");assert.equal(init.headers["Cache-Control"],"no-store");assert.equal(init.redirect,"error");return Response.json({success:true,hostname:"loyable.test",action:"loyable_market_ai",challenge_ts:new Date(now).toISOString()})}}),true);
});

import {handlePagesSession,relayRevision,pagesNoRedirectFetch} from "../../../apps/web/loyable/src/pages-session.mjs";
const productionEndpoint="https://idupfjbkwjcavyisxteo.supabase.co/functions/v1/loyable-auth";
const productionConfig={LOYABLE_AUTH_URL:productionEndpoint,LOYABLE_PUBLIC_KEY:"sb_publishable_fixture"};
test("actual Pages handler validates binding and marks deployment without caching or exposing keys",async()=>{
 const publicRequest=()=>req("n5_marketplace_public",{input:{limit:1}});
 const config={...productionConfig,LOYABLE_AUTH_URL:" "+productionEndpoint+"/ ",LOYABLE_PUBLIC_KEY:" sb_publishable_fixture "};
 let called=0;const res=await handlePagesSession(publicRequest(),config,{fetcher:async(url,init)=>{
  called++;assert.equal(String(url),productionEndpoint);assert.equal(init.headers.apikey,"sb_publishable_fixture");
  assert.equal(init.headers.Authorization,undefined);assert.equal(init.headers["Cache-Control"],"no-store");
  if(init.redirect==="error")throw new TypeError("Invalid redirect value");
  assert.equal(init.redirect,"manual");assert.ok(!("cache" in init));return Response.json({ok:true,data:{rows:[]}});
 }});
 assert.equal(called,1);assert.equal(res.status,200);assert.equal(res.headers.get("X-Loyable-Relay-Revision"),relayRevision);assert.equal(res.headers.get("Cache-Control"),"no-store");assert.ok(!JSON.stringify(await res.json()).includes("sb_publishable"));
});
test("Pages rejects wrong project, secret role and missing bindings before fetch",async()=>{
 const fakeJwt=claims=>"e30."+Buffer.from(JSON.stringify(claims)).toString("base64url")+".fixture";
 const invalid=[{...productionConfig,LOYABLE_AUTH_URL:"https://other.supabase.co/functions/v1/loyable-auth"},{...productionConfig,LOYABLE_PUBLIC_KEY:"sb_secret_fixture"},{...productionConfig,LOYABLE_PUBLIC_KEY:fakeJwt({role:"service_role",ref:"idupfjbkwjcavyisxteo"})},{...productionConfig,LOYABLE_PUBLIC_KEY:fakeJwt({role:"anon",ref:"wrong-project"})},{}];
 for(const env of invalid){let called=0;const res=await handlePagesSession(req("n5_marketplace_public",{input:{limit:1}}),env,{diagnostic:()=>{},fetcher:async()=>{called++;throw Error("unexpected request")}});assert.equal(called,0);assert.equal(res.status,503);assert.equal(res.headers.get("X-Loyable-Relay-Revision"),relayRevision);}
});
test("Pages keeps legacy anon and private session semantics",async()=>{
 const key="e30."+Buffer.from(JSON.stringify({role:"anon",ref:"idupfjbkwjcavyisxteo"})).toString("base64url")+".fixture";
 const seen=[];const opts={fetcher:async(_,init)=>{seen.push(init.headers);return Response.json({ok:true,data:{rows:[]}})}};
 const env={...productionConfig,LOYABLE_PUBLIC_KEY:key};
 assert.equal((await handlePagesSession(req("n5_marketplace_public",{input:{limit:1}}),env,opts)).status,200);
 assert.equal((await handlePagesSession(req("property_workspace",{operation:"list",input:{}}),env,opts)).status,401);
 assert.equal((await handlePagesSession(req("property_workspace",{operation:"list",input:{}},{cookie:"__Host-ly-access=fixture-session"}),env,opts)).status,200);
 assert.equal((await handlePagesSession(req("n5_marketplace_public",{input:{limit:1}},{origin:"https://other.test"}),env,opts)).status,403);
 assert.equal(seen.length,2);assert.equal(seen[0].Authorization,"Bearer "+key);assert.equal(seen[1].Authorization,"Bearer fixture-session");
});

test("Pages portable fetch fails closed on all redirect responses, with no second request",async()=>{
 for(const status of [301,302,303,307,308]){
  let calls=0;const events=[];
  const res=await handlePagesSession(req("n5_marketplace_public",{input:{limit:1}}),productionConfig,{diagnostic:(...x)=>events.push(x),fetcher:async(url,init)=>{calls++;assert.equal(String(url),productionEndpoint);assert.equal(init.redirect,"manual");return new Response(null,{status,headers:{Location:"https://other.test/never-forward"}})}});
  assert.equal(calls,1);assert.equal(res.status,503);assert.equal(res.headers.get("X-Loyable-Relay-Revision"),relayRevision);assert.deepEqual(events,[["upstream_fetch",undefined]]);
 }
});
test("portable transport refuses opaque redirects and preserves successful response",async()=>{
 const opts={method:"POST",redirect:"error",headers:{"Content-Type":"application/json"},body:"{}"};
 await assert.rejects(pagesNoRedirectFetch(productionEndpoint,opts,async(_,init)=>{assert.equal(init.redirect,"manual");return {type:"opaqueredirect",status:0}}),TypeError);
 const ok=await pagesNoRedirectFetch(productionEndpoint,opts,async(_,init)=>{assert.equal(init.redirect,"manual");return Response.json({ok:true})});assert.deepEqual(await ok.json(),{ok:true});
});

import {handlePagesRecording} from "../../../apps/web/loyable/src/pages-recording.mjs";
test("recording stream keeps authentication, no-cache and refuses upstream redirects",async()=>{
 const id="dbfae2ec-79cd-4d6f-9230-c67a2c6b2571",token="a".repeat(64),req=(headers={})=>new Request("https://loyable.test/recording/"+id,{headers:{Authorization:"Bearer "+token,...headers}});
 let calls=0;const res=await handlePagesRecording(req(),productionConfig,id,{fetcher:async(url,init)=>{calls++;assert.equal(url,productionEndpoint+"/recording/read/"+id);assert.equal(init.redirect,"manual");assert.equal(init.cache,"no-store");assert.equal(init.headers.Authorization,"Bearer "+token);return new Response("fixture media")}});
 assert.equal(res.status,200);assert.equal(res.headers.get("Cache-Control"),"private, no-store");assert.equal(await res.text(),"fixture media");assert.equal(calls,1);
 const redirected=await handlePagesRecording(req(),productionConfig,id,{fetcher:async()=>{calls++;return new Response(null,{status:307,headers:{Location:"https://other.test/never"}})}});assert.equal(redirected.status,503);assert.equal(calls,2);
 const blocked={fetcher:async()=>{assert.fail("no upstream")}};
 assert.equal((await handlePagesRecording(req({"sec-fetch-site":"cross-site"}),productionConfig,id,blocked)).status,403);
 assert.equal((await handlePagesRecording(req({Authorization:""}),productionConfig,id,blocked)).status,403);
 assert.equal((await handlePagesRecording(req(),{...productionConfig,LOYABLE_AUTH_URL:"https://other.test"},id,blocked)).status,503);
});


import {meterEstimate,chargeBalance,investmentEstimate,draftFields,volumeEstimate} from "../../../apps/web/loyable/src/property-tools.mjs";
test("meter exact decimal, negative index and absent value",()=>{assert.deepEqual(meterEstimate("10,125","12.625",200),{consumption:2.5,estimate:500});assert.throws(()=>meterEstimate("5","4",200));assert.throws(()=>meterEstimate("","5",200));});
test("charge balance signed, invalid amounts rejected",()=>{assert.equal(chargeBalance(12000,15000),-3000);assert.equal(chargeBalance(15000,12000),3000);assert.throws(()=>chargeBalance(-1,0));});
test("annual estimate distinguishes gross and net",()=>{assert.deepEqual(investmentEstimate({capital:10000000,monthlyRent:100000,units:2,occupancy:90,annualExpenses:360000}),{gross:2160000,net:1800000,grossYield:21.6,netYield:18});assert.throws(()=>investmentEstimate({capital:0,monthlyRent:100,units:1,occupancy:90,annualExpenses:0}));});
test("draft uses matching lease, unit, tenant/site only",()=>{const data={units:[{id:"u",site_id:"s",label:"A"}],memberships:[{id:"m",site_id:"s",name:"Tenant"}],leases:[{id:"l",unit_id:"u",membership_id:"m",starts_on:"2026-01-01",ends_on:"2026-12-31",monthly_rent:50000}]};assert.equal(draftFields(data,"l","Owner").tenant,"Tenant");assert.equal(draftFields(data,"missing","Owner"),null);assert.equal(draftFields({...data,memberships:[{...data.memberships[0],site_id:"other"}]},"l","Owner"),null);});

test("marginal tier proposal never creates cliff",()=>{assert.deepEqual(volumeEstimate(51,"access"),{current:25500,proposed:21300});assert.deepEqual(volumeEstimate(10,"premium"),{current:10000,proposed:10000});for(const tier of ["access","premium"])for(let n=2;n<=100;n++)assert.ok(volumeEstimate(n,tier).proposed>volumeEstimate(n-1,tier).proposed);assert.throws(()=>volumeEstimate(1,"unknown"));});

// Approved marginal prices in the existing browser bridge recipe; not an authorization decision.
import {billingAmount,billingVersion} from "../../../apps/web/loyable/src/billing-catalogue.mjs";
for(const [n,amount] of [[1,500],[5,2500],[6,2900],[20,8500],[21,8800],[50,17500],[51,17750],[100,30000],[200,55000]]){assert.equal(billingAmount("access",n),amount);assert.equal(billingAmount("premium",n,"annual"),amount*20)}
assert.equal(billingAmount("legacy",6),6000);assert.equal(billingAmount("free",1),null);assert.equal(billingVersion("access"),"marginal-v1");

// A real business refusal is not an infrastructure outage; never expose upstream data.
test("scoped property and tenant conflicts preserve 409 without leaking response data",async()=>{
 const headers={cookie:"__Host-ly-access=fixture-session"};
 for(const [action,input] of [["property_workspace",{operation:"create_unit",input:{label:"quota fixture"}}],["tenant_create",{display_name:"quota fixture",site_id:"fixture"}]]){
  for(const [status,expected] of [[409,409],[401,401],[403,401],[429,429],[502,503],[503,503]]){
   const response=await handleBrowserSession(req(action,input,headers),{...cfg,fetcher:async()=>Response.json({error:"private fixture",debug:"never expose"},{status})});
   assert.equal(response.status,expected);assert.deepEqual(await response.json(),{message:"Demande non aboutie."});assert.equal(response.headers.get("Cache-Control"),"no-store");
  }
  let called=0;const response=await handleBrowserSession(req(action,input),{...cfg,fetcher:async()=>{called++;return new Response(null,{status:409})}});assert.equal(response.status,401);assert.equal(called,0);
 }
 const login=await handleBrowserSession(req("login",{identifier:"LY-1234",password:"fixture"}),{...cfg,fetcher:async()=>new Response(null,{status:409})});assert.equal(login.status,503);
});
