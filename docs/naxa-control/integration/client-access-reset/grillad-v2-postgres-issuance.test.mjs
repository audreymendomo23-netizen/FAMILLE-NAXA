// Disposable CI database only. No network, real customer, or hosted database credentials.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {webcrypto,createHmac,randomUUID} from 'node:crypto';
import {createGrilladIssueSqlTransport} from '../../../../supabase/functions/naxa-control-client-provision/identity-v2-runtime.mjs';
import {createGrilladV2Lifecycle} from './grillad-v2-lifecycle.mjs';
import {createGrilladV2SourceLimiter} from './grillad-v2-source-limiter.mjs';
import {createGrilladActivationSqlTransport,createGrilladActivationRuntime} from '../../../../supabase/functions/naxa-control-client-provision/identity-v2-activation-runtime.mjs';
const actor=randomUUID(),session=randomUUID(),requestId=randomUUID(),userId=randomUUID(),app=randomUUID(),plan=randomUUID();
const nativeLogin='gr-'+requestId.replaceAll('-','').slice(0,20);
const key=new Uint8Array(32).fill(29); // synthetic test key, never a production credential
function sql(query,vars={}){
 assert.equal(process.env.PGHOST,'localhost');
 assert.equal(process.env.PGDATABASE,'alias_contract');
 const args=['-X','-qAt','-v','ON_ERROR_STOP=1'];
 for(const [k,v] of Object.entries(vars))args.push('-v',k+'='+v);
 return execFileSync('psql',args.concat(['-f','-']),{input:query,encoding:'utf8'}).trim();
}
const {prepare,issueBound}=createGrilladIssueSqlTransport({query:async(statement,params)=>{
 // Only the fixed production statements, translated to psql variables for isolated CI.
 assert.match(statement,/^select naxa_control_private\.gr_v2_(prepare|issue)_scoped\(/);
 const vars=Object.fromEntries(params.map((value,i)=>['p'+(i+1),value]));
 const input=statement.replace(/\$(\d+)/g,(_,n)=>":'p"+n+"'");
 const value=sql("set role naxa_grillad_v2_issuer; "+input+";",vars);
 return [{value:statement.includes('gr_v2_prepare_scoped')?(value?JSON.parse(value):null):value==='t'}];
}});
const activationQuery=async(statement,params)=>{
 assert.match(statement,/^select naxa_control_private\.(activation_v2_(exchange|reserve|review)|gr_v2_(rotation_context|finish_verified|take_source))\(/);
 const vars=Object.fromEntries(params.map((value,i)=>['p'+(i+1),value]));
 const input=statement.replace(/\$(\d+)/g,(_,n)=>":'p"+n+"'");
 const value=sql("set role naxa_grillad_v2_activator; "+input+";",vars);
 return [{value:/activation_v2_reserve|gr_v2_rotation_context/.test(statement)?(value?JSON.parse(value):null):value==='t'}];
};
const activationTransport=createGrilladActivationSqlTransport({query:activationQuery});
test('real PostgreSQL lifecycle: native provision, organization binding, HMAC, exchange and verified finish with synthetic Auth',async()=>{
 const ctx={actor,session,requestId,userId,app,plan,nativeLogin};
 sql(`
 begin;
 insert into famille_core.applications(id,code,status) values(:'app','grillad','active');
 insert into famille_core.plans(id,app_id,code,status,amount_fcfa) values(:'plan',:'app','grillad_access_month','active',1000);
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values(:'actor','ci-admin@example.invalid',now(),'{"app_code":"naxa-control"}');
 insert into auth.sessions(id,user_id,created_at,aal,not_after) values(:'session',:'actor',now(),'aal1',now()+interval '10 minutes');
 insert into auth.mfa_amr_claims(session_id,authentication_method,created_at) values(:'session','password',now());
 insert into naxa_control_private.operators(user_id,role_code,active) values(:'actor','administrator',true);
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data)
 values(:'userId','grillad-'||left(encode(sha256(convert_to('grillad:internal:'||:'nativeLogin','UTF8')),'hex'),48)||'@accounts.grillad.invalid',now(),
 jsonb_build_object('grillad_internal',true,'grillad_username',:'nativeLogin','control_client_request',:'requestId','grillad_central_phone_hash',encode(sha256(convert_to('grillad:central:'||:'requestId'||':+10000000000','UTF8')),'hex'),'must_change_password',true));
 insert into naxa_control_private.client_provision_requests(id,actor,phone,organization_name,site_name,plan_code,state,target_user,result)
 values(:'requestId',:'actor','+10000000000','Fixture','Site','grillad_access_month','complete',:'userId',
 grillad_private.central_provision(:'requestId',:'actor',:'userId','+10000000000','Fixture','Site','grillad_access_month'));
 commit;
 `,ctx);
 const organizationId=sql("select result->>'org' from naxa_control_private.client_provision_requests where id=:'requestId';",ctx);
 // Real SQL store, synthetic Auth provider: this is NOT a GoTrue qualification.
 const readUser=id=>JSON.parse(sql("select jsonb_build_object('id',id,'email',email,'email_confirmed_at',email_confirmed_at,'is_anonymous',coalesce(is_anonymous,false),'app_metadata',raw_app_meta_data) from auth.users where id=:'id';",{id}));
 const calls=[];
 let simulatedPassword;
 const trusted=Object.freeze({}),exhausted=Object.freeze({});
 const sourceA=randomUUID(),sourceB=randomUUID();
 const limiter=createGrilladV2SourceLimiter({key,crypto:webcrypto,resolveTrustedSource:ctx=>ctx===trusted?sourceA:ctx===exhausted?sourceB:null,transport:activationTransport});
 const provider={
  read:async id=>{calls.push('read');return readUser(id);},
  change:async(id,pw,meta)=>{calls.push('change');assert.equal(id,userId);simulatedPassword=pw;sql("update auth.users set raw_app_meta_data=:'meta'::jsonb where id=:'id';",{id,meta:JSON.stringify(meta)});},
  verifyAndRevoke:async(email,pw)=>{calls.push('proof');assert.equal(email,readUser(userId).email);assert.equal(pw,simulatedPassword);return readUser(userId);}
 };
 const transport={prepare,issueBound,...activationTransport};
 const adapter=createGrilladV2Lifecycle({transport,provider,key,crypto:webcrypto,passwordAllowed:async()=>true,allowAttempt:limiter});
 // Compose the actual HTTP boundary, persistent source budget and real SQL lifecycle.
 // Request/Response are local; the Auth provider remains synthetic and no route is deployed.
 const origin='https://fixture.invalid';
 const gateway=createGrilladActivationRuntime({query:activationQuery,provider,key,crypto:webcrypto,passwordAllowed:async()=>true,origins:[origin],resolveTrustedContext:c=>c===trusted||c===exhausted?c:null,resolveTrustedSource:c=>c===trusted?sourceA:c===exhausted?sourceB:null});
 const http=(body,context=trusted,extraHeaders={})=>gateway(new Request(origin+'/identity-v2',{method:'POST',headers:{origin,'content-type':'application/json',...extraHeaders},body:JSON.stringify(body)}),context);
 const staff={id:actor,session};
 const request={requestId,familyName:'Méndomo',native:{userId,organizationId,nativeLogin}};
 assert.equal((await adapter.issue(staff,{...request,native:{...request.native,organizationId:randomUUID()}})).ok,false);
 assert.equal(sql("select count(*) from naxa_control_private.activation_v2 where user_id=:'userId';",ctx),'0');
 const issued=await adapter.issue(staff,request);
 assert.equal(issued.ok,true);assert.equal(issued.identifier,'GR-MENDOMO');assert.match(issued.code,/^[0-9]{6}$/);
 const digest=createHmac('sha256',key).update(JSON.stringify(['activation-code-v2','grillad',issued.identifier,issued.code])).digest('hex');
 assert.equal(sql("select code_digest from naxa_control_private.activation_v2 where user_id=:'userId' and state='issued';",ctx),digest);
 assert.equal(await issueBound({...ctx,organizationId:randomUUID(),identifier:issued.identifier,digest}),false);
 const input={identifier:issued.identifier,code:issued.code,rateContext:trusted};
 assert.equal((await adapter.begin({...input,rateContext:{}})).ok,false);
 for(let i=0;i<20;i++)assert.equal((await adapter.begin({identifier:'GR-ABSENT'+i,code:issued.code,rateContext:exhausted})).ok,false);
 assert.equal((await adapter.begin({...input,rateContext:exhausted})).ok,false);
 assert.equal(sql("select state from naxa_control_private.activation_v2 where user_id=:'userId';",ctx),'issued');
 const budgetDigest=createHmac('sha256',key).update(JSON.stringify(['activation-source-v2','grillad',sourceB])).digest('hex');
 assert.equal(sql("select attempts from naxa_control_private.activation_v2_source_budget where source_digest=:'digest';",{digest:budgetDigest}),'20');
 const beginBody={action:'begin',identifier:issued.identifier,code:issued.code};
 assert.equal((await http(beginBody,{}, {'x-forwarded-for':'198.51.100.1'})).status,400);
 assert.equal((await http(beginBody,exhausted)).status,400);
 const response=await http(beginBody);
 assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
 const setup=await response.json();
 assert.equal(setup.ok,true);assert.match(setup.ticket,/^[a-f0-9]{64}$/);assert.equal(setup.expiresIn,300);
 assert.equal((await adapter.begin(input)).ok,false);
 const fields={identifier:'GR-DEFINITIF',password:'motdepasse',confirmation:'motdepasse'};
 const completeBody={action:'complete',ticket:setup.ticket,fields};
 assert.equal((await http(completeBody,exhausted)).status,400);
 assert.equal((await http(completeBody,{})).status,400);
 assert.equal((await http({...completeBody,fields:{...fields,old_password:'000000'}})).status,400);
 assert.deepEqual(calls,[]);
 assert.equal(sql("select state from naxa_control_private.activation_v2 where user_id=:'userId';",ctx),'setup');
 const completed=await http(completeBody);
 assert.equal(completed.status,200);
 assert.deepEqual(await completed.json(),{ok:true,identifier:'GR-DEFINITIF'});
 assert.deepEqual(calls,['read','change','proof']);
 assert.equal((await adapter.complete({ticket:setup.ticket,fields})).ok,false);
 assert.equal((await http(completeBody)).status,400);
 assert.deepEqual(calls,['read','change','proof']);
 assert.equal(sql("select state from naxa_control_private.activation_v2 where user_id=:'userId';",ctx),'complete');
 assert.equal(sql("select public.naxa_control_resolve_client_login_alias('grillad','GR-MENDOMO');"),'');
 assert.equal(sql("select public.naxa_control_resolve_client_login_alias('grillad','GR-DEFINITIF');"),nativeLogin);
 assert.equal(sql("select count(*) from auth.sessions where user_id=:'userId';",ctx),'0');
 assert.equal(sql("select has_function_privilege('service_role','naxa_control_private.gr_v2_issue_scoped(uuid,uuid,uuid,uuid,uuid,text,text)','execute');"),'f');
});
