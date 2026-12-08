// Disposable CI database only. No network, real customer, or hosted database credentials.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {webcrypto,createHmac,randomUUID} from 'node:crypto';
import {createGrilladV2IssueAdapter} from './grillad-v2-issue-adapter.mjs';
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
function prepare(x){const v=sql("select naxa_control_private.gr_v2_prepare_scoped(:'actor'::uuid,:'session'::uuid,:'requestId'::uuid,:'userId'::uuid,:'organizationId'::uuid,:'nativeLogin',:'stem');",x);return v?JSON.parse(v):null;}
function issueBound(x){return sql("select naxa_control_private.gr_v2_issue_scoped(:'actor'::uuid,:'session'::uuid,:'requestId'::uuid,:'userId'::uuid,:'organizationId'::uuid,:'identifier',:'digest');",x)==='t';}
test('real PostgreSQL issuance: native provision, organization binding, HMAC and exchange',async()=>{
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
 const adapter=createGrilladV2IssueAdapter({transport:{prepare,issueBound},key,crypto:webcrypto});
 const staff={id:actor,session};
 const request={requestId,familyName:'Méndomo',native:{userId,organizationId,nativeLogin}};
 assert.equal((await adapter.issue(staff,{...request,native:{...request.native,organizationId:randomUUID()}})).ok,false);
 assert.equal(sql("select count(*) from naxa_control_private.activation_v2 where user_id=:'userId';",ctx),'0');
 const issued=await adapter.issue(staff,request);
 assert.equal(issued.ok,true);assert.equal(issued.identifier,'GR-MENDOMO');assert.match(issued.code,/^[0-9]{6}$/);
 const digest=createHmac('sha256',key).update(JSON.stringify(['activation-code-v2','grillad',issued.identifier,issued.code])).digest('hex');
 assert.equal(sql("select code_digest from naxa_control_private.activation_v2 where user_id=:'userId' and state='issued';",ctx),digest);
 assert.equal(issueBound({...ctx,organizationId:randomUUID(),identifier:issued.identifier,digest}),false);
 assert.equal(sql("select naxa_control_private.activation_v2_exchange(:'identifier',:'digest',:'ticket');",{identifier:issued.identifier,digest,ticket:'f'.repeat(64)}),'t');
 assert.equal(sql("select naxa_control_private.activation_v2_exchange(:'identifier',:'digest',:'ticket');",{identifier:issued.identifier,digest,ticket:'e'.repeat(64)}),'f');
 assert.equal(sql("select has_function_privilege('service_role','naxa_control_private.gr_v2_issue_scoped(uuid,uuid,uuid,uuid,uuid,text,text)','execute');"),'f');
});
