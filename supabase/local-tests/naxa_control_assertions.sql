\set ON_ERROR_STOP on
begin;
insert into auth.users(id) values('10000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000002'),('10000000-0000-4000-8000-000000000003'),('10000000-0000-4000-8000-000000000004');
insert into auth.sessions(id,user_id) select ('20000000-0000-4000-8000-00000000000'||n)::uuid,('10000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,4)n;
insert into naxa_control_private.operators(user_id,role_code) values('10000000-0000-4000-8000-000000000001','administrator'),('10000000-0000-4000-8000-000000000002','finance'),('10000000-0000-4000-8000-000000000003','support');
insert into famille_core.applications(id,code,display_name,status) values('30000000-0000-4000-8000-000000000001','grillad','GRILLAD','active') on conflict(code) do nothing;
insert into famille_core.client_app_access(user_id,app_id,status) select '10000000-0000-4000-8000-000000000004',id,'pending' from famille_core.applications where code='grillad';
set local role authenticated;
do $$declare n int; d jsonb; begin
 for n in 1..4 loop
 perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-00000000000'||n,true);
 perform set_config('request.jwt.claims',jsonb_build_object('aal','aal2','session_id','20000000-0000-4000-8000-00000000000'||n)::text,true);
 if n=4 then begin perform public.naxa_control_dashboard(null);raise exception 'ordinary user allowed';exception when insufficient_privilege then null;end;
 else
 d:=public.naxa_control_dashboard(null);
 if n=1 and (not d?'accounts' or d?'payments' or d?'tickets') then raise exception 'admin isolation';end if;
 if n=2 and (not d?'payments' or d?'accounts' or d?'tickets') then raise exception 'finance isolation';end if;
 if n=3 and (not d?'tickets' or d?'payments' or d?'accounts') then raise exception 'support isolation';end if;
 if n<>1 then begin perform public.naxa_control_account_decide('10000000-0000-4000-8000-000000000004',gen_random_uuid(),'granted','test reason');raise exception 'cross-role approval';exception when insufficient_privilege then null;end;end if;
 if n<>3 then begin perform public.naxa_control_ticket_transition(gen_random_uuid(),'open','in_progress','test reason');raise exception 'cross-role write';exception when insufficient_privilege then null;end;end if;
 end if;
 end loop;
 perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
 perform set_config('request.jwt.claims','{"aal":"aal1","session_id":"20000000-0000-4000-8000-000000000001"}',true);
 begin perform public.naxa_control_dashboard(null);raise exception 'aal1 allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$declare a uuid;begin select id into a from famille_core.applications where code='grillad'; perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);perform set_config('request.jwt.claims','{"aal":"aal2","session_id":"20000000-0000-4000-8000-000000000001"}',true);begin perform public.naxa_control_account_decide('10000000-0000-4000-8000-000000000004',a,'granted','test incomplete account');raise exception 'incomplete account approved';exception when insufficient_privilege then null;end;perform public.naxa_control_account_decide('10000000-0000-4000-8000-000000000004',a,'revoked','test refusal reason');if not exists(select 1 from naxa_control_private.account_decisions where app_id=a and decision='revoked') then raise exception 'missing audit';end if;end $$;
rollback;

-- B1 six-profile extension: isolated fixtures; no grants to real identities.
begin;
insert into auth.users(id) select ('11000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,5)n;
insert into auth.sessions(id,user_id) select ('21000000-0000-4000-8000-00000000000'||n)::uuid,('11000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,5)n;
insert into naxa_control_private.operators(user_id,role_code) values
 ('11000000-0000-4000-8000-000000000001','commercial'),
 ('11000000-0000-4000-8000-000000000002','technical'),
 ('11000000-0000-4000-8000-000000000003','brand_ambassador'),
 ('11000000-0000-4000-8000-000000000004','commercial');
insert into naxa_control_private.operator_territories(user_id,region_code) values('11000000-0000-4000-8000-000000000002','ALL');
update famille_core.applications set status='active' where code in ('bootik','zipple');
insert into naxa_control_private.operator_app_scopes(user_id,app_id)
 select o.user_id,a.id from naxa_control_private.operators o cross join famille_core.applications a
 where o.user_id in ('11000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000002','11000000-0000-4000-8000-000000000003') and a.code='bootik';
insert into naxa_control_private.operator_app_scopes(user_id,app_id,revoked_at)
 select '11000000-0000-4000-8000-000000000004',id,now() from famille_core.applications where code='bootik';
insert into famille_core.client_app_access(user_id,app_id,status)
 select '11000000-0000-4000-8000-000000000005',id,'pending' from famille_core.applications where code in ('bootik','zipple');
select set_config('control.test.bootik',(select id::text from famille_core.applications where code='bootik'),true);
select set_config('control.test.zipple',(select id::text from famille_core.applications where code='zipple'),true);
set local role authenticated;
do $test$
declare n int; d jsonb; target uuid:=current_setting('control.test.zipple')::uuid; own_app uuid:=current_setting('control.test.bootik')::uuid;
begin
 for n in 1..4 loop
  perform set_config('request.jwt.claim.sub','11000000-0000-4000-8000-00000000000'||n,true);
  perform set_config('request.jwt.claims',jsonb_build_object('aal','aal2','session_id','21000000-0000-4000-8000-00000000000'||n)::text,true);
  d:=public.naxa_control_dashboard(null);
  if d->>'role' is distinct from (case n when 1 then 'commercial' when 2 then 'technical' when 3 then 'brand_ambassador' else 'commercial' end) then raise exception 'wrong role';end if;
  if d?'accounts' or d?'payments' or d?'tickets' or d?'organizations' then raise exception 'legacy data leaked';end if;
  if n=4 then
   if jsonb_array_length(d->'applications')<>0 then raise exception 'revoked scope leaked';end if;
   begin perform public.naxa_control_dashboard(own_app);raise exception 'revoked scope allowed';exception when insufficient_privilege then null;end;
  else
   if jsonb_array_length(d->'applications')<>1 or d->'applications'->0->>'code'<>'bootik' then raise exception 'scope isolation';end if;
   perform public.naxa_control_dashboard(own_app);
  end if;
  if n=2 then
   if jsonb_array_length(d->'access_counts')<>1 or d->'access_counts'->0->>'status'<>'pending' or d->'access_counts'->0->>'account_count'<>'1' or d->'access_counts'->0?'user_id' then raise exception 'aggregate isolation';end if;
  elsif d?'access_counts' then raise exception 'BI data leaked';end if;
  begin perform public.naxa_control_dashboard(target);raise exception 'foreign scope allowed';exception when insufficient_privilege then null;end;
  begin perform public.naxa_control_account_decide('11000000-0000-4000-8000-000000000005',own_app,'granted','test unauthorized approval');raise exception 'cross role approval';exception when insufficient_privilege then null;end;
  begin perform public.naxa_control_ticket_transition(gen_random_uuid(),'open','in_progress','test unauthorized transition');raise exception 'cross role ticket';exception when insufficient_privilege then null;end;
  begin perform 1 from naxa_control_private.operator_app_scopes;raise exception 'scope table readable';exception when insufficient_privilege then null;end;
 end loop;
 perform set_config('request.jwt.claim.sub','11000000-0000-4000-8000-000000000002',true);
 perform set_config('request.jwt.claims','{"aal":"aal1","session_id":"21000000-0000-4000-8000-000000000002"}',true);
 begin perform public.naxa_control_dashboard(null);raise exception 'AAL1 allowed';exception when insufficient_privilege then null;end;
end $test$;
reset role;
update naxa_control_private.operators set active=false where user_id='11000000-0000-4000-8000-000000000003';
set local role authenticated;
do $$begin
 perform set_config('request.jwt.claim.sub','11000000-0000-4000-8000-000000000003',true);
 perform set_config('request.jwt.claims','{"aal":"aal2","session_id":"21000000-0000-4000-8000-000000000003"}',true);
 begin perform public.naxa_control_dashboard(null);raise exception 'blocked BA allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;

-- B1 staff lifecycle and territorial gate: disposable test schema only.
begin;
insert into auth.users(id,email) values
 ('12000000-0000-4000-8000-000000000001','admin-fixture@example.invalid'),
 ('12000000-0000-4000-8000-000000000002','ba-fixture@example.invalid'),
 ('12000000-0000-4000-8000-000000000003','tech-fixture@example.invalid');
insert into auth.sessions(id,user_id) select ('22000000-0000-4000-8000-00000000000'||n)::uuid,('12000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,3)n;
insert into naxa_control_private.operators(user_id,role_code) values('12000000-0000-4000-8000-000000000001','administrator');
update famille_core.applications set status='active' where code='bootik';
select set_config('control.test.app',(select id::text from famille_core.applications where code='bootik'),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"22000000-0000-4000-8000-000000000001"}',true);
select set_config('control.test.request',public.naxa_control_staff_request('BA fixture','ba-fixture@example.invalid','brand_ambassador',array[current_setting('control.test.app')::uuid],'LT','Douala')::text,true);
do $$begin
 begin perform public.naxa_control_staff_bind(current_setting('control.test.request')::uuid,'12000000-0000-4000-8000-000000000002','unconfirmed identity');raise exception 'unconfirmed bound';exception when insufficient_privilege then null;end;
 if jsonb_array_length(public.naxa_control_staff_list())<>1 then raise exception 'request missing';end if;
end $$;
reset role;
update auth.users set email_confirmed_at=now(),raw_app_meta_data=jsonb_build_object('app_code','naxa-control','control_request_id',current_setting('control.test.request')) where id='12000000-0000-4000-8000-000000000002';
set local role authenticated;
select public.naxa_control_staff_bind(current_setting('control.test.request')::uuid,'12000000-0000-4000-8000-000000000002','validated dedicated fixture');
do $$begin
 begin perform public.naxa_control_staff_bind(current_setting('control.test.request')::uuid,'12000000-0000-4000-8000-000000000002','duplicate request');raise exception 'duplicate bind';exception when serialization_failure then null;end;
end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"22000000-0000-4000-8000-000000000002"}',true);
do $$declare d jsonb; begin
 d:=public.naxa_control_dashboard(null);
 if d->>'role'<>'brand_ambassador' or d->>'region_code'<>'LT' or d->>'territory'<>'Douala' then raise exception 'BA scope missing';end if;
 begin perform public.naxa_control_staff_list();raise exception 'BA staff list allowed';exception when insufficient_privilege then null;end;
 begin perform public.naxa_control_ba_reactivate('12000000-0000-4000-8000-000000000002','self activation forbidden');raise exception 'BA self activation allowed';exception when insufficient_privilege then null;end;
 begin perform naxa_control_private.dashboard(null);raise exception 'territory bypass';exception when insufficient_privilege then null;end;
end $$;
reset role;
do $$begin
 if not naxa_control_private.territory_allowed(current_setting('control.test.app')::uuid,'LT','Douala') or naxa_control_private.territory_allowed(current_setting('control.test.app')::uuid,'CE','Douala') or naxa_control_private.territory_allowed(current_setting('control.test.app')::uuid,'LT','Edea') then raise exception 'territory gate';end if;
end $$;
update naxa_control_private.operators set created_at=now()-interval '30 days' where user_id='12000000-0000-4000-8000-000000000002';
set local role authenticated;
do $$begin begin perform public.naxa_control_dashboard(null);raise exception 'expired BA allowed';exception when insufficient_privilege then null;end;end $$;
select set_config('request.jwt.claims','{"aal":"aal1","session_id":"22000000-0000-4000-8000-000000000002"}',true);
do $$begin if public.naxa_control_mfa_enrollment_allowed() then raise exception 'expired BA enrollment allowed';end if;end $$;
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"22000000-0000-4000-8000-000000000001"}',true);
select public.naxa_control_ba_reactivate('12000000-0000-4000-8000-000000000002','administrative review fixture');
select set_config('request.jwt.claim.sub','12000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"22000000-0000-4000-8000-000000000002"}',true);
do $$begin if public.naxa_control_dashboard(null)->>'role'<>'brand_ambassador' then raise exception 'reactivation failed';end if;end $$;
reset role;
rollback;

-- B1 administrative status and self-profile: isolation, old-session fence, all roles.
begin;
insert into auth.users(id,email) select ('13000000-0000-4000-8000-00000000000'||n)::uuid,'fixture-'||n||'@example.invalid' from generate_series(1,6)n;
insert into auth.sessions(id,user_id,created_at) select ('23000000-0000-4000-8000-00000000000'||n)::uuid,('13000000-0000-4000-8000-00000000000'||n)::uuid,clock_timestamp()-interval '1 hour' from generate_series(1,6)n;
insert into naxa_control_private.operators(user_id,role_code) select ('13000000-0000-4000-8000-00000000000'||n)::uuid,(array['administrator','commercial','support','finance','technical','brand_ambassador'])[n] from generate_series(1,6)n;
set local role authenticated;
select set_config('request.jwt.claim.sub','13000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"23000000-0000-4000-8000-000000000002"}',true);
do $$declare p jsonb;begin
 p:=public.naxa_control_profile_update('+237699000000','+237699000001','ff',false);
 if p->>'role'<>'commercial' or p->>'language'<>'ff' or p->>'access_free'<>'true' or p->>'optional_reminders'<>'false' then raise exception 'profile state';end if;
 begin perform public.naxa_control_operator_list('');raise exception 'staff list allowed';exception when insufficient_privilege then null;end;
 begin perform public.naxa_control_operator_set_active('13000000-0000-4000-8000-000000000003',true,false,'unauthorized status change');raise exception 'role mutation allowed';exception when insufficient_privilege then null;end;
 begin perform public.naxa_control_profile_update('invalid',null,'fr',true);raise exception 'invalid phone accepted';exception when invalid_parameter_value then null;end;
 begin perform 1 from naxa_control_private.operator_preferences;raise exception 'private preferences readable';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','13000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"23000000-0000-4000-8000-000000000001"}',true);
do $$declare n int; target uuid;begin
 if jsonb_array_length(public.naxa_control_operator_list('fixture-'))<>6 then raise exception 'registry missing operators';end if;
 if public.naxa_control_profile_get()->>'phone' is not null then raise exception 'cross user preferences';end if;
 begin perform public.naxa_control_operator_set_active('13000000-0000-4000-8000-000000000001',true,false,'self lock forbidden');raise exception 'self suspension allowed';exception when invalid_parameter_value then null;end;
 for n in 2..6 loop
 target:=('13000000-0000-4000-8000-00000000000'||n)::uuid;
 perform public.naxa_control_operator_set_active(target,true,false,'administrative fixture disable');
 perform set_config('request.jwt.claim.sub',target::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('aal','aal2','session_id','23000000-0000-4000-8000-00000000000'||n)::text,true);
 if public.naxa_control_session_allowed() then raise exception 'disabled session allowed';end if;
 begin perform public.naxa_control_dashboard(null);raise exception 'disabled dashboard allowed';exception when insufficient_privilege then null;end;
 begin perform public.naxa_control_profile_get();raise exception 'disabled profile allowed';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('aal','aal1','session_id','23000000-0000-4000-8000-00000000000'||n)::text,true);
 if public.naxa_control_mfa_enrollment_allowed() then raise exception 'disabled enrollment allowed';end if;
 perform set_config('request.jwt.claim.sub','13000000-0000-4000-8000-000000000001',true);
 perform set_config('request.jwt.claims','{"aal":"aal2","session_id":"23000000-0000-4000-8000-000000000001"}',true);
 begin perform public.naxa_control_operator_set_active(target,true,false,'stale expected state');raise exception 'stale mutation allowed';exception when serialization_failure then null;end;
 perform public.naxa_control_operator_set_active(target,false,true,'administrative fixture enable');
 perform set_config('request.jwt.claim.sub',target::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('aal','aal2','session_id','23000000-0000-4000-8000-00000000000'||n)::text,true);
 if public.naxa_control_session_allowed() then raise exception 'old session resurrected';end if;
 perform set_config('request.jwt.claim.sub','13000000-0000-4000-8000-000000000001',true);
 perform set_config('request.jwt.claims','{"aal":"aal2","session_id":"23000000-0000-4000-8000-000000000001"}',true);
 end loop;
