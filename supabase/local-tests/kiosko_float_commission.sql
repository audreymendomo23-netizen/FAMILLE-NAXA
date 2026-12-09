\set ON_ERROR_STOP on
begin;
-- Runs after committed concurrency fixture. All extensions to fixture are rolled back.
insert into famille_core.locations(id,organization_id,code,name) values('93000000-0000-0000-0000-000000000002','92000000-0000-0000-0000-000000000001','SECOND','Second test site');
insert into kiosko_private.treasury(org_id,app_id,site_id,cash,om,mtn,shift_open)
 select '92000000-0000-0000-0000-000000000001',id,'93000000-0000-0000-0000-000000000002',10000,10000,10000,true from famille_core.applications where code='kiosko';
insert into famille_core.client_app_access(user_id,app_id,status) select '91000000-0000-0000-0000-000000000002',id,'granted' from famille_core.applications where code='kiosko';
insert into famille_core.memberships(id,user_id,organization_id,app_id,status) select '94000000-0000-0000-0000-000000000003','91000000-0000-0000-0000-000000000002','92000000-0000-0000-0000-000000000001',id,'active' from famille_core.applications where code='kiosko';
insert into famille_core.role_assignments(membership_id,app_id,organization_id,role_code) select id,app_id,organization_id,'owner' from famille_core.memberships where id='94000000-0000-0000-0000-000000000003';
insert into auth.sessions(id,user_id) values('97000000-0000-0000-0000-000000000002','91000000-0000-0000-0000-000000000002');
set role authenticated;
select set_config('request.jwt.claim.sub','91000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims',jsonb_build_object('session_id','97000000-0000-0000-0000-000000000001','app_metadata',jsonb_build_object('active_app_id',(select id::text from famille_core.applications where code='kiosko')))::text,true);
do $test$
declare o uuid:='92000000-0000-0000-0000-000000000001'; a uuid:=(select id from famille_core.applications where code='kiosko');s uuid:='93000000-0000-0000-0000-000000000001';d uuid:='93000000-0000-0000-0000-000000000002';e uuid:='99000000-0000-0000-0000-000000000020';c uuid:='99000000-0000-0000-0000-000000000021';r jsonb;before jsonb;
begin
 before:=kiosko_private.read_treasury(o,a,s);
 r:=kiosko_private.request_float(o,a,s,d,e,'OM',2000);
 if r->>'status'<>'requested' or before is distinct from kiosko_private.read_treasury(o,a,s) then raise exception 'request moved balances';end if;
 begin perform kiosko_private.execute_float(o,a,e,2,0);raise exception 'self approval accepted';exception when insufficient_privilege then null;end;
 r:=kiosko_private.declare_commission(o,a,s,c,'OM',250,'test-commission');
 if r->>'status'<>'declared' or before is distinct from kiosko_private.read_treasury(o,a,s) then raise exception 'commission changed principal';end if;
 if r is distinct from kiosko_private.declare_commission(o,a,s,c,'OM',250,'test-commission') then raise exception 'commission replay';end if;
end $test$;
select set_config('request.jwt.claim.sub','91000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims',jsonb_build_object('session_id','97000000-0000-0000-0000-000000000002','app_metadata',jsonb_build_object('active_app_id',(select id::text from famille_core.applications where code='kiosko')))::text,true);
do $test$
declare o uuid:='92000000-0000-0000-0000-000000000001'; a uuid:=(select id from famille_core.applications where code='kiosko');s uuid:='93000000-0000-0000-0000-000000000001';d uuid:='93000000-0000-0000-0000-000000000002';e uuid:='99000000-0000-0000-0000-000000000020';r jsonb;sr jsonb;dr jsonb;
begin
 begin perform kiosko_private.execute_float(o,a,e,1,0);raise exception 'stale version accepted';exception when serialization_failure then null;end;
 r:=kiosko_private.execute_float(o,a,e,2,0);
 if r is distinct from kiosko_private.execute_float(o,a,e,2,0) then raise exception 'transfer replay';end if;
 sr:=kiosko_private.read_treasury(o,a,s);dr:=kiosko_private.read_treasury(o,a,d);
 if (sr->>'om')::bigint<>43000 or (dr->>'om')::bigint<>12000 or (sr->>'cash')::bigint<>55000 or (dr->>'cash')::bigint<>10000 then raise exception 'transfer conservation';end if;
end $test$;
reset role;
rollback;
