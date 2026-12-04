-- Execute after the native client request draft in a disposable Control database.
begin;
insert into auth.users(id,email_confirmed_at,raw_app_meta_data,is_anonymous) values
 ('10000000-0000-4000-8000-000000000001',now(),'{"app_code":"naxa-control"}',false),
 ('10000000-0000-4000-8000-000000000002',now(),'{"app_code":"naxa-control"}',false),
 ('10000000-0000-4000-8000-000000000003',now(),'{"app_code":"zipple","zipple_provision_request":"30000000-0000-4000-8000-000000000001"}',false);
insert into naxa_control_private.operators(user_id,role_code,active) values
 ('10000000-0000-4000-8000-000000000001','administrator',true),
 ('10000000-0000-4000-8000-000000000002','administrator',true);
insert into auth.sessions(id,user_id,aal,created_at) values
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','aal2',now()),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','aal2',now()),
 ('20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','aal1',now());
do $$begin
 if has_function_privilege('anon','public.naxa_control_native_client_reserve(uuid,text,uuid,uuid)','execute')
 or has_function_privilege('authenticated','public.naxa_control_native_client_finish(uuid,text,uuid,uuid,uuid,uuid)','execute')
 or has_table_privilege('service_role','naxa_control_private.native_client_requests','select') then
  raise exception 'Native client boundary violated';
 end if;
end$$;
set local role service_role;
do $$
declare
 actor1 uuid := '10000000-0000-4000-8000-000000000001';
 actor2 uuid := '10000000-0000-4000-8000-000000000002';
 native_user uuid := '10000000-0000-4000-8000-000000000003';
 session1 uuid := '20000000-0000-4000-8000-000000000001';
 session2 uuid := '20000000-0000-4000-8000-000000000002';
 weak uuid := '20000000-0000-4000-8000-000000000003';
 event uuid := '30000000-0000-4000-8000-000000000001';
 org uuid := '40000000-0000-4000-8000-000000000001';
begin
 begin
  perform public.naxa_control_native_client_reserve(event,'zipple',actor1,weak);
  raise exception 'AAL1 accepted';
 exception when insufficient_privilege then null; end;
 if not public.naxa_control_native_client_reserve(event,'zipple',actor1,session1) then raise exception 'Missing reservation';end if;
 if public.naxa_control_native_client_reserve(event,'zipple',actor1,session1) then raise exception 'Replay accepted';end if;
 if public.naxa_control_native_client_status(event,'zipple',actor2,session2)<>'not_found'
 or public.naxa_control_native_client_status(event,'bootik',actor1,session1)<>'not_found' then
  raise exception 'Reservation crossed actor or application';
 end if;
 begin
  perform public.naxa_control_native_client_finish(event,'zipple',actor1,session1,actor2,org);
  raise exception 'Mismatched identity accepted';
 exception when insufficient_privilege then null; end;
 if not public.naxa_control_native_client_finish(event,'zipple',actor1,session1,native_user,org)
 or public.naxa_control_native_client_status(event,'zipple',actor1,session1)<>'complete' then
  raise exception 'Missing finalization';
 end if;
 if public.naxa_control_native_client_finish(event,'zipple',actor1,session1,native_user,org) then
  raise exception 'Finalization replay accepted';
 end if;
end$$;
reset role;
do $$begin
 if (select count(*) from naxa_control_private.action_log where target='30000000-0000-4000-8000-000000000001')<>2
 then raise exception 'Audit not idempotent';end if;
end$$;
rollback;
select 'CONTROL_NATIVE_CLIENT_SQL_PASS' as evidence;
