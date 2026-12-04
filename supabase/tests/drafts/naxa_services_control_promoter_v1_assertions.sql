-- PostgreSQL qualification of the native reservation and binding contract.
-- All actors and companies below are synthetic and live only in the disposable test database.
\set ON_ERROR_STOP on

insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data) values
 ('10000000-0000-4000-8000-000000000001','admin-a@example.invalid',now(),'{"app_code":"naxa-control"}'),
 ('10000000-0000-4000-8000-000000000002','admin-b@example.invalid',now(),'{"app_code":"naxa-control"}'),
 ('10000000-0000-4000-8000-000000000003','commercial@example.invalid',now(),'{"app_code":"naxa-control"}');
insert into naxa_control_private.operators (user_id,role_code) values
 ('10000000-0000-4000-8000-000000000001','administrator'),
 ('10000000-0000-4000-8000-000000000002','administrator'),
 ('10000000-0000-4000-8000-000000000003','commercial');
insert into auth.sessions (id,user_id,aal,created_at,not_after) values
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','aal2',now(),null),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','aal1',now(),null),
 ('20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000002','aal2',now(),null),
 ('20000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000003','aal2',now(),null),
 ('20000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000001','aal2',now()-interval '2 hours',now()-interval '1 hour'),
 ('20000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000001','aal2',now(),null);

do $$
declare
  exposed_rpc text;
  app_role name;
begin
  foreach exposed_rpc in array array[
    'public.ns_control_promoter_reserve(uuid,uuid,uuid,text,text)',
    'public.ns_control_promoter_finish(uuid,uuid,uuid,uuid)',
    'public.ns_control_promoter_status(uuid,uuid,uuid)'
  ] loop
    foreach app_role in array array['anon'::name, 'authenticated'::name] loop
      if has_function_privilege(app_role,exposed_rpc,'execute') then raise exception 'RPC accessible to %',app_role; end if;
    end loop;
    if not has_function_privilege('service_role',exposed_rpc,'execute') then raise exception 'Missing broker RPC'; end if;
  end loop;
  if has_table_privilege('service_role','ns_control_private.promoter_requests','select,insert,update,delete')
    or not (select relrowsecurity from pg_class where oid = 'ns_control_private.promoter_requests'::regclass)
  then raise exception 'Ledger not isolated'; end if;
end
$$;

set role service_role;
do $$
declare
  actor uuid := '10000000-0000-4000-8000-000000000001';
  outsider uuid := '10000000-0000-4000-8000-000000000002';
  sales_actor uuid := '10000000-0000-4000-8000-000000000003';
  operator_session uuid := '20000000-0000-4000-8000-000000000001';
  renewed_session uuid := '20000000-0000-4000-8000-000000000006';
  request_id uuid := '9c70ae90-7ebe-4ecc-81c8-23069fc9ec85';
  receipt jsonb;
begin
  foreach operator_session in array array[
    '20000000-0000-4000-8000-000000000002'::uuid,
    '20000000-0000-4000-8000-000000000003'::uuid,
    '20000000-0000-4000-8000-000000000005'::uuid
  ] loop
    begin
      perform public.ns_control_promoter_reserve(request_id,actor,operator_session,'Promoteur A','Établissement A');
      raise exception 'An invalid AAL/session was accepted';
    exception when insufficient_privilege then null;
    end;
  end loop;
  begin
    perform public.ns_control_promoter_reserve(request_id,sales_actor,'20000000-0000-4000-8000-000000000004','Promoteur A','Établissement A');
    raise exception 'Unauthorized role accepted';
  exception when insufficient_privilege then null;
  end;
  operator_session := '20000000-0000-4000-8000-000000000001';
  receipt := public.ns_control_promoter_status(request_id,actor,operator_session);
  if receipt <> '{"status":"not_found"}'::jsonb then raise exception 'Expected unknown status'; end if;

  begin
    perform public.ns_control_promoter_reserve(request_id,actor,operator_session,E'\nPromoteur','Établissement A');
    raise exception 'Control character accepted';
  exception when invalid_parameter_value then null;
  end;
  receipt := public.ns_control_promoter_reserve(request_id,actor,operator_session,' Promoteur A ',' Établissement A ');
  if receipt <> '{"status":"reserved","created":true,"auth_alias":"ns-9c70ae90-7ebe-4ecc-81c8-23069fc9ec85@example.invalid"}'::jsonb
  then raise exception 'Invalid broker reservation'; end if;
  receipt := public.ns_control_promoter_reserve(request_id,actor,operator_session,'Promoteur A','Établissement A');
  if receipt <> '{"status":"reserved","created":false}'::jsonb then raise exception 'Auth creation enabled twice'; end if;
  if public.ns_control_promoter_status(request_id,actor,operator_session) <> '{"status":"reserved"}'::jsonb then raise exception 'No reservation status'; end if;
  if public.ns_control_promoter_status(request_id,actor,renewed_session) <> '{"status":"reconciliation_required"}'::jsonb then raise exception 'Renewal allowed to replay unbound request'; end if;
  if public.ns_control_promoter_status(request_id,outsider,'20000000-0000-4000-8000-000000000003') <> '{"status":"not_found"}'::jsonb then raise exception 'Other actor can query request'; end if;

  begin
    perform public.ns_control_promoter_reserve(request_id,actor,operator_session,'Promoteur A','Établissement modifié');
    raise exception 'Modified payload accepted';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.ns_control_promoter_finish(request_id,actor,operator_session,actor);
    raise exception 'Existing operator was rebound as a promoter';
  exception when insufficient_privilege then null;
  end;
