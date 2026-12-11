import assert from "node:assert/strict";
import {handleMarketContact} from "../../../apps/web/loyable/src/market-contact-server.mjs";
const origin="https://review.example.test",now=Date.parse("2026-12-02T12:00:00Z"),env={LOYABLE_CONTACT_CF_ACCOUNT_ID:"a".repeat(32),LOYABLE_CONTACT_CF_EMAIL_TOKEN:"b".repeat(32),LOYABLE_CONTACT_FROM:"contact@naxa.cm",LOYABLE_MARKET_AI_TURNSTILE_SECRET:"fixture-only"},body={name:"Synthetic Visitor",email:"visitor@example.test",phone:"",reason:19,message:"Synthetic test",challenge_token:"fixture"};
const make=(patch={},headers={},method="POST")=>new Request(origin+"/market-contact",{method,headers:{origin,"content-type":"application/json",...headers},body:JSON.stringify({...body,...patch})});
let calls=[];const fake=(challenge={},email={})=>async(url,init)=>{assert.equal(init.redirect,"manual");calls.push({url,body:JSON.parse(init.body)});return Response.json(url.includes("siteverify")?{success:true,hostname:"review.example.test",action:"loyable_market_contact",challenge_ts:new Date(now).toISOString(),...challenge}:{success:true,result:{message_id:"fixture-id",delivered:["support@naxa.cm"],queued:[]},...email})};
let r=await handleMarketContact(make(),{},fake(),now);assert.equal(r.status,503);assert.equal(calls.length,0);
r=await handleMarketContact(make({}, {origin:"https://foreign.example"}),env,fake(),now);assert.equal(r.status,403);assert.equal(calls.length,0);
r=await handleMarketContact(make({reason:99}),env,fake(),now);assert.equal(r.status,400);assert.equal(calls.length,0);
r=await handleMarketContact(make({to:"attacker@example.test"}),env,fake(),now);assert.equal(r.status,400);
r=await handleMarketContact(make({email:"a@b.test\r\nBcc: x@y.test"}),env,fake(),now);assert.equal(r.status,400);
r=await handleMarketContact(make(),env,fake({action:"loyable_market_ai"}),now);assert.equal(r.status,403);assert.equal(calls.length,1);calls=[];
r=await handleMarketContact(make(),env,fake({hostname:"wrong.test"}),now);assert.equal(r.status,403);assert.equal(calls.length,1);calls=[];
r=await handleMarketContact(make(),env,fake({challenge_ts:new Date(now-301000).toISOString()}),now);assert.equal(r.status,403);assert.equal(calls.length,1);calls=[];
r=await handleMarketContact(make(),env,fake({}, {success:false}),now);assert.equal(r.status,502);assert.equal((await r.json()).accepted,false);calls=[];
r=await handleMarketContact(make(),env,fake({}, {result:{message_id:"fixture-id",permanent_bounces:["support@naxa.cm"]}}),now);assert.equal(r.status,502);calls=[];
r=await handleMarketContact(make(),env,fake(),now);assert.equal(r.status,202);assert.equal((await r.json()).accepted,true);assert.equal(calls.length,2);assert.equal(calls[1].body.to,"support@naxa.cm");assert.equal(calls[1].body.from,"contact@naxa.cm");assert.ok(!JSON.stringify(calls[1].body).includes("fixture-only"));calls=[];
r=await handleMarketContact(make({message:"é".repeat(7000)}),env,fake(),now);assert.equal(r.status,413);assert.equal(calls.length,0);
r=await handleMarketContact(make(),env,async()=>{calls.push("challenge");return new Response(null,{status:302,headers:{location:"https://foreign.example"}})},now);assert.equal(r.status,502);assert.equal(calls.length,1);calls=[];
r=await handleMarketContact(make(),env,async(url,init)=>{assert.equal(init.redirect,"manual");if(url.includes("siteverify"))return fake()(url,init);calls.push("email");return new Response(null,{status:307,headers:{location:"https://foreign.example"}})},now);assert.equal(r.status,502);assert.equal(calls.length,2);calls=[];
r=await handleMarketContact(make(),env,fake({}, {result:{message_id:"fixture-id",delivered:["support@naxa.cm"],suppressed_recipients:["support@naxa.cm"]}}),now);assert.equal(r.status,502);calls=[];
r=await handleMarketContact(make(),env,fake({}, {result:{message_id:"fixture-id",delivered:[],queued:["support@naxa.cm"]}}),now);assert.equal(r.status,202);calls=[];
r=await handleMarketContact(make({reason:18}),env,fake({}, {result:{message_id:"fixture-id",delivered:["contact@naxa.cm"]}}),now);assert.equal(r.status,202);assert.equal(calls[1].body.to,"contact@naxa.cm");calls=[];
console.log("CONTACT CONTRACT: 17 synthetic scenarios passed; no real email sent");
const zenv={LOYABLE_CONTACT_PROVIDER:"zoho",LOYABLE_CONTACT_ZOHO_REGION:"US",LOYABLE_CONTACT_ZOHO_ACCOUNT_ID:"12345678901234567",LOYABLE_CONTACT_ZOHO_CLIENT_ID:"fixture-client-id",LOYABLE_CONTACT_ZOHO_CLIENT_SECRET:"fixture-client-secret",LOYABLE_CONTACT_ZOHO_REFRESH_TOKEN:"fixture-refresh-token-12345",LOYABLE_CONTACT_FROM:env.LOYABLE_CONTACT_FROM,LOYABLE_MARKET_AI_TURNSTILE_SECRET:env.LOYABLE_MARKET_AI_TURNSTILE_SECRET};
let zcalls=[];
function zfake({tokenPatch={},sendPatch={},region="US",redirectAt="",sendStatus=200}={}){
 const host=region==="EU"?"eu":"com";
 return async(url,init)=>{
  assert.equal(init.redirect,"manual");zcalls.push(url);
  if(url.includes("siteverify"))return Response.json({success:true,hostname:"review.example.test",action:"loyable_market_contact",challenge_ts:new Date(now).toISOString()});
  if(url.includes("/oauth/v2/token")){assert.equal(url,"https://accounts.zoho."+host+"/oauth/v2/token");assert.equal(new URLSearchParams(init.body).get("grant_type"),"refresh_token");assert.equal(new URLSearchParams(init.body).get("refresh_token"),zenv.LOYABLE_CONTACT_ZOHO_REFRESH_TOKEN);if(redirectAt==="token")return new Response(null,{status:307,headers:{location:"https://foreign.example"}});return Response.json({access_token:"fixture-access-token-12345",expires_in:3600,...tokenPatch})}
  assert.equal(url,"https://mail.zoho."+host+"/api/accounts/"+zenv.LOYABLE_CONTACT_ZOHO_ACCOUNT_ID+"/messages");assert.equal(init.headers.Authorization,"Zoho-oauthtoken fixture-access-token-12345");const payload=JSON.parse(init.body);assert.equal(payload.mailFormat,"plaintext");assert.equal(payload.fromAddress,"contact@naxa.cm");assert.ok(payload.content.includes("visitor@example.test"));assert.ok(!payload.content.includes("fixture-refresh-token"));
  if(redirectAt==="send")return new Response(null,{status:307,headers:{location:"https://foreign.example"}});
  return Response.json({status:{code:200},data:{messageId:"fixture-message-id",fromAddress:payload.fromAddress,toAddress:payload.toAddress},...sendPatch},{status:sendStatus})
 }
}
r=await handleMarketContact(make(),{...zenv,LOYABLE_CONTACT_ZOHO_REGION:"https://foreign.example"},zfake(),now);assert.equal(r.status,503);assert.equal(zcalls.length,0);
r=await handleMarketContact(make(),{...zenv,LOYABLE_CONTACT_ZOHO_REFRESH_TOKEN:""},zfake(),now);assert.equal(r.status,503);assert.equal(zcalls.length,0);
const shared=zfake();r=await handleMarketContact(make(),zenv,shared,now);assert.equal(r.status,202);assert.equal(zcalls.length,3);r=await handleMarketContact(make({reason:18}),zenv,shared,now+1000);assert.equal(r.status,202);assert.equal(zcalls.filter(x=>x.includes("/oauth/v2/token")).length,1);zcalls=[];
r=await handleMarketContact(make(),{...zenv,LOYABLE_CONTACT_ZOHO_REGION:"EU"},zfake({region:"EU"}),now);assert.equal(r.status,202);assert.equal(zcalls.length,3);zcalls=[];
r=await handleMarketContact(make(),zenv,zfake({tokenPatch:{error:"invalid_grant"}}),now);assert.equal(r.status,502);assert.equal(zcalls.length,2);zcalls=[];
r=await handleMarketContact(make(),zenv,zfake({sendPatch:{status:{code:500}}}),now);assert.equal(r.status,502);assert.equal(zcalls.length,3);zcalls=[];
r=await handleMarketContact(make(),zenv,zfake({sendPatch:{data:{messageId:"fixture-message-id",fromAddress:"contact@naxa.cm",toAddress:"wrong@example.test"}}}),now);assert.equal(r.status,502);zcalls=[];
r=await handleMarketContact(make(),zenv,zfake({sendStatus:429}),now);assert.equal(r.status,429);zcalls=[];
r=await handleMarketContact(make(),zenv,zfake({redirectAt:"token"}),now);assert.equal(r.status,502);assert.equal(zcalls.length,2);zcalls=[];
r=await handleMarketContact(make(),zenv,zfake({redirectAt:"send"}),now);assert.equal(r.status,502);assert.equal(zcalls.length,3);zcalls=[];
console.log("ZOHO CONTACT CONTRACT: 11 synthetic scenarios passed; no real email sent");
