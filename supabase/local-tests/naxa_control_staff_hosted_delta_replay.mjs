// Reuse the existing local Supabase stack; all release replay runs in rolled-back transactions.
// Never run against a hosted project, and never create a real account or grant.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const db=process.env.DB_URL;
assert.equal(process.env.API_URL,'http://127.0.0.1:54321');
assert.match(db,/^postgresql:\/\/postgres:.*@127\.0\.0\.1:54322\/postgres$/);
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const body=s=>{
 assert.equal((s.match(/^begin;$/gmi)||[]).length,1);
 assert.equal((s.match(/^commit;$/gmi)||[]).length,1);
 return s.replace(/^begin;$/mi,'').replace(/^commit;$/mi,'');
};
const delta=body(read('../drafts/naxa_control_staff_hosted_delta_candidate.sql'));
const rollback=body(read('../../docs/naxa-control/operations/staff-hosted-delta-rollback-candidate.sql'));
const captured=rollback.match(/CREATE OR REPLACE FUNCTION naxa_control_private\.[\s\S]*?\$function\$;/g);
assert.equal(captured?.length,8);
const fixture=read('./naxa_control_staff_hosted_baseline_fixture.sql');
const bootstrap=[body(read('../drafts/naxa_control_password_lifecycle_v5.sql')),body(read('../drafts/naxa_control_staff_planned_v6.sql')),fixture,...captured].join('\n');
const sql=s=>execFileSync('psql',[db,'-X','-qAt','-v','ON_ERROR_STOP=1','-f','-'],{input:s,encoding:'utf8',stdio:['pipe','pipe','pipe']});
const transaction=s=>sql('begin;\n'+bootstrap+'\n'+s+'\nrollback;');
const deny=(s,reason)=>{let error;try{transaction(s)}catch(e){error=e}assert.ok(error,'Expected rejection '+reason);assert.match(String(error.stderr),new RegExp(reason));};
const approved="set local naxa_control.staff_release_approved='yes';";
const rollbackApproved="set local naxa_control.staff_rollback_approved='yes';";
deny(delta,'CONTROL_RELEASE_NOT_APPROVED');
deny(approved+"\ncomment on function naxa_control_private.operator_role() is 'irrelevant metadata';\ncreate or replace function naxa_control_private.operator_role() returns text language sql stable security definer set search_path=pg_catalog as $$select null::text$$;\n"+delta,'CONTROL_RELEASE_BASELINE_DRIFT');
const success=transaction(approved+'\n'+delta+`
select 'MY_NAXA_HOSTED_DELTA_APPLY_PASS';
do $check$
begin
 if has_table_privilege('anon','naxa_control_private.scoped_staff_password_grants','SELECT') or has_table_privilege('authenticated','naxa_control_private.scoped_staff_password_grants','SELECT') or has_table_privilege('service_role','naxa_control_private.scoped_staff_password_grants','SELECT') then raise exception 'CONTROL_RELEASE_TABLE_ACL';end if;
 if exists(select 1 from naxa_control_private.scoped_staff_password_grants) then raise exception 'CONTROL_RELEASE_GRANT_NOT_EMPTY';end if;
 if has_function_privilege('anon','public.naxa_control_scoped_staff_grant_snapshot(uuid)','EXECUTE') or has_function_privilege('service_role','public.naxa_control_scoped_staff_grant_change(uuid,jsonb,boolean,text)','EXECUTE') then raise exception 'CONTROL_RELEASE_RPC_ACL';end if;
end $check$;
`+'\n'+rollbackApproved+'\n'+rollback+`
do $check$
begin
 if to_regclass('naxa_control_private.scoped_staff_password_grants') is not null or to_regprocedure('public.naxa_control_scoped_staff_grant_change(uuid,jsonb,boolean,text)') is not null then raise exception 'CONTROL_ROLLBACK_OBJECT_REMAINS';end if;
end $check$;
select 'MY_NAXA_HOSTED_DELTA_ROLLBACK_PASS';
`);
assert.match(success,/MY_NAXA_HOSTED_DELTA_APPLY_PASS/);
assert.match(success,/MY_NAXA_HOSTED_DELTA_ROLLBACK_PASS/);
console.log(success.trim());
assert.equal(sql("select to_regclass('naxa_control_private.password_lifecycle') is null and to_regclass('naxa_control_private.scoped_staff_password_grants') is null;").trim(),'t');
console.log('MY_NAXA_HOSTED_DELTA_REPLAY_ISOLATION_PASS');
