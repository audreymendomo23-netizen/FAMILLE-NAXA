import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomUUID,randomBytes,createHmac,webcrypto} from 'node:crypto';
import {createProductV2IssueAdapter} from './product-v2-issue-adapter.mjs';
import {createNsV2IssueTransport,createNsV2BeginAdapter} from './ns-v2-issue-transport.mjs';
function sql(query,vars={}){
 assert.equal(process.env.PGHOST,'localhost');assert.equal(process.env.PGDATABASE,'alias_contract');
 const args=['-X','-qAt','-v','ON_ERROR_STOP=1'];
 for(const [k,v] of Object.entries(vars))args.push('-v',k+'='+v);
 return execFileSync('psql',args.concat(['-f','-']),{input:query,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim();
}
function callPrivate(name,params){
 const arity={ns_v2_prepare:7,ns_v2_issue_bound:9,ns_v2_exchange:3};
 assert.equal(params.length,arity[name]);
 const vars=Object.fromEntries(params.map((v,i)=>['p'+i,v]));
 const input=params.map((_,i)=>":'p"+i+"'").join(',');
 const value=sql('select naxa_control_private.'+name+'('+input+');',vars);
 return name==='ns_v2_prepare'?(value?JSON.parse(value):null):value==='t';
}
test('NS issuance adapter with actual isolated PostgreSQL and independent HMAC',async()=>{
 const actor=randomUUID(),session=randomUUID(),req=randomUUID(),u=randomUUID(),org=randomUUID(),acc=randomUUID(),m=randomUUID(),app=randomUUID();
 const native='NS-ABCDEF123456',alias='ns-'+req+'@example.invalid',vars={actor,session,req,u,org,acc,m,app,native,alias};
 sql(`begin;
 insert into famille_core.applications(id,code,status) values(:'app','naxa_services','active');
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values(:'actor','ns-transport-admin@example.invalid',now(),'{"app_code":"naxa-control"}');
 insert into auth.sessions(id,user_id,created_at,aal,not_after) values(:'session',:'actor',now(),'aal1',now()+interval '10 minutes');
 insert into auth.mfa_amr_claims(session_id,authentication_method,created_at) values(:'session','password',now());
 insert into naxa_control_private.operators(user_id,role_code,active) values(:'actor','administrator',true);
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values(:'u',:'alias',now(),jsonb_build_object('app_code','naxa-services','control_naxa_services_request',:'req'));
 insert into public.ns_accounts(id,auth_user_id,login_id,auth_alias,status,password_change_required) values(:'acc',:'u',:'native',:'alias','active',true);
 insert into public.ns_organizations values(:'org','active');
 insert into public.ns_members values(:'m',:'org',:'acc','promoter','active');
 insert into ns_control_private.promoter_requests(id,actor,org_id,member_id,login_id,auth_alias,completed_at,auth_user_id,account_id) values(:'req',:'actor',:'org',:'m',:'native',:'alias',now(),:'u',:'acc');
 commit;`,vars);
 const key=randomBytes(32),transport=createNsV2IssueTransport({callPrivate});
 const adapter=createProductV2IssueAdapter({app:'naxa-services',transport,key,crypto:webcrypto});
 const staff={id:actor,session},request={requestId:req,familyName:'Méndomo',native:{userId:u,organizationId:org,nativeLogin:native}};
 assert.equal((await adapter.issue(staff,{...request,native:{...request.native,organizationId:randomUUID()}})).ok,false);
 const result=await adapter.issue(staff,request);
 assert.equal(result.ok,true);assert.equal(result.identifier,'NS-MENDOMO');assert.match(result.code,/^[0-9]{6}$/);assert.equal(result.expiresIn,600);
 const digest=createHmac('sha256',key).update(JSON.stringify(['activation-code-v2','naxa-services',result.identifier,result.code])).digest('hex');
 assert.equal(sql("select code_digest from naxa_control_private.ns_v2_pending_issue where request_id=:'req' and account_id=:'acc' and org_id=:'org' and expires_at>now();",vars),digest);
 assert.equal((await adapter.issue(staff,request)).ok,false);
 assert.equal(sql("select public.naxa_control_resolve_client_login_alias('naxa_services','NS-MENDOMO');"),'');
 const context=Object.freeze({});
 const begin=createNsV2BeginAdapter({callPrivate,allowAttempt:async c=>c===context,key,crypto:webcrypto});
 assert.equal((await begin.begin({identifier:result.identifier,code:result.code,rateContext:{}})).ok,false);
 const setup=await begin.begin({identifier:result.identifier,code:result.code,rateContext:context});
 assert.equal(setup.ok,true);assert.equal(setup.expiresIn,300);assert.match(setup.ticket,/^[a-f0-9]{64}$/);
 const ticketDigest=createHmac('sha256',key).update(JSON.stringify(['activation-ticket-v2','naxa-services',setup.ticket])).digest('hex');
 assert.equal(sql("select ticket_digest from naxa_control_private.ns_v2_pending_issue where request_id=:'req' and state='setup' and code_digest is null and ticket_until>now();",vars),ticketDigest);
 assert.equal((await begin.begin({identifier:result.identifier,code:result.code,rateContext:context})).ok,false);
 assert.equal((await adapter.issue(staff,request)).ok,false);
 assert.equal(sql("select password_change_required from public.ns_accounts where id=:'acc';",vars),'t');
});