end $$;
reset role;
insert into auth.sessions(id,user_id,created_at) values('23000000-0000-4000-8000-000000000099','13000000-0000-4000-8000-000000000002',clock_timestamp()+interval '1 second');
do $$begin if (select count(*) from naxa_control_private.action_log where actor='13000000-0000-4000-8000-000000000001' and action_code in ('staff.disable','staff.enable'))<>10 then raise exception 'audit missing';end if;end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','13000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"23000000-0000-4000-8000-000000000099"}',true);
do $$begin if not public.naxa_control_session_allowed() or public.naxa_control_profile_get()->>'language'<>'ff' then raise exception 'new session or preserved profile missing';end if;end $$;
reset role;
rollback;

-- M4-A existing B1 recipe: support scope read/write and reserved assignments.
begin;
insert into auth.users(id,email) select ('14000000-0000-4000-8000-00000000000'||n)::uuid,'scope-'||n||'@example.invalid' from generate_series(1,3)n;
insert into auth.sessions(id,user_id) select ('24000000-0000-4000-8000-00000000000'||n)::uuid,('14000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,3)n;
insert into naxa_control_private.operators(user_id,role_code) values('14000000-0000-4000-8000-000000000001','support'),('14000000-0000-4000-8000-000000000002','commercial');
update famille_core.applications set status='active' where code in ('bootik','zipple');
update famille_core.applications set status='planned' where code='loyable';
insert into naxa_control_private.operator_app_scopes(user_id,app_id) select '14000000-0000-4000-8000-000000000001',id from famille_core.applications where code='bootik';
insert into naxa_control_private.operator_app_scopes(user_id,app_id) select '14000000-0000-4000-8000-000000000002',id from famille_core.applications where code='loyable';
insert into famille_core.support_tickets(id,user_id,app_id,subject,description) select (case code when 'bootik' then '34000000-0000-4000-8000-000000000001' else '34000000-0000-4000-8000-000000000002' end)::uuid,'14000000-0000-4000-8000-000000000003',id,'Fixture','Synthetic test' from famille_core.applications where code in ('bootik','zipple');
select set_config('control.test.foreign',(select id::text from famille_core.applications where code='zipple'),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','14000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"24000000-0000-4000-8000-000000000001"}',true);
do $scope$declare d jsonb:=public.naxa_control_dashboard(null);begin
 if jsonb_array_length(d->'applications') is distinct from 1 or jsonb_array_length(d->'tickets') is distinct from 1 then raise exception 'support dashboard scope';end if;
 begin perform public.naxa_control_dashboard(current_setting('control.test.foreign')::uuid);raise exception 'foreign support filter';exception when insufficient_privilege then null;end;
 begin perform public.naxa_control_ticket_transition('34000000-0000-4000-8000-000000000002','open','in_progress','Fixture forbidden scope');raise exception 'foreign ticket write';exception when insufficient_privilege then null;end;
 if public.naxa_control_ticket_transition('34000000-0000-4000-8000-000000000001','open','in_progress','Fixture allowed scope') is distinct from true then raise exception 'own ticket write failed';end if;
end $scope$;
reset role;
insert into naxa_control_private.operator_territories(user_id,region_code,territory) values('14000000-0000-4000-8000-000000000001','LT','Douala');
set local role authenticated;
do $territory$begin
 if jsonb_array_length(public.naxa_control_dashboard(null)->'applications') is distinct from 0
 or jsonb_array_length(public.naxa_control_dashboard(null)->'tickets') is distinct from 0
 or jsonb_array_length(public.naxa_control_dashboard(null)->'recoveries') is distinct from 0 then raise exception 'territorial support data exposed';end if;
 begin perform public.naxa_control_ticket_transition('34000000-0000-4000-8000-000000000001','in_progress','resolved','Fixture territorial refusal');raise exception 'territorial ticket write allowed';exception when insufficient_privilege then null;end;
end $territory$;
reset role;
update naxa_control_private.operator_territories set region_code='ALL',territory=null where user_id='14000000-0000-4000-8000-000000000001';
update naxa_control_private.operator_app_scopes set revoked_at=now() where user_id='14000000-0000-4000-8000-000000000001';
set local role authenticated;
do $scope$begin
 if jsonb_array_length(public.naxa_control_dashboard(null)->'tickets') is distinct from 0 then raise exception 'revoked tickets visible';end if;
 begin perform public.naxa_control_ticket_transition('34000000-0000-4000-8000-000000000001','in_progress','resolved','Fixture revoked scope');raise exception 'revoked ticket write';exception when insufficient_privilege then null;end;
end $scope$;
select set_config('request.jwt.claim.sub','14000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"24000000-0000-4000-8000-000000000002"}',true);
do $scope$declare d jsonb:=public.naxa_control_dashboard(null);begin
 if jsonb_array_length(d->'applications') is distinct from 0 or jsonb_array_length(d->'planned_assignments') is distinct from 1 then raise exception 'planned reservation conflated with access';end if;
end $scope$;
reset role;
rollback;

-- S5 livechat scope: list, direct reads and replies obey the same product boundary.
begin;
insert into auth.users(id) values('15000000-0000-4000-8000-000000000001'),('15000000-0000-4000-8000-000000000002'),('15000000-0000-4000-8000-000000000003');
insert into auth.sessions(id,user_id) select ('25000000-0000-4000-8000-00000000000'||n)::uuid,('15000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,3)n;
insert into naxa_control_private.operators(user_id,role_code) values
 ('15000000-0000-4000-8000-000000000001','support'),('15000000-0000-4000-8000-000000000002','finance'),('15000000-0000-4000-8000-000000000003','support');
update famille_core.applications set status='active' where code in ('bootik','zipple');
update famille_core.applications set status='planned' where code='loyable';
insert into naxa_control_private.operator_app_scopes(user_id,app_id)
 select '15000000-0000-4000-8000-000000000001',id from famille_core.applications where code in ('bootik','loyable');
insert into naxa_control_private.operator_app_scopes(user_id,app_id)
 select '15000000-0000-4000-8000-000000000002',id from famille_core.applications where code='bootik';
set local role service_role;
do $chat$declare n int;begin
 for n in 1..4 loop
  perform public.naxa_control_chat_visitor('start',('35000000-0000-4000-8000-00000000000'||n)::uuid,repeat('a',64),(array['bootik','zipple','loyable','unmapped-fixture'])[n],('45000000-0000-4000-8000-00000000000'||n)::uuid,'Synthetic fixture');
 end loop;
end $chat$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','15000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"25000000-0000-4000-8000-000000000001"}',true);
do $chat$declare d jsonb; n int; t uuid;begin
 d:=public.naxa_control_chat_agent('list',null,null,null);
 if jsonb_array_length(d) is distinct from 1 or d->0->>'product' is distinct from 'bootik' then raise exception 'chat scope list failed';end if;
 t:='35000000-0000-4000-8000-000000000001';
 if jsonb_array_length(public.naxa_control_chat_agent('read',t,null,null)) is distinct from 1 then raise exception 'own chat read failed';end if;
 if jsonb_array_length(public.naxa_control_chat_agent('reply',t,'45000000-0000-4000-8000-000000000009','Authorized reply')) is distinct from 2 then raise exception 'own chat reply failed';end if;
 for n in 2..4 loop
  t:=('35000000-0000-4000-8000-00000000000'||n)::uuid;
  begin perform public.naxa_control_chat_agent('read',t,null,null);raise exception 'foreign/inactive/unmapped chat read allowed';exception when insufficient_privilege then null;end;
  begin perform public.naxa_control_chat_agent('reply',t,gen_random_uuid(),'Forbidden');raise exception 'foreign/inactive/unmapped chat write allowed';exception when insufficient_privilege then null;end;
 end loop;
end $chat$;
select set_config('request.jwt.claim.sub','15000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"25000000-0000-4000-8000-000000000002"}',true);
do $chat$begin
 begin perform public.naxa_control_chat_agent('list',null,null,null);raise exception 'finance chat allowed';exception when insufficient_privilege then null;end;
end $chat$;
select set_config('request.jwt.claim.sub','15000000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"25000000-0000-4000-8000-000000000003"}',true);
do $chat$begin
 if jsonb_array_length(public.naxa_control_chat_agent('list',null,null,null)) is distinct from 0 then raise exception 'unassigned support chat visible';end if;
 begin perform public.naxa_control_chat_agent('read','35000000-0000-4000-8000-000000000001',null,null);raise exception 'unassigned support chat read allowed';exception when insufficient_privilege then null;end;
end $chat$;
reset role;
insert into naxa_control_private.operator_territories(user_id,region_code,territory) values('15000000-0000-4000-8000-000000000001','LT','Douala');
set local role authenticated;
select set_config('request.jwt.claim.sub','15000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"25000000-0000-4000-8000-000000000001"}',true);
do $territory$begin
 if jsonb_array_length(public.naxa_control_chat_agent('list',null,null,null)) is distinct from 0 then raise exception 'territorial chat list exposed';end if;
 begin perform public.naxa_control_chat_agent('read','35000000-0000-4000-8000-000000000001',null,null);raise exception 'territorial chat read allowed';exception when insufficient_privilege then null;end;
 begin perform public.naxa_control_chat_agent('reply','35000000-0000-4000-8000-000000000001',gen_random_uuid(),'Forbidden');raise exception 'territorial chat reply allowed';exception when insufficient_privilege then null;end;
end $territory$;
reset role;
update naxa_control_private.operator_territories set region_code='ALL',territory=null where user_id='15000000-0000-4000-8000-000000000001';
select 'MY_NAXA_SUPPORT_TERRITORY_BOUNDARY_PASS' as result;
update naxa_control_private.operator_app_scopes set revoked_at=now() where user_id='15000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','15000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"25000000-0000-4000-8000-000000000001"}',true);
do $chat$begin
 if jsonb_array_length(public.naxa_control_chat_agent('list',null,null,null)) is distinct from 0 then raise exception 'revoked chat scope visible';end if;
 begin perform public.naxa_control_chat_agent('read','35000000-0000-4000-8000-000000000001',null,null);raise exception 'revoked chat read allowed';exception when insufficient_privilege then null;end;
 begin perform public.naxa_control_chat_agent('reply','35000000-0000-4000-8000-000000000001',gen_random_uuid(),'Forbidden');raise exception 'revoked chat reply allowed';exception when insufficient_privilege then null;end;
end $chat$;
reset role;
set local role service_role;
do $chat$begin
 if jsonb_array_length(public.naxa_control_chat_visitor('read','35000000-0000-4000-8000-000000000001',repeat('a',64),null,null,null)) is distinct from 2 then raise exception 'visitor transcript changed';end if;
end $chat$;
reset role;
select 'MY_NAXA_SUPPORT_CHAT_SCOPE_PASS' as result;
rollback;