end
$$;
reset role;

insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data)
  values ('30000000-0000-4000-8000-000000000001','ns-9c70ae90-7ebe-4ecc-81c8-23069fc9ec85@example.invalid',now(),
    '{"app_code":"naxa-services","control_naxa_services_request":"9c70ae90-7ebe-4ecc-81c8-23069fc9ec85"}');

create function naxa_control_private.force_provision_audit_failure() returns trigger language plpgsql as $$
begin
  raise exception 'NS_CONTROL_TEST_FORCED_AUDIT_FAILURE';
end
$$;
create trigger force_provision_audit_failure before insert on naxa_control_private.action_log
  for each row execute function naxa_control_private.force_provision_audit_failure();
set role service_role;
do $$
begin
  begin
    perform public.ns_control_promoter_finish('9c70ae90-7ebe-4ecc-81c8-23069fc9ec85','10000000-0000-4000-8000-000000000001',
      '20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001');
    raise exception 'Expected transaction to fail after native writes';
  exception when raise_exception then
    if sqlerrm <> 'NS_CONTROL_TEST_FORCED_AUDIT_FAILURE' then raise; end if;
  end;
end
$$;
reset role;
drop trigger force_provision_audit_failure on naxa_control_private.action_log;
drop function naxa_control_private.force_provision_audit_failure();

do $$
begin
  if (select count(*) from public.ns_organizations) <> 0 or (select count(*) from public.ns_accounts) <> 0
    or (select count(*) from public.ns_audit_events) <> 0
    or (select count(*) from ns_control_private.promoter_requests where completed_at is null) <> 1
  then raise exception 'Failed audit did not roll back the native operation'; end if;
end
$$;

set role service_role;
do $$
declare
  actor uuid := '10000000-0000-4000-8000-000000000001';
  operator_session uuid := '20000000-0000-4000-8000-000000000001';
  request_id uuid := '9c70ae90-7ebe-4ecc-81c8-23069fc9ec85';
  native_identity uuid := '30000000-0000-4000-8000-000000000001';
  receipt jsonb;
  replay jsonb;
begin
  receipt := public.ns_control_promoter_finish(request_id,actor,operator_session,native_identity);
  if receipt->>'status' <> 'onboarding_required' or receipt->>'login_id' <> 'NS-9C70AE907EBE'
    or (receipt->>'created')::boolean is distinct from true or receipt ?| array['password','auth_alias','auth_user_id']
  then raise exception 'Invalid native binding receipt'; end if;
  replay := public.ns_control_promoter_finish(request_id,actor,operator_session,native_identity);
  if jsonb_set(receipt,'{created}','false') <> replay then raise exception 'Replay does not identify existing account'; end if;
  if public.ns_control_promoter_status(request_id,actor,operator_session) <> replay then raise exception 'Status does not identify existing account'; end if;
  if public.ns_control_promoter_reserve(request_id,actor,operator_session,'Promoteur A','Établissement A') <> replay then raise exception 'Completed reservation not reconciled'; end if;

  receipt := public.ns_control_promoter_reserve('1203b5db-16e2-4e75-9450-e1f0ada58ba9',actor,operator_session,'Promoteur B','Établissement B');
  if (receipt->>'created')::boolean is distinct from true then raise exception 'Second organization reservation blocked'; end if;
end
$$;
reset role;

insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data)
  values ('30000000-0000-4000-8000-000000000002','ns-1203b5db-16e2-4e75-9450-e1f0ada58ba9@example.invalid',now(),
    '{"app_code":"naxa-services","control_naxa_services_request":"1203b5db-16e2-4e75-9450-e1f0ada58ba9"}');
set role service_role;
select public.ns_control_promoter_finish('1203b5db-16e2-4e75-9450-e1f0ada58ba9','10000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002')->>'status';
reset role;

do $$
begin
  if (
    select count(distinct o.id) from public.ns_organizations o
    join public.ns_sites s on s.org_id = o.id
    join public.ns_members m on m.org_id = o.id
    join public.ns_accounts a on a.id = m.account_id
    join public.ns_member_scopes sc on sc.org_id = o.id and sc.member_id = m.id
    where o.status = 'active' and o.business_mode = 'solo' and o.activity_profile is null
      and s.code = 'SITE01' and s.status = 'active' and m.role_code = 'promoter'
      and m.discovery_completed_at is null and m.tour_completed_at is null
      and a.status = 'active' and a.login_id ~ '^NS-[A-Z0-9]{4,12}$' and a.password_change_required
      and sc.scope_type = 'organization' and sc.scope_id = o.id and sc.can_read and sc.can_operate and sc.can_manage
  ) <> 2 then raise exception 'Organization, site, promoter, native login or authorization missing'; end if;
  if exists(select 1 from public.ns_legal_acceptances) then raise exception 'Acceptance was prefilled'; end if;
  if (select count(*) from public.ns_audit_events where actor_auth_user_id='10000000-0000-4000-8000-000000000001') <> 2
    or (select count(*) from naxa_control_private.action_log where action_code='client.naxa_services.promoter.provision') <> 2
  then raise exception 'Missing or duplicated actor audits'; end if;
end
$$;

\echo NAXA_SERVICES_CONTROL_PROMOTER_SQL_PASS
