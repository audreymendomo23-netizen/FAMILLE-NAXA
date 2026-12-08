// Disposable local GoTrue + native PostgreSQL lifecycle; no production gateway.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {webcrypto,createHmac,createHash,randomUUID,randomBytes} from 'node:crypto';
import {createGrilladV2HttpGateway} from './grillad-v2-http-gateway.mjs';
import {createGrilladV2Lifecycle} from './grillad-v2-lifecycle.mjs';
import {createGrilladV2SourceLimiter} from './grillad-v2-source-limiter.mjs';
import {createGrilladV2AuthProvider} from './grillad-v2-auth-provider.mjs';
const base=process.env.API_URL,db=process.env.DB_URL,anon=process.env.ANON_KEY,service=process.env.SERVICE_ROLE_KEY;
assert.equal(base,'http://127.0.0.1:54321');
assert.match(db??'',/^postgresql:\/\/postgres:[^@]+@127\.0\.0\.1:54322\/postgres$/);
assert.ok(anon&&service&&anon!==service);
const hash=s=>createHash('sha256').update(s).digest('hex');
const requestId=randomUUID(),app=randomUUID(),plan=randomUUID(),nativeLogin='gr-'+requestId.replaceAll('-','').slice(0,20);
const key=randomBytes(32),temporary='Unused!'+randomBytes(24).toString('hex'),password='Fixture!'+randomBytes(18).toString('hex');
const email='grillad-'+hash('grillad:internal:'+nativeLogin).slice(0,48)+'@accounts.grillad.invalid';
const staffEmail='grillad-admin-'+randomUUID()+'@example.invalid',staffPassword='Staff!'+randomBytes(24).toString('hex');
async function auth(path,{key=service,token=key,body}={}){
 const r=await fetch(base+path,{method:'POST',headers:{apikey:key,authorization:'Bearer '+token,'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',signal:AbortSignal.timeout(15000)});
 assert.ok(r.ok,'Local Auth HTTP '+r.status+' '+path.split('?')[0]);
 return r.status===204?null:r.json();
}
function sql(query,vars={}){
 const args=[db,'-X','-qAt','-v','ON_ERROR_STOP=1'];
 for(const [k,v] of Object.entries(vars))args.push('-v',k+'='+v);
 return execFileSync('psql',args.concat(['-f','-']),{input:query,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim();
}
const actor=(await auth('/auth/v1/admin/users',{body:{email:staffEmail,password:staffPassword,email_confirm:true,app_metadata:{app_code:'naxa-control'}}})).id;
const staffProof=await auth('/auth/v1/token?grant_type=password',{key:anon,body:{email:staffEmail,password:staffPassword}});
const session=JSON.parse(Buffer.from(staffProof.access_token.split('.')[1],'base64url')).session_id;
assert.match(session,/^[a-f0-9-]{36}$/);
const userId=(await auth('/auth/v1/admin/users',{body:{email,password:temporary,email_confirm:true,app_metadata:{grillad_internal:true,grillad_username:nativeLogin,control_client_request:requestId,grillad_central_phone_hash:hash('grillad:central:'+requestId+':+10000000000'),must_change_password:true,fixture:true}}})).id;
function prepare(x){const v=sql("select naxa_control_private.gr_v2_prepare_scoped(:'actor'::uuid,:'session'::uuid,:'requestId'::uuid,:'userId'::uuid,:'organizationId'::uuid,:'nativeLogin',:'stem');",x);return v?JSON.parse(v):null;}
function issueBound(x){return sql("select naxa_control_private.gr_v2_issue_scoped(:'actor'::uuid,:'session'::uuid,:'requestId'::uuid,:'userId'::uuid,:'organizationId'::uuid,:'identifier',:'digest');",x)==='t';}
 const ctx={actor,session,requestId,userId,app,plan,nativeLogin};
 sql(`
 begin;
 insert into famille_core.applications(id,code,status) values(:'app','grillad','active');
 insert into famille_core.plans(id,app_id,code,status,amount_fcfa) values(:'plan',:'app','grillad_access_month','active',1000);
 insert into naxa_control_private.operators(user_id,role_code,active) values(:'actor','administrator',true);
 insert into naxa_control_private.client_provision_requests(id,actor,phone,organization_name,site_name,plan_code,state,target_user,result)
 values(:'requestId',:'actor','+10000000000','Fixture','Site','grillad_access_month','complete',:'userId',
 grillad_private.central_provision(:'requestId',:'actor',:'userId','+10000000000','Fixture','Site','grillad_access_month'));
 commit;
 `,ctx);
 const organizationId=sql("select result->>'org' from naxa_control_private.client_provision_requests where id=:'requestId';",ctx);
 const trusted=Object.freeze({}),exhausted=Object.freeze({});
 const sourceA=randomUUID(),sourceB=randomUUID();
 const limiter=createGrilladV2SourceLimiter({key,crypto:webcrypto,resolveTrustedSource:ctx=>ctx===trusted?sourceA:ctx===exhausted?sourceB:null,transport:{takeSource:x=>sql("select naxa_control_private.activation_v2_take_source(:'app',:'digest');",x)==='t'}});
 const calls=[];
 const authProvider=createGrilladV2AuthProvider({url:'https://fixture.invalid',anon,service,fetcher:(u,opts)=>{const target=new URL(u);assert.equal(target.origin,'https://fixture.invalid');return fetch(base+target.pathname+target.search,opts);}});
 const provider={read:async(...a)=>{calls.push('read');return authProvider.read(...a);},change:async(...a)=>{calls.push('change');return authProvider.change(...a);},verifyAndRevoke:async(...a)=>{calls.push('proof');return authProvider.verifyAndRevoke(...a);}};
 const transport={
  prepare,issueBound,
  exchange:x=>sql("select naxa_control_private.activation_v2_exchange(:'identifier',:'codeDigest',:'ticketDigest');",x)==='t',
  reserve:x=>{const v=sql("select naxa_control_private.activation_v2_reserve(:'ticketDigest',:'identifier');",x);return v?JSON.parse(v):null;},
  rotationContext:(operation,user,request)=>{const v=sql("select naxa_control_private.gr_v2_rotation_context(:'operation',:'user',:'request');",{operation,user,request});return v?JSON.parse(v):null;},
  finishVerified:operation=>sql("select naxa_control_private.gr_v2_finish_verified(:'operation');",{operation})==='t',
  review:operation=>sql("select naxa_control_private.activation_v2_review(:'operation');",{operation})==='t'
 };
 const adapter=createGrilladV2Lifecycle({transport,provider,key,crypto:webcrypto,passwordAllowed:async()=>true,allowAttempt:limiter});
 const staff={id:actor,session};
 const request={requestId,familyName:'Méndomo',native:{userId,organizationId,nativeLogin}};
 assert.equal((await adapter.issue(staff,{...request,native:{...request.native,organizationId:randomUUID()}})).ok,false);
 assert.equal(sql("select count(*) from naxa_control_private.activation_v2 where user_id=:'userId';",ctx),'0');
 const issued=await adapter.issue(staff,request);
 assert.equal(issued.ok,true);assert.equal(issued.identifier,'GR-MENDOMO');assert.match(issued.code,/^[0-9]{6}$/);
 const digest=createHmac('sha256',key).update(JSON.stringify(['activation-code-v2','grillad',issued.identifier,issued.code])).digest('hex');
 assert.equal(sql("select code_digest from naxa_control_private.activation_v2 where user_id=:'userId' and state='issued';",ctx),digest);
 assert.equal(issueBound({...ctx,organizationId:randomUUID(),identifier:issued.identifier,digest}),false);
 // Exercise the actual HTTP Request/Response contract on the real local SQL/Auth stack.
 // The trusted source resolver is still a fixture, not production ingress.
 const gateway=createGrilladV2HttpGateway({lifecycle:adapter,origins:['https://fixture.invalid'],resolveTrustedContext:c=>c===trusted||c===exhausted?c:null,allowCompletion:limiter});
 async function post(body,context=trusted){
  const r=await gateway(new Request('https://fixture.invalid/activate',{method:'POST',headers:{origin:'https://fixture.invalid','content-type':'application/json'},body:JSON.stringify(body)}),context);
  assert.equal(r.headers.get('cache-control'),'no-store');
  return r.json();
 }
 const input={action:'begin',identifier:issued.identifier,code:issued.code};
 assert.equal((await post(input,{})).ok,false);
 for(let i=0;i<20;i++)assert.equal((await post({...input,identifier:'GR-ABSENT'+i},exhausted)).ok,false);
 assert.equal((await post(input,exhausted)).ok,false);
 assert.equal(sql("select state from naxa_control_private.activation_v2 where user_id=:'userId';",ctx),'issued');
 const budgetDigest=createHmac('sha256',key).update(JSON.stringify(['activation-source-v2','grillad',sourceB])).digest('hex');
 assert.equal(sql("select attempts from naxa_control_private.activation_v2_source_budget where source_digest=:'digest';",{digest:budgetDigest}),'20');
 const setup=await post(input);
 assert.equal(setup.ok,true);assert.match(setup.ticket,/^[a-f0-9]{64}$/);
 assert.equal((await post(input)).ok,false);
 const fields={identifier:'GR-DEFINITIF',password,confirmation:password};
 const complete={action:'complete',ticket:setup.ticket,fields};
 assert.equal((await post(complete,exhausted)).ok,false);
 assert.equal((await post({...complete,fields:{...fields,old_password:'000000'}})).ok,false);
 assert.deepEqual(calls,[]);
 assert.deepEqual(await post(complete),{ok:true,identifier:'GR-DEFINITIF'});
 assert.deepEqual(calls,['read','change','proof']);
 assert.equal((await post(complete)).ok,false);
 assert.equal(sql("select state from naxa_control_private.activation_v2 where user_id=:'userId';",ctx),'complete');
 assert.equal(sql("select public.naxa_control_resolve_client_login_alias('grillad','GR-MENDOMO');"),'');
 assert.equal(sql("select public.naxa_control_resolve_client_login_alias('grillad','GR-DEFINITIF');"),nativeLogin);
 assert.equal(sql("select count(*) from auth.sessions where user_id=:'userId';",ctx),'0');
 assert.equal(sql("select has_function_privilege('service_role','naxa_control_private.gr_v2_issue_scoped(uuid,uuid,uuid,uuid,uuid,text,text)','execute');"),'f');
 const stale=await fetch(base+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:anon,'content-type':'application/json'},body:JSON.stringify({email,password:temporary}),redirect:'error',signal:AbortSignal.timeout(15000)});
 assert.equal(stale.ok,false);
 const fresh=await auth('/auth/v1/token?grant_type=password',{key:anon,body:{email,password}});
 assert.equal(fresh.user.id,userId);
 const freshSession=JSON.parse(Buffer.from(fresh.access_token.split('.')[1],'base64url')).session_id;
 assert.equal(sql("select grillad_private.first_use_ready(:'userId',:'freshSession',false);",{userId,freshSession}),'t');
 await auth('/auth/v1/logout?scope=global',{key:anon,token:fresh.access_token});
 assert.equal(sql("select count(*) from auth.sessions where user_id=:'userId';",ctx),'0');
 await auth('/auth/v1/logout?scope=global',{key:anon,token:staffProof.access_token});
 console.log('GRILLAD_V2_UNIFIED_LOCAL_LIFECYCLE_PASS');
