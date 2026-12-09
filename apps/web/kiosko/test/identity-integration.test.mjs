import test from 'node:test';import assert from 'node:assert/strict';import {webcrypto} from 'node:crypto';
import {createKioskoIdentityIntegration} from '../../../../supabase/functions/kiosko-identity-v2/integration.mjs';
import {createKioskoIdentityHandler} from '../../../../supabase/functions/kiosko-identity-v2/http-handler.mjs';
const u=n=>'11111111-1111-4111-8111-'+String(n).padStart(12,'0'),actor={id:u(1),session:u(2)},p={requestId:u(3),userId:u(4),organizationId:u(5),familyName:'Démo'},appId=u(6),operation=u(7),email='kiosko-'+p.requestId.replaceAll('-','')+'@accounts.kiosko.invalid',origin='https://kiosko.example.invalid';
const context={trusted:true};const token='eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJmaXh0dXJlIn0.synthetic';
function fixture({badProof=false,allow=true}={}){
 let state='pending',metadata={kiosko_internal:true,must_change_password:true,control_client_request:p.requestId,active_app_id:appId},revoked=false,issued=false;const calls=[];
 const user=()=>({id:p.userId,email,email_confirmed_at:'2026-12-09T00:00:00Z',app_metadata:{...metadata}});
 const q=async(sql,args)=>{calls.push(sql);let value;const name=/identity_([a-z_]+)\(/.exec(sql)?.[1];switch(name){
 case 'register':value=true;break;case 'issuer':value=true;break;
 case 'prepare':value={app:'kiosko',provision_id:p.requestId,user_id:p.userId,organization_id:p.organizationId,activation_state:'pending',identifier:'KS-DEMO'};break;
 case 'issue':issued=true;state='issued';value=true;break;
 case 'take_source':value=allow;break;case 'exchange':value=state==='issued';if(value)state='setup';break;
 case 'reserve':value=state==='setup'?{ok:true,app:'kiosko',operation,userId:p.userId,organizationId:p.organizationId,identifier:'KS-NEW'}:null;if(value)state='rotating';break;
 case 'rotation_context':value={app:'kiosko',operation,userId:p.userId,organizationId:p.organizationId,requestId:p.requestId,identifier:'KS-NEW',email,appId};break;
 case 'finish':value=revoked&&metadata.must_change_password===false;if(value)state='complete';break;
 case 'review':state='review';value=true;break;
 case 'login_context':value=state==='complete'&&args[0]==='KS-NEW'?{app:'kiosko',userId:p.userId,organizationId:p.organizationId,identifier:'KS-NEW',email,appId}:null;break;
 default:throw Error(name)}return [{value}]};
 const fetcher=async(url,opt)=>{const path=new URL(url).pathname;if(path.includes('/admin/users/')){assert.equal(opt.headers.apikey,'server-fixture');if(opt.method==='PUT')metadata=JSON.parse(opt.body).app_metadata;return Response.json(user())}
 assert.equal(opt.headers.apikey,'public-fixture');if(path.endsWith('/token'))return Response.json({access_token:token,user:badProof?{...user(),id:u(99)}:user()});if(path.endsWith('/logout')){revoked=true;return new Response(null,{status:204})}if(path.endsWith('/kiosko_gateway'))return Response.json({app_code:'kiosko',actor:p.userId,app_id:appId,sites:[],billing_orgs:[]});throw Error(path)};
 const integration=createKioskoIdentityIntegration({issuerQuery:q,activatorQuery:q,auth:{origin:'https://auth.example.invalid',anon:'public-fixture',service:'server-fixture',fetcher},resolveTrustedSource:x=>x.trusted?'fixture-network':null,passwordAllowed:async()=>true,key:new Uint8Array(32).fill(9),crypto:webcrypto});return {integration,get:()=>({state,issued,revoked,calls})}
}
const request=b=>new Request(origin+'/identity',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(b)});
test('central handoff to HTTP activation and personal login, no token until proof',async()=>{const f=fixture(),h=createKioskoIdentityHandler({integration:f.integration,origins:[origin]});const issued=await f.integration.provision(actor,p);assert.equal(issued.identifier,'KS-DEMO');const begin=await (await h(request({action:'begin',identifier:issued.identifier,code:issued.code}),context)).json();assert.equal(begin.ok,true);assert.equal(begin.access_token,undefined);const done=await (await h(request({action:'complete',ticket:begin.ticket,fields:{identifier:'KS-NEW',password:'abcdefgh',confirmation:'abcdefgh'}}),context)).json();assert.equal(done.ok,true);assert.equal(f.get().state,'complete');assert.equal(f.get().revoked,true);const login=await (await h(request({action:'login',identifier:'KS-NEW',password:'abcdefgh'}),context)).json();assert.equal(login.access_token,token);assert.equal(login.refresh_token,undefined);assert.equal((await h(request({action:'provision',...p}),context)).status,400)});
test('mismatched native proof leads to review, never login',async()=>{const f=fixture({badProof:true});const issued=await f.integration.provision(actor,p),b=await f.integration.begin(issued.identifier,issued.code,context);assert.equal((await f.integration.complete(b.ticket,{identifier:'KS-NEW',password:'abcdefgh',confirmation:'abcdefgh'},context)).error,'ACTIVATION_REVIEW_REQUIRED');assert.equal(f.get().state,'review');await assert.rejects(f.integration.login('KS-NEW','abcdefgh',context))});
test('trusted source missing or limited denies operations',async()=>{const f=fixture({allow:false});await assert.rejects(f.integration.login('KS-NEW','abcdefgh',context));assert.equal((await f.integration.begin('KS-DEMO','123456',context)).ok,false);assert.equal((await f.integration.complete('a'.repeat(64),{},context)).ok,false)});
