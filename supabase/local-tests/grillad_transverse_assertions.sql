\set ON_ERROR_STOP on
begin;
-- Synthetic actors: owner plus three distinct sellers on one point.
insert into auth.users(id,email) select ('b1000000-0000-0000-0000-00000000000'||n)::uuid,'grillad-'||n||'@x.invalid' from generate_series(1,4) n;
insert into auth.sessions(id,user_id) select ('b1000000-0000-0000-0000-00000000001'||n)::uuid,id from auth.users cross join lateral (select right(id::text,1) n) q where id::text like 'b1000000%';
insert into famille_core.organizations(id,legal_name,organization_type,status) values('b2000000-0000-0000-0000-000000000001','Test','retail','active');
update famille_core.applications set status='active' where code='grillad';
insert into famille_core.organization_apps(organization_id,app_id,status) select 'b2000000-0000-0000-0000-000000000001',id,'active' from famille_core.applications where code='grillad';
insert into famille_core.locations(id,organization_id,name) values ('b3000000-0000-0000-0000-000000000001','b2000000-0000-0000-0000-000000000001','Test');
insert into grillad_private.enabled_sites(org,site) values ('b2000000-0000-0000-0000-000000000001','b3000000-0000-0000-0000-000000000001');
insert into famille_core.client_app_access(user_id,app_id,status) select u.id,a.id,'granted' from auth.users u cross join famille_core.applications a where a.code='grillad' and u.id::text like 'b1000000%';
insert into famille_core.memberships(user_id,organization_id,app_id,status) select u.id,'b2000000-0000-0000-0000-000000000001',a.id,'active' from auth.users u cross join famille_core.applications a where a.code='grillad' and u.id::text like 'b1000000%';
insert into famille_core.role_assignments(membership_id,app_id,organization_id,role_code,location_id) select id,app_id,organization_id,case when user_id='b1000000-0000-0000-0000-000000000001' then 'owner' else 'seller' end,case when user_id='b1000000-0000-0000-0000-000000000001' then null else 'b3000000-0000-0000-0000-000000000001'::uuid end from famille_core.memberships;
insert into famille_core.subscriptions(organization_id,app_id,plan_id,status,starts_at,ends_at) select 'b2000000-0000-0000-0000-000000000001',app_id,id,'active',now()-interval '1 day',now()+interval '1 day' from famille_core.plans where code='grillad_access_month';
insert into famille_private.account_app_access(user_id,app_code,account_kind,organization_id,location_id,role_code)
select m.user_id,'grillad','professional',m.organization_id,r.location_id,r.role_code from famille_core.memberships m join famille_core.role_assignments r on r.membership_id=m.id;
set role service_role;
do $$
declare n int;u uuid;s uuid;installation uuid;h text;
begin
 for n in 1..4 loop
  u:=('b1000000-0000-0000-0000-00000000000'||n)::uuid;s:=('b1000000-0000-0000-0000-00000000001'||n)::uuid;installation:=('b4000000-0000-0000-0000-00000000000'||n)::uuid;h:=repeat(n::text,64);
  if not public.grillad_auth_begin(h,false) or not public.grillad_auth_finish(h,u,s,installation,'android') then raise exception 'login %',n;end if;
 end loop;
 for n in 1..5 loop if not public.grillad_auth_begin(repeat('a',64),false) then raise exception 'early throttle';end if;end loop;
 if public.grillad_auth_begin(repeat('a',64),false) then raise exception 'expected throttle';end if;
end $$;
reset role;
do $$begin if (select count(*) from famille_private.account_devices where app_code='grillad' and status='active')<>4 then raise exception 'cross seller eviction';end if;end $$;
-- Profile isolation, revisions and replay on two distinct bound users.
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000011","app_metadata":{}}',true);


-- Entrepreneur candidate: future-month planning, versioned owner rules and seller privacy.
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';u uuid:='b1000000-0000-0000-0000-000000000002';m date:=(date_trunc('month',now() at time zone 'Africa/Douala')+interval '1 month')::date;d date[];v jsonb;rule jsonb;today date:=(now() at time zone 'Africa/Douala')::date;
begin
 d:=array(select m+i from generate_series(0,24) i);
 v:=public.grillad_monthly_goal(o,s,u::text,m,0,100000,d,'Isolated calendar');
 if v->>'revision'<>'1' or v->>'next_target_indicative'<>'4000' or v->>'remaining'<>'100000' then raise exception 'monthly goal division %',v;end if;
 if jsonb_typeof(v->'weeks') is distinct from 'array' or (select sum((x->>'working_days')::integer) from jsonb_array_elements(v->'weeks') x) is distinct from 25::bigint or exists(select 1 from jsonb_array_elements(v->'weeks') x where x->>'confirmed_actual' is not null) then raise exception 'weekly goal calendar/future actual %',v;end if;
 if public.grillad_monthly_goal(o,s,u::text,m,0,100000,d,'Isolated calendar')->>'revision'<>'1' then raise exception 'goal replay';end if;
 begin perform public.grillad_monthly_goal(o,s,u::text,m,0,110000,d,'Stale');raise exception 'goal stale write accepted';exception when serialization_failure then null;end;
 begin perform public.grillad_monthly_goal(o,s,u::text,m,1,110000,array[m,m],'Duplicate');raise exception 'duplicate days accepted';exception when invalid_parameter_value then null;end;
 rule:=jsonb_build_object('effective_from',today,'personal_bp',2500,'reinvest_bp',5000,'reserve_bp',1500,'tax_bp',500,'working_capital_min',20000,'bills_reserve',10000,'reason','Isolated finance');
 v:=public.grillad_financial_policy(o,s,0,rule);
 if v->>'revision'<>'1' or v->'rule'->>'personal_bp'<>'2500' or v->>'effective_revision' is distinct from '1' then raise exception 'financial rule write';end if;
 begin perform public.grillad_financial_policy(o,s,1,rule||'{"personal_bp":9500}'::jsonb);raise exception 'excess distribution accepted';exception when invalid_parameter_value then null;end;
 v:=public.grillad_financial_policy(o,s,1,rule||jsonb_build_object('effective_from',today+1,'personal_bp',2000));
 if v->>'revision' is distinct from '2' or v->>'effective_revision' is distinct from '1' or v->'effective_rule'->>'personal_bp' is distinct from '2500' then raise exception 'future policy became effective early';end if;
 rule:=jsonb_build_object('effective_from',today,'fixed_amount',2000,'fixed_period','day','commission_basis','confirmed_revenue','commission_bp',500,'per_item_amount',0,'objective_bonus',1000,'reason','Isolated compensation');
 v:=public.grillad_compensation_rule(o,s,u,0,rule);
 if v->>'revision'<>'1' or v->'rule'->>'commission_bp'<>'500' or v->>'effective_revision' is distinct from '1' then raise exception 'compensation rule write';end if;
end $test$;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000012","app_metadata":{}}',true);
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';u uuid:='b1000000-0000-0000-0000-000000000002';other uuid:='b1000000-0000-0000-0000-000000000003';m date:=(date_trunc('month',now() at time zone 'Africa/Douala')+interval '1 month')::date;
begin
 if public.grillad_monthly_goal(o,s,u::text,m)->>'amount'<>'100000' then raise exception 'self target missing';end if;
 if public.grillad_compensation_rule(o,s,u)->'rule'->>'commission_bp'<>'500' then raise exception 'self compensation missing';end if;
 begin perform public.grillad_monthly_goal(o,s,other::text,m);raise exception 'other seller target leaked';exception when insufficient_privilege then null;end;
 begin perform public.grillad_monthly_goal(o,s,'site',m);raise exception 'site target leaked';exception when insufficient_privilege then null;end;
 begin perform public.grillad_monthly_goal(o,s,u::text,m,1,1,array[m],'Unauthorized');raise exception 'seller target write';exception when insufficient_privilege then null;end;
 begin perform public.grillad_financial_policy(o,s);raise exception 'owner policy leaked';exception when insufficient_privilege then null;end;
 begin perform public.grillad_compensation_rule(o,s,other);raise exception 'other compensation leaked';exception when insufficient_privilege then null;end;
 begin perform public.grillad_compensation_rule(o,s,u,1,'{}');raise exception 'seller rule write';exception when insufficient_privilege then null;end;
 begin perform public.grillad_monthly_goal(gen_random_uuid(),s,u::text,m);raise exception 'foreign organization';exception when insufficient_privilege then null;end;
end $test$;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000011","app_metadata":{}}',true);

-- The positive paths are deliberately synthetic and transactional. No hosted credentials.
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';v jsonb;
begin
 v:=public.grillad_backup_export(o,s);if v->>'format' is distinct from 'grillad-business-export-v3' or v->>'org' is distinct from o::text or v->>'site' is distinct from s::text then raise exception 'backup envelope';end if;
 if jsonb_typeof(v->'tables'->'sales') is distinct from 'array' or jsonb_typeof(v->'tables'->'backup_preferences') is distinct from 'array' or (v->'tables')?'drive_connections' or (v->'tables')?'drive_states' then raise exception 'backup scope';end if;
 if not public.grillad_drive_begin(o,s,repeat('a',64),'sealed-fixture') then raise exception 'drive state';end if;
 perform public.grillad_backup_preferences(o,s,'off',360,1,1);
 begin perform public.grillad_drive_claim();raise exception 'claim exposed';exception when insufficient_privilege then null;end;
 begin perform public.grillad_central_overview();raise exception 'central exposed';exception when insufficient_privilege then null;end;
end $test$;
reset role;
set role service_role;
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';u uuid:='b1000000-0000-0000-0000-000000000001';v jsonb;
begin
 v:=public.grillad_drive_consume(repeat('a',64));if v->>'actor' is distinct from u::text then raise exception 'state binding';end if;
 begin perform public.grillad_drive_consume(repeat('a',64));raise exception 'state replay';exception when insufficient_privilege then null;end;
 if not public.grillad_drive_connect(o,s,u,'sealed-fixture') then raise exception 'drive connect';end if;
 if public.grillad_drive_claim() is not null then raise exception 'disabled cadence';end if;
end $test$;
reset role;
set role authenticated;
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';begin
 if public.grillad_drive_control(o,s,'now')->>'queued' is distinct from 'true' then raise exception 'queue request';end if;
end $test$;
reset role;
set role service_role;
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';u uuid:='b1000000-0000-0000-0000-000000000001';v jsonb;l uuid;
begin
 v:=public.grillad_drive_claim();l:=(v->>'lease')::uuid;
 if v->>'actor' is distinct from u::text or l is null then raise exception 'missing claim';end if;
 if public.grillad_drive_claim() is not null then raise exception 'duplicate claim';end if;
 begin perform public.grillad_drive_payload(o,s,u,gen_random_uuid());raise exception 'foreign lease';exception when insufficient_privilege then null;end;
 if public.grillad_drive_payload(o,s,u,l)->>'site' is distinct from s::text then raise exception 'payload';end if;
 if not public.grillad_drive_finish(o,s,u,l,v->>'slot',true) or public.grillad_drive_finish(o,s,u,l,v->>'slot',true) then raise exception 'finish replay';end if;
 if public.grillad_drive_claim() is not null then raise exception 'manual replay';end if;
end $test$;
reset role;
set role authenticated;
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';v jsonb;begin
 v:=public.grillad_drive_control(o,s,'status');if v->>'status' is distinct from 'uploaded' or v->>'last_success' is null then raise exception 'missing confirmation';end if;
 perform public.grillad_drive_control(o,s,'disconnect');
 if public.grillad_drive_control(o,s,'status')->>'connected' is distinct from 'false' then raise exception 'disconnect';end if;
end $test$;
reset role;
-- Canonical admin identity from the existing governance contract, fixture only.
create table if not exists famille_core.family_admins(user_id uuid primary key references auth.users(id),status text not null,revoked_at timestamptz);
insert into famille_core.family_admins(user_id,status) values('b1000000-0000-0000-0000-000000000004','active');
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000004',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000014","aal":"aal2","app_metadata":{}}',true);
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';begin
 perform set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000014","aal":"aal1","app_metadata":{}}',true);
 begin perform public.grillad_central_overview();raise exception 'central AAL1 accepted';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000014","aal":"aal2","app_metadata":{}}',true);
 if public.grillad_central_overview()->>'app' is distinct from 'grillad' then raise exception 'central identity';end if;
 if jsonb_array_length(public.grillad_central_clients())<>1 then raise exception 'central directory';end if;
 if public.grillad_central_client_state(o,'active','suspended','Synthetic central test')->>'status' is distinct from 'suspended' then raise exception 'central suspend';end if;
 if public.grillad_central_client_state(o,'suspended','active','Synthetic central test')->>'status' is distinct from 'active' then raise exception 'central resume';end if;
end $test$;
reset role;
-- Recover an actual sale and stock history from the portable snapshot, in this isolated transaction.
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000011","app_metadata":{}}',true);
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';i uuid:=gen_random_uuid();begin
 perform public.grillad_action(o,s,i,'add_item','{"name":"Poulet restauration","family":"Poulet","price":1000,"cost":400}');
 perform public.grillad_action(o,s,gen_random_uuid(),'prepare',jsonb_build_object('item',i,'qty',5));
 perform public.grillad_action(o,s,gen_random_uuid(),'open_cash','{"opening":100}');
 perform public.grillad_action(o,s,gen_random_uuid(),'sell',jsonb_build_object('item',i,'qty',2,'price',1000,'received',2000));
end $test$;
reset role;
\ir ../../scripts/grillad/replay-business-archive.sql
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';archive jsonb;after_restore jsonb;counts jsonb;begin
 insert into grillad_private.attendance_policy(org,site,enabled,latitude,longitude,radius_m,max_accuracy_m,max_age_seconds,photo_retention_days) values(o,s,true,4.05,9.7,100,50,120,30);
 insert into grillad_private.attendance(id,org,site,actor,kind,captured_at,latitude,longitude,accuracy,photo,photo_hash,photo_until) values('b8000000-0000-0000-0000-000000000001',o,s,'b1000000-0000-0000-0000-000000000001','arrival',now(),4.05,9.7,5,decode('0102','hex'),repeat('a',64),now()+interval '1 day');
 insert into grillad_private.backup_preferences(org,site,actor,frequency,local_minute,weekday,monthday) values(o,s,'b1000000-0000-0000-0000-000000000001','weekly',360,1,1) on conflict(org,site,actor) do update set frequency='weekly';
 archive:=grillad_private.backup_data(o,s);
 if jsonb_array_length(archive->'tables'->'backup_preferences')<1 then raise exception 'missing backup preferences';end if;
 if archive->'tables'->'attendance'->0->'photo' is distinct from 'null'::jsonb then raise exception 'photo included';end if;
 if jsonb_array_length(archive->'tables'->'sales')<>1 then raise exception 'restore fixture missing sale';end if;
 begin perform pg_temp.grillad_replay_business(archive,o,s);raise exception 'nonempty target accepted';exception when invalid_parameter_value then null;end;
 begin perform pg_temp.grillad_replay_business(archive,o,gen_random_uuid());raise exception 'foreign archive accepted';exception when invalid_parameter_value then null;end;
 -- Synthetic rollback-only loss simulation. Never execute against a live database.
 delete from grillad_private.backup_preferences where org=o and site=s;
 delete from grillad_private.attendance where org=o and site=s;
 delete from grillad_private.attendance_policy where org=o and site=s;
 delete from grillad_private.cash_receipts where org=o and site=s;
 delete from grillad_private.sales where org=o and site=s;
 delete from grillad_private.preparations where org=o and site=s;
 delete from grillad_private.cash where org=o and site=s;
 delete from grillad_private.items where org=o and site=s;
 counts:=pg_temp.grillad_replay_business(archive,o,s);
 after_restore:=grillad_private.backup_data(o,s);
 if counts->>'sales' is distinct from '1' or after_restore->'tables' is distinct from archive->'tables' then raise exception 'restore data differs';end if;
end $test$;


-- Positive support call lifecycle with the existing canonical identity, agent contract and independent customer.
create table if not exists public.support_agents(user_id uuid primary key references auth.users(id),status text not null);
create table if not exists public.support_agent_permissions(agent_user_id uuid references auth.users(id),permission_code text,revoked_at timestamptz,primary key(agent_user_id,permission_code));
insert into public.support_agents values('b1000000-0000-0000-0000-000000000003','active');
insert into public.support_agent_permissions(agent_user_id,permission_code) select 'b1000000-0000-0000-0000-000000000003',x from unnest(array['queue_view','ticket_view_assigned','ticket_reply']) x;
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000004',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000014","aal":"aal2","app_metadata":{}}',true);
select public.grillad_central_agent_access('b1000000-0000-0000-0000-000000000003',true,'Synthetic support qualification');
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000011","app_metadata":{}}',true);
select public.grillad_support_open('b2000000-0000-0000-0000-000000000001','b3000000-0000-0000-0000-000000000001','b7000000-0000-0000-0000-000000000001','Test appel','Test assistance audio et écran');
do $test$ begin if public.grillad_customer_call('b2000000-0000-0000-0000-000000000001','b3000000-0000-0000-0000-000000000001','b7000000-0000-0000-0000-000000000001','request',null,true)->>'status' is distinct from 'queued' then raise exception 'call request';end if;end $test$;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000003',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000013","aal":"aal2","app_metadata":{}}',true);
do $test$ declare t uuid:='b7000000-0000-0000-0000-000000000001';begin
 begin perform public.grillad_agent_call(t,'accept');raise exception 'unassigned agent accepted';exception when insufficient_privilege then null;end;
 perform public.grillad_agent_thread(t,'claim');
 if public.grillad_agent_call(t,'accept')->>'status' is distinct from 'accepted' then raise exception 'call accept';end if;
end $test$;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000011","app_metadata":{}}',true);
select public.grillad_customer_call('b2000000-0000-0000-0000-000000000001','b3000000-0000-0000-0000-000000000001','b7000000-0000-0000-0000-000000000001','offer','v=0 fixture');
select public.grillad_customer_call('b2000000-0000-0000-0000-000000000001','b3000000-0000-0000-0000-000000000001','b7000000-0000-0000-0000-000000000001','stop_screen');
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000003',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000013","aal":"aal2","app_metadata":{}}',true);
do $test$ declare t uuid:='b7000000-0000-0000-0000-000000000001';v jsonb;begin
 v:=public.grillad_agent_call(t,'read');if v->>'offer' is distinct from 'v=0 fixture' or v->>'screen_stopped' is distinct from 'true' then raise exception 'offer or consent';end if;
 perform public.grillad_agent_call(t,'answer','v=0 answer');
 perform public.grillad_agent_call(t,'end');
 if public.grillad_agent_call(t,'read')->>'status' is distinct from 'idle' then raise exception 'call close';end if;
end $test$;
reset role;


-- Independent test-only organization and owner; no hosted fixture or real payment.
insert into auth.users(id,email) values('b1000000-0000-0000-0000-000000000005','grillad-referral@x.invalid');
insert into auth.sessions(id,user_id) values('b1000000-0000-0000-0000-000000000015','b1000000-0000-0000-0000-000000000005');
insert into famille_core.organizations(id,legal_name,organization_type,status) values('b2000000-0000-0000-0000-000000000005','Referral fixture','retail','active');
insert into famille_core.organization_apps(organization_id,app_id,status) select 'b2000000-0000-0000-0000-000000000005',id,'active' from famille_core.applications where code='grillad';
insert into famille_core.locations(id,organization_id,name) values('b3000000-0000-0000-0000-000000000005','b2000000-0000-0000-0000-000000000005','Referral fixture');
insert into grillad_private.enabled_sites(org,site) values('b2000000-0000-0000-0000-000000000005','b3000000-0000-0000-0000-000000000005');
insert into famille_core.client_app_access(user_id,app_id,status) select 'b1000000-0000-0000-0000-000000000005',id,'granted' from famille_core.applications where code='grillad';
insert into famille_core.memberships(user_id,organization_id,app_id,status) select 'b1000000-0000-0000-0000-000000000005','b2000000-0000-0000-0000-000000000005',id,'active' from famille_core.applications where code='grillad';
insert into famille_core.role_assignments(membership_id,app_id,organization_id,role_code) select id,app_id,organization_id,'owner' from famille_core.memberships where user_id='b1000000-0000-0000-0000-000000000005';
insert into famille_core.subscriptions(organization_id,app_id,plan_id,status,starts_at,ends_at) select 'b2000000-0000-0000-0000-000000000005',app_id,id,'active',now()-interval '1 day',now()+interval '1 day' from famille_core.plans where code='grillad_access_month';
insert into famille_private.account_app_access(user_id,app_code,account_kind,organization_id,location_id,role_code) values('b1000000-0000-0000-0000-000000000005','grillad','professional','b2000000-0000-0000-0000-000000000005',null,'owner');
set role service_role;
do $$begin if not public.grillad_auth_begin(repeat('5',64),false) or not public.grillad_auth_finish(repeat('5',64),'b1000000-0000-0000-0000-000000000005','b1000000-0000-0000-0000-000000000015','b4000000-0000-0000-0000-000000000005','android') then raise exception 'referral owner session';end if;end $$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000011","app_metadata":{}}',true);
select set_config('grillad.fixture.referrer_code',public.grillad_referral('b2000000-0000-0000-0000-000000000001','b3000000-0000-0000-0000-000000000001','generate')->>'code',true);
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000005',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000015","app_metadata":{}}',true);
do $$declare o uuid:='b2000000-0000-0000-0000-000000000005';s uuid:='b3000000-0000-0000-0000-000000000005';v jsonb;c text:=current_setting('grillad.fixture.referrer_code');begin
 v:=public.grillad_referral(o,s,'attach',c);
 if v->>'linked' is distinct from 'true' or public.grillad_referral(o,s,'attach',c)<>v then raise exception 'referral link or replay';end if;
 perform set_config('grillad.fixture.referred_code',public.grillad_referral(o,s,'generate')->>'code',true);
 begin perform public.grillad_referral('b2000000-0000-0000-0000-000000000001','b3000000-0000-0000-0000-000000000001','list');raise exception 'foreign referral access';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000011","app_metadata":{}}',true);
do $$declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';v jsonb;begin
 begin perform public.grillad_referral(o,s,'attach',current_setting('grillad.fixture.referred_code'));raise exception 'referral cycle accepted';exception when insufficient_privilege then null;end;
 v:=public.grillad_referral(o,s,'list');if v->>'referrals'<>'1' or v->>'paid_referrals'<>'0' then raise exception 'unpaid conversion counted';end if;
end $$;
reset role;
-- Explicit synthetic reconciled proof and its negative controls; not a customer debit.
insert into grillad_private.central_requests(id,org,site,actor,kind,details,status,resolved_at,resolution) values('b8100000-0000-0000-0000-000000000005','b2000000-0000-0000-0000-000000000005','b3000000-0000-0000-0000-000000000005','b1000000-0000-0000-0000-000000000005','renewal','{"plan":"grillad_access_month","amount":2000}','processed',now(),'b8200000-0000-0000-0000-000000000005');
insert into famille_core.payment_intents(id,subscription_id,expected_amount_fcfa,channel,status) select 'b8300000-0000-0000-0000-000000000005',id,2000,'fixture','matched' from famille_core.subscriptions where organization_id='b2000000-0000-0000-0000-000000000005';
insert into grillad_private.renewal_payment_links(request_id,intent_id) values('b8100000-0000-0000-0000-000000000005','b8300000-0000-0000-0000-000000000005');
insert into famille_core.payment_matches(id,payment_intent_id,provider,transaction_reference,amount_fcfa,verified_at,status) values('b8200000-0000-0000-0000-000000000005','b8300000-0000-0000-0000-000000000005','fixture','REFERRAL-CI-5',1999,now(),'confirmed');
set role authenticated;
do $$declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';begin
 if public.grillad_referral(o,s,'list')->>'paid_referrals'<>'0' then raise exception 'wrong amount conversion';end if;
end $$;
reset role;
update famille_core.payment_matches set amount_fcfa=2000,verified_at=now()-interval '1 day' where id='b8200000-0000-0000-0000-000000000005';
set role authenticated;
do $$begin if public.grillad_referral('b2000000-0000-0000-0000-000000000001','b3000000-0000-0000-0000-000000000001','list')->>'paid_referrals'<>'0' then raise exception 'prior proof counted';end if;end $$;
reset role;
update famille_core.payment_matches set verified_at=now() where id='b8200000-0000-0000-0000-000000000005';
set role authenticated;
do $$declare v jsonb;begin
 v:=public.grillad_referral('b2000000-0000-0000-0000-000000000001','b3000000-0000-0000-0000-000000000001','list');
 if v->>'paid_referrals'<>'1' or v->>'reward_status'<>'pending_policy' then raise exception 'verified conversion or unauthorized reward';end if;
end $$;
reset role;

-- Agent reply and revocation must preserve messages and deny cross-app access.
insert into famille_core.support_tickets(id,user_id,app_id,subject,description) select 'b7000000-0000-0000-0000-000000000005','b1000000-0000-0000-0000-000000000005',id,'Foreign fixture','Other application support fixture' from famille_core.applications where code='zipple';
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000003',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000013","aal":"aal2","app_metadata":{}}',true);
do $$declare t uuid:='b7000000-0000-0000-0000-000000000001';e uuid:='b7100000-0000-0000-0000-000000000001';v jsonb;begin
 begin perform public.grillad_agent_thread('b7000000-0000-0000-0000-000000000005','claim');raise exception 'foreign app ticket';exception when insufficient_privilege then null;end;
 v:=public.grillad_agent_thread(t,'reply',e,'Agent test response');
 if jsonb_array_length(v->'messages')<>1 or public.grillad_agent_thread(t,'reply',e,'Agent test response')<>v then raise exception 'agent reply replay';end if;
end $$;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000004',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000014","aal":"aal2","app_metadata":{}}',true);
select public.grillad_central_agent_access('b1000000-0000-0000-0000-000000000003',false,'Synthetic agent revocation');
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000003',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000013","aal":"aal2","app_metadata":{}}',true);
do $$begin begin perform public.grillad_agent_queue();raise exception 'revoked queue access';exception when insufficient_privilege then null;end;end $$;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000011","app_metadata":{}}',true);
do $$declare v jsonb;begin v:=public.grillad_support_thread('b2000000-0000-0000-0000-000000000001','b3000000-0000-0000-0000-000000000001','b7000000-0000-0000-0000-000000000001');if jsonb_array_length(v->'messages')<>1 or v->'messages'->0->>'body'<>'Agent test response' then raise exception 'revocation lost conversation';end if;end $$;
reset role;

-- G01: versioned garnish compatibility, synthetic catalogues, no financial mutation.
insert into grillad_private.items(id,org,site,name,family,price,cost,prepared) values
 ('ba000000-0000-0000-0000-000000000001','b2000000-0000-0000-0000-000000000001','b3000000-0000-0000-0000-000000000001','Fixture poisson','Poisson',3500,2000,5),
 ('ba000000-0000-0000-0000-000000000002','b2000000-0000-0000-0000-000000000001','b3000000-0000-0000-0000-000000000001','Fixture plantain','Accompagnements',500,200,4),
 ('ba000000-0000-0000-0000-000000000003','b2000000-0000-0000-0000-000000000005','b3000000-0000-0000-0000-000000000005','Fixture tierce','Accompagnements',700,300,3);
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000011","app_metadata":{}}',true);
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';p uuid:='ba000000-0000-0000-0000-000000000001';g uuid:='ba000000-0000-0000-0000-000000000002';f uuid:='ba000000-0000-0000-0000-000000000003';rules jsonb;v jsonb;
begin
 rules:=jsonb_build_array(jsonb_build_object('item',g,'min',0,'max',3));
 if public.grillad_garnish_rules(o,s,p)->>'configured' is distinct from 'false' then raise exception 'unexpected implicit configuration';end if;
 v:=public.grillad_garnish_rules(o,s,p,0,rules);
 if v->>'revision' is distinct from '1' or v->'options'->0->>'price' is distinct from '500' or v->'options'->0->>'remaining' is distinct from '4' then raise exception 'garnish revision/read';end if;
 begin perform public.grillad_garnish_rules(o,s,p,0,rules);raise exception 'stale revision accepted';exception when serialization_failure then null;end;
 begin perform public.grillad_garnish_rules(o,s,p,1,rules||rules);raise exception 'duplicate accepted';exception when invalid_parameter_value then null;end;
 begin perform public.grillad_garnish_rules(o,s,p,1,jsonb_build_array(jsonb_build_object('item',f,'min',0,'max',2)));raise exception 'foreign item accepted';exception when invalid_parameter_value then null;end;
 begin perform public.grillad_garnish_rules(o,s,p,1,jsonb_build_array(jsonb_build_object('item',p,'min',0,'max',2)));raise exception 'grillade as garnish accepted';exception when invalid_parameter_value then null;end;
 begin perform public.grillad_garnish_rules(o,s,p,1,jsonb_build_array(jsonb_build_object('item',g,'min',4,'max',2)));raise exception 'invalid bounds accepted';exception when invalid_parameter_value then null;end;
 begin perform public.grillad_garnish_rules(o,s,p,1,rules||'[{"item":"ba000000-0000-0000-0000-000000000002","min":0,"max":2,"price":0}]'::jsonb);raise exception 'price override accepted';exception when invalid_parameter_value then null;end;
end $test$;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000012","app_metadata":{}}',true);
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';p uuid:='ba000000-0000-0000-0000-000000000001';
begin
 if public.grillad_garnish_rules(o,s,p)->>'revision' is distinct from '1' then raise exception 'seller read missing';end if;
 begin perform public.grillad_garnish_rules(o,s,p,1,'[]');raise exception 'seller write accepted';exception when insufficient_privilege then null;end;
 begin perform public.grillad_garnish_rules('b2000000-0000-0000-0000-000000000005','b3000000-0000-0000-0000-000000000005','ba000000-0000-0000-0000-000000000003');raise exception 'foreign site leaked';exception when insufficient_privilege then null;end;
 begin perform count(*) from grillad_private.garnish_rule_versions;raise exception 'direct access granted';exception when insufficient_privilege then null;end;
end $test$;
reset role;
update grillad_private.items set active=false where id='ba000000-0000-0000-0000-000000000002';
set role authenticated;
do $test$ declare v jsonb;
begin
 v:=public.grillad_garnish_rules('b2000000-0000-0000-0000-000000000001','b3000000-0000-0000-0000-000000000001','ba000000-0000-0000-0000-000000000001');
 if v->'options'->0->>'active' is distinct from 'false' or v->'options'->0->>'price' is not null then raise exception 'inactive garnish offered';end if;
end $test$;
reset role;
select 'GARNISH_CONFIGURATION_ASSERTIONS_PASS';
-- G02: explicit paid association, same stock/receipt/cancellation engine.
update grillad_private.items set active=true where id='ba000000-0000-0000-0000-000000000002';
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000011","app_metadata":{}}',true);
select public.grillad_garnish_rules('b2000000-0000-0000-0000-000000000001','b3000000-0000-0000-0000-000000000001','ba000000-0000-0000-0000-000000000001',1,'[{"item":"ba000000-0000-0000-0000-000000000002","min":1,"max":2}]');
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000012","app_metadata":{}}',true);
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';e uuid:='bb000000-0000-0000-0000-000000000001';p uuid:='ba000000-0000-0000-0000-000000000001';g uuid:='ba000000-0000-0000-0000-000000000002';payload jsonb;v jsonb;
begin
 payload:=jsonb_build_object('primary',jsonb_build_object('item',p,'qty',2,'price',3500),'sides',jsonb_build_array(jsonb_build_object('item',g,'qty',2,'price',500)),'revision',2,'received',8000,'method','cash');
 begin perform public.grillad_sell_garnish_basket(o,s,gen_random_uuid(),payload||'{"revision":1}');raise exception 'stale association accepted';exception when serialization_failure then null;end;
 begin perform public.grillad_sell_garnish_basket(o,s,gen_random_uuid(),payload||'{"sides":[],"received":7000}');raise exception 'missing mandatory garnish accepted';exception when invalid_parameter_value then null;end;
 begin perform public.grillad_sell_garnish_basket(o,s,gen_random_uuid(),jsonb_set(payload,'{sides,0,qty}','5'));raise exception 'max exceeded';exception when invalid_parameter_value then null;end;
 begin perform public.grillad_sell_garnish_basket(o,s,gen_random_uuid(),jsonb_set(payload,'{sides,0,price}','0'));raise exception 'free price injected';exception when invalid_parameter_value then null;end;
 begin perform public.grillad_sell_garnish_basket(o,s,gen_random_uuid(),payload||'{"received":7999}');raise exception 'incorrect receipt accepted';exception when invalid_parameter_value then null;end;
 v:=public.grillad_sell_garnish_basket(o,s,e,payload);
 if v->>'association_confirmed' is distinct from 'true' or v->>'total' is distinct from '8000' or public.grillad_sell_garnish_basket(o,s,e,payload)<>v then raise exception 'garnish sale/replay';end if;
 begin perform public.grillad_sell_garnish_basket(o,s,e,payload||'{"received":8001}');raise exception 'changed replay accepted';exception when invalid_parameter_value then null;end;
 begin perform public.grillad_action(o,s,gen_random_uuid(),'cancel_basket',jsonb_build_object('sale',e,'reason','Unauthorized'));raise exception 'seller cancellation';exception when insufficient_privilege then null;end;
end $test$;
reset role;
do $test$ declare e uuid:='bb000000-0000-0000-0000-000000000001';begin
 if (select count(*) from grillad_private.sales where direct_order=e)<>2 or (select sum(total) from grillad_private.sales where direct_order=e) is distinct from 8000::numeric or (select count(*) from grillad_private.cash_receipts where id=e and amount=8000)<>1 or (select count(*) from grillad_private.garnish_baskets where event=e)<>1 then raise exception 'duplicate or missing financial records';end if;
 if (select sold from grillad_private.items where id='ba000000-0000-0000-0000-000000000002')<>2 then raise exception 'garnish stock incorrect';end if;
end $test$;
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000011","app_metadata":{}}',true);
select public.grillad_action('b2000000-0000-0000-0000-000000000001','b3000000-0000-0000-0000-000000000001',gen_random_uuid(),'cancel_basket','{"sale":"bb000000-0000-0000-0000-000000000001","reason":"Fixture cancellation"}');
reset role;
do $test$ declare e uuid:='bb000000-0000-0000-0000-000000000001';begin
 if (select count(*) from grillad_private.sales where direct_order=e and cancelled_at is not null)<>2 or (select count(*) from grillad_private.cash_receipts where id=e and reversed_at is not null)<>1 or (select sold from grillad_private.items where id='ba000000-0000-0000-0000-000000000002')<>0 or (select count(*) from grillad_private.garnish_baskets where event=e)<>1 then raise exception 'garnish cancellation symmetry';end if;
end $test$;
select 'GARNISH_PAID_ASSOCIATION_ASSERTIONS_PASS';
-- C02 multiple paid compositions with shared SKU, single stock/receipt and durable allocation.
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000012","app_metadata":{}}',true);
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';e uuid:='bb000000-0000-0000-0000-000000000002';p uuid:='ba000000-0000-0000-0000-000000000001';g uuid:='ba000000-0000-0000-0000-000000000002';c jsonb;payload jsonb;v jsonb;
begin
 c:=jsonb_build_object('primary',jsonb_build_object('item',p,'qty',1,'price',3500),'sides',jsonb_build_array(jsonb_build_object('item',g,'qty',1,'price',500)),'revision',2);
 payload:=jsonb_build_object('compositions',jsonb_build_array(c,c),'received',8000,'method','cash');
 begin perform public.grillad_sell_garnish_basket(o,s,gen_random_uuid(),jsonb_set(payload,'{compositions,1,revision}','1'));raise exception 'stale second composition accepted';exception when serialization_failure then null;end;
 begin perform public.grillad_sell_garnish_basket(o,s,gen_random_uuid(),jsonb_set(payload,'{compositions,1,sides}','[]'));raise exception 'missing second garnish accepted';exception when invalid_parameter_value then null;end;
 v:=public.grillad_sell_garnish_basket(o,s,e,payload);
 if v->>'total' is distinct from '8000' or v->>'lines' is distinct from '2' or jsonb_array_length(v->'compositions') is distinct from 2 or public.grillad_sell_garnish_basket(o,s,e,payload) is distinct from v then raise exception 'multi association replay %',v;end if;
 begin perform count(*) from grillad_private.garnish_basket_allocations;raise exception 'allocation exposed';exception when insufficient_privilege then null;end;
end $test$;
reset role;
do $test$ declare e uuid:='bb000000-0000-0000-0000-000000000002';begin
 if (select count(*) from grillad_private.garnish_basket_allocations where event=e)<>2 or (select count(*) from grillad_private.sales where direct_order=e)<>2 or (select count(*) from grillad_private.cash_receipts where id=e and amount=8000)<>1 or (select sold from grillad_private.items where id='ba000000-0000-0000-0000-000000000002')<>2 then raise exception 'multi composition persistence/stock/receipt';end if;
end $test$;
select set_config('grillad.test_commission_sale',(select id::text from grillad_private.sales where direct_order='bb000000-0000-0000-0000-000000000002' and item='ba000000-0000-0000-0000-000000000002'),true);
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000012","app_metadata":{}}',true);
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';e uuid:=current_setting('grillad.test_commission_sale')::uuid;
begin
 if public.grillad_commission_sale(o,s,e,false)->>'estimated' is distinct from '50' then raise exception 'own commission estimate';end if;
 begin perform public.grillad_commission_sale(o,s,e,true);raise exception 'seller accrual accepted';exception when insufficient_privilege then null;end;
 begin perform count(*) from grillad_private.commission_journal;raise exception 'direct commission journal access';exception when insufficient_privilege then null;end;
end $test$;
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000011","app_metadata":{}}',true);
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';g uuid:='ba000000-0000-0000-0000-000000000002';d date:=(now() at time zone 'Africa/Douala')::date;v jsonb;
begin
 v:=public.grillad_report(o,s,d,d,false,'Accompagnements',null,g);
 if v->>'ca' is distinct from '1000' or v->>'cost' is distinct from '400' or v->>'quantity' is distinct from '2' then raise exception 'garnish reporting %',v;end if;
 v:=public.grillad_commission_sale(o,s,current_setting('grillad.test_commission_sale')::uuid,false);
 if v->>'state' is distinct from 'estimated' or v->>'estimated' is distinct from '50' or v->>'accrued' is not null then raise exception 'commission estimate %',v;end if;
 v:=public.grillad_commission_sale(o,s,current_setting('grillad.test_commission_sale')::uuid,true);
 if v->>'state' is distinct from 'accrued' or v->>'net_journal' is distinct from '50' or v->>'paid' is not null or v is distinct from public.grillad_commission_sale(o,s,current_setting('grillad.test_commission_sale')::uuid,true) then raise exception 'commission accrual/replay %',v;end if;
 v:=public.grillad_commission_settlement(o,s,current_setting('grillad.test_commission_sale')::uuid,'bb100000-0000-0000-0000-000000000001','due',50,'Fixture due',null);
 if v->>'outstanding_declared' is distinct from '50' then raise exception 'due not approved %',v;end if;
 v:=public.grillad_commission_settlement(o,s,current_setting('grillad.test_commission_sale')::uuid,'bb100000-0000-0000-0000-000000000002','payment_declared',20,'Fixture payment',null);
 if v->>'declared_paid' is distinct from '20' or v->>'paid_verified' is not null or v->>'outstanding_declared' is distinct from '30' then raise exception 'documentary partial settlement %',v;end if;
 if public.grillad_commission_settlement(o,s,current_setting('grillad.test_commission_sale')::uuid,'bb100000-0000-0000-0000-000000000002','payment_declared',20,'Fixture payment',null) is distinct from v then raise exception 'settlement replay';end if;
 begin perform public.grillad_commission_settlement(o,s,current_setting('grillad.test_commission_sale')::uuid,gen_random_uuid(),'payment_declared',31,'Excess',null);raise exception 'overpayment allowed';exception when invalid_parameter_value then null;end;
 v:=public.grillad_commission_statement(o,s,d,d,'b1000000-0000-0000-0000-000000000002');
 if v->>'commission_journal_net' is distinct from '50' or v->>'payment_declared' is distinct from '20' or v->>'payment_verified' is not null then raise exception 'journal consolidation %',v;end if;
 perform public.grillad_action(o,s,gen_random_uuid(),'cancel_basket','{"sale":"bb000000-0000-0000-0000-000000000002","reason":"Fixture multi cancellation"}');
 v:=public.grillad_report(o,s,d,d,false,'Accompagnements',null,g);
 if v->>'ca' is distinct from '0' then raise exception 'cancelled garnish in report %',v;end if;
 v:=public.grillad_commission_sale(o,s,current_setting('grillad.test_commission_sale')::uuid,false);
 if v->>'state' is distinct from 'reversal_required' then raise exception 'cancellation not flagged %',v;end if;
 v:=public.grillad_commission_sale(o,s,current_setting('grillad.test_commission_sale')::uuid,true);
 if v->>'state' is distinct from 'reversed' or v->>'net_journal' is distinct from '0' or v->>'reversed' is distinct from '-50' or v is distinct from public.grillad_commission_sale(o,s,current_setting('grillad.test_commission_sale')::uuid,true) then raise exception 'commission reversal/replay %',v;end if;
 v:=public.grillad_commission_settlement(o,s,current_setting('grillad.test_commission_sale')::uuid);
 if v->>'review_required' is distinct from 'true' or v->>'declared_paid' is distinct from '20' then raise exception 'cancelled payment hidden %',v;end if;
 v:=public.grillad_commission_settlement(o,s,current_setting('grillad.test_commission_sale')::uuid,'bb100000-0000-0000-0000-000000000003','declaration_reversed',20,'Fixture correction','bb100000-0000-0000-0000-000000000002');
 if v->>'declared_paid' is distinct from '0' or v->>'paid_verified' is not null then raise exception 'documentary reversal %',v;end if;
end $test$;
reset role;
do $test$ declare e uuid:='bb000000-0000-0000-0000-000000000002';begin
 if (select count(*) from grillad_private.garnish_basket_allocations where event=e)<>2 or (select count(*) from grillad_private.sales where direct_order=e and cancelled_at is not null)<>2 or (select count(*) from grillad_private.cash_receipts where id=e and reversed_at is not null)<>1 or (select sold from grillad_private.items where id='ba000000-0000-0000-0000-000000000002')<>0 then raise exception 'multi composition cancellation symmetry';end if;
end $test$;
select 'GARNISH_MULTI_PAID_REPORT_ASSERTIONS_PASS';
do $test$ begin
 if (select count(*) from grillad_private.commission_journal where sale=current_setting('grillad.test_commission_sale')::uuid)<>2 then raise exception 'commission duplicate posting';end if;
end $test$;
select 'GRILLAD_COMMISSION_JOURNAL_ASSERTIONS_PASS';
select 'GRILLAD_COMMISSION_SETTLEMENT_ASSERTIONS_PASS';
-- Freeze a goal configured before today's opening; a subsequent revision must not alter that day's target.
insert into grillad_private.service_policy(org,site,start_minute,effective_from,enabled)
values('b2000000-0000-0000-0000-000000000001','b3000000-0000-0000-0000-000000000001',0,date_trunc('month',now() at time zone 'Africa/Douala')::date,true)
on conflict(org,site) do update set start_minute=0,effective_from=excluded.effective_from,enabled=true;
insert into grillad_private.monthly_goal_versions(org,site,subject,month_start,revision,amount,work_days,reason,changed_by,changed_at)
values('b2000000-0000-0000-0000-000000000001','b3000000-0000-0000-0000-000000000001','site',date_trunc('month',now() at time zone 'Africa/Douala')::date,1,4000,array[(now() at time zone 'Africa/Douala')::date],'Fixture opening','b1000000-0000-0000-0000-000000000001',((now() at time zone 'Africa/Douala')::date::timestamp at time zone 'Africa/Douala')-interval '1 minute');
set role service_role;
do $test$ begin
 if (public.grillad_goal_opening_tick(100)->>'recorded')::integer<1 then raise exception 'goal opening scheduled sweep did not freeze';end if;
 if public.grillad_goal_opening_tick(100)->>'recorded' is distinct from '0' then raise exception 'goal opening sweep replay';end if;
end $test$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000011","app_metadata":{}}',true);
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';d date:=(now() at time zone 'Africa/Douala')::date;m date:=date_trunc('month',d::timestamp)::date;v jsonb;
begin
 v:=public.grillad_monthly_goal(o,s,'site',m);
 if v->'opening'->>'state' is distinct from 'frozen' or v->>'today_target_frozen' is distinct from '4000' then raise exception 'goal opening freeze %',v;end if;
 v:=public.grillad_monthly_goal(o,s,'site',m,1,8000,array[d],'Fixture prospective revision');
 if v->>'revision' is distinct from '2' or v->>'today_target_frozen' is distinct from '4000' or v->'opening'->>'revision' is distinct from '1' then raise exception 'historical goal rewritten %',v;end if;
 begin perform count(*) from grillad_private.goal_openings;raise exception 'opening table exposed';exception when insufficient_privilege then null;end;
 begin perform public.grillad_goal_opening_tick(100);raise exception 'opening job exposed';exception when insufficient_privilege then null;end;
 begin perform public.grillad_network_monthly_goals(o,s,m);raise exception 'network outside entitlement accepted';exception when insufficient_privilege then null;end;
end $test$;
reset role;
select 'GRILLAD_GOAL_OPENING_ASSERTIONS_PASS';
-- Commercial extension: real net amounts, owner-approved offers, planning and documentary dues.
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000011","app_metadata":{}}',true);
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';u uuid:='b1000000-0000-0000-0000-000000000002';p uuid:='ba000000-0000-0000-0000-000000000001';g uuid:='ba000000-0000-0000-0000-000000000002';offer uuid:='bd000000-0000-0000-0000-000000000001';l jsonb;v jsonb;m date:=(date_trunc('month',now() at time zone 'Africa/Douala')+interval '1 month')::date;days jsonb;
begin
 l:=jsonb_build_array(jsonb_build_object('item',p,'qty',1,'catalog_price',3500,'net_price',3500),jsonb_build_object('item',g,'qty',1,'catalog_price',500,'net_price',0));
 v:=public.grillad_offers(o,s,offer,0,jsonb_build_object('label','Fixture gift','kind','gift','active',true,'lines',l));
 if v->'offers'->0->>'net_total' is distinct from '3500' or v->'offers'->0->>'gross_total' is distinct from '4000' then raise exception 'gift pricing %',v;end if;
 begin perform public.grillad_offers(o,s,offer,1,jsonb_build_object('label','Bad','kind','gift','active',true,'lines',jsonb_set(l,'{0,net_price}','0')));raise exception 'zero receipt accepted';exception when invalid_parameter_value then null;end;
 begin perform public.grillad_offers(o,s,offer,0,jsonb_build_object('label','Stale','kind','gift','active',true,'lines',l));raise exception 'stale offer accepted';exception when serialization_failure then null;end;
 v:=public.grillad_offers(o,s,'bd000000-0000-0000-0000-000000000002',0,jsonb_build_object('label','Fixture formula','kind','formula','active',true,'lines',jsonb_set(l,'{1,net_price}','250')));
 if v->'offers'->0->>'net_total' is distinct from '3750' then raise exception 'formula price';end if;
 v:=public.grillad_offers(o,s,'bd000000-0000-0000-0000-000000000003',0,jsonb_build_object('label','Fixture discount','kind','discount','active',true,'lines',jsonb_set(l,'{1,net_price}','400')));
 if v->'offers'->0->>'net_total' is distinct from '3900' then raise exception 'discount price';end if;
 v:=public.grillad_envelopes(o,s,100000,20000);
 if v->>'configured' is distinct from 'true' or v->>'capital' is distinct from '20000' or v->>'bills' is distinct from '10000' or v->>'personnel' is distinct from '20000' or (select sum((v->>k)::bigint) from unnest(array['capital','bills','personnel','owner_draw','reinvestment','reserve','tax','retained']) k)<>100000 then raise exception 'envelope reconciliation %',v;end if;
 select jsonb_agg(jsonb_build_object('day',m+i,'state',case when i<20 then 'work' else 'rest' end,'start_minute',case when i<20 then 600 end,'end_minute',case when i<20 then 1320 end) order by i) into days from generate_series(0,(m+interval '1 month - 1 day')::date-m)i;
 v:=public.grillad_roster(o,s,u,m,0,days);
 if v->>'goal_synchronized' is distinct from 'true' or v->>'revision' is distinct from '1' then raise exception 'roster synchronization %',v;end if;
 v:=public.grillad_monthly_goal(o,s,u::text,m);
 if jsonb_array_length(v->'work_days')<>20 then raise exception 'goal work days not updated %',v;end if;
 v:=public.grillad_team_bonus(o,s,m,0,30001,array[u,'b1000000-0000-0000-0000-000000000003'::uuid]);
 if v->>'pool' is distinct from '30001' or jsonb_array_length(v->'employees')<>2 then raise exception 'team bonus rule %',v;end if;
end $test$;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000002',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000012","app_metadata":{}}',true);
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';u uuid:='b1000000-0000-0000-0000-000000000002';e uuid:='bd100000-0000-0000-0000-000000000001';offer uuid:='bd000000-0000-0000-0000-000000000001';payload jsonb;v jsonb;m date:=(date_trunc('month',now() at time zone 'Africa/Douala')+interval '1 month')::date;
begin
 payload:=jsonb_build_object('offer',offer,'revision',1,'received',3500,'method','cash');
 begin perform public.grillad_sell_offer(o,s,gen_random_uuid(),payload||'{"received":3499}');raise exception 'bad net receipt accepted';exception when invalid_parameter_value then null;end;
 begin perform public.grillad_sell_offer(o,s,gen_random_uuid(),payload||'{"revision":2}');raise exception 'stale quote accepted';exception when invalid_parameter_value then null;end;
 v:=public.grillad_sell_offer(o,s,e,payload);
 if v->>'total' is distinct from '3500' or v->>'discount' is distinct from '500' or public.grillad_sell_offer(o,s,e,payload) is distinct from v then raise exception 'offer sell/replay %',v;end if;
 begin perform public.grillad_offers(o,s,offer,1,'{}');raise exception 'seller configured offer';exception when insufficient_privilege then null;end;
 begin perform public.grillad_envelopes(o,s,100000,0);raise exception 'seller envelope access';exception when insufficient_privilege then null;end;
 begin perform public.grillad_roster(o,s,'b1000000-0000-0000-0000-000000000003',m);raise exception 'other roster leaked';exception when insufficient_privilege then null;end;
 begin perform public.grillad_team_bonus(o,s,m);raise exception 'seller team pool access';exception when insufficient_privilege then null;end;
 begin perform public.grillad_payroll_award(o,s,u,'fixed',m,m,gen_random_uuid(),1);raise exception 'seller approves wages';exception when insufficient_privilege then null;end;
 begin perform count(*) from grillad_private.payroll_awards;raise exception 'payroll journal leaked';exception when insufficient_privilege then null;end;
end $test$;
reset role;
do $test$ declare e uuid:='bd100000-0000-0000-0000-000000000001';begin
 if (select sum(total) from grillad_private.sales where direct_order=e) is distinct from 3500::numeric or (select count(*) from grillad_private.sales where direct_order=e and price=0 and qty=1 and cost=200)<>1 or (select count(*) from grillad_private.cash_receipts where id=e and amount=3500)<>1 or (select sold from grillad_private.items where id='ba000000-0000-0000-0000-000000000002')<>1 then raise exception 'gift stock/receipt mismatch';end if;
end $test$;
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000011","app_metadata":{}}',true);
select public.grillad_action('b2000000-0000-0000-0000-000000000001','b3000000-0000-0000-0000-000000000001',gen_random_uuid(),'cancel_basket','{"sale":"bd100000-0000-0000-0000-000000000001","reason":"Fixture commercial cancellation"}');
reset role;
do $test$ declare e uuid:='bd100000-0000-0000-0000-000000000001';begin
 if (select count(*) from grillad_private.sales where direct_order=e and cancelled_at is not null)<>2 or (select count(*) from grillad_private.cash_receipts where id=e and reversed_at is not null)<>1 or (select sold from grillad_private.items where id='ba000000-0000-0000-0000-000000000002')<>0 then raise exception 'offer cancellation mismatch';end if;
end $test$;
select 'GRILLAD_COMMERCIAL_OFFER_ROSTER_ENVELOPE_ASSERTIONS_PASS';
-- Historic synthetic evidence for fixed wages and collective bonus, isolated rollback only.
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';u uuid:='b1000000-0000-0000-0000-000000000002';owner_id uuid:='b1000000-0000-0000-0000-000000000001';m date:=(date_trunc('month',now() at time zone 'Africa/Douala')-interval '1 month')::date;last_d date:=(m+interval '1 month - 1 day')::date;lo timestamptz;hi timestamptz;days jsonb;ar uuid:=gen_random_uuid();dp uuid:=gen_random_uuid();
begin
 update grillad_private.service_policy set effective_from=m where org=o and site=s;
 lo:=m::timestamp at time zone 'Africa/Douala';hi:=(m+1)::timestamp at time zone 'Africa/Douala';
 select jsonb_agg(jsonb_build_object('day',m+i,'state',case when i=0 then 'work' else 'rest' end,'start_minute',case when i=0 then 600 end,'end_minute',case when i=0 then 1320 end) order by i) into days from generate_series(0,last_d-m)i;
 insert into grillad_private.roster_versions values(o,s,u,m,1,days,owner_id,lo-interval '1 day');
 insert into grillad_private.compensation_rule_versions values(o,s,u,99,m,2000,'day','confirmed_revenue',500,0,1000,'Fixture payroll',owner_id,lo-interval '1 day');
 insert into grillad_private.attendance(id,org,site,actor,kind,captured_at,latitude,longitude,accuracy,photo_hash,photo_until,paired_arrival) values(ar,o,s,u,'arrival',lo+interval '10 hours',0,0,1,repeat('a',64),hi,null),(dp,o,s,u,'departure',lo+interval '22 hours',0,0,1,repeat('b',64),hi,ar);
 insert into grillad_private.monthly_goal_versions values(o,s,'site',m,1,1,array[m],'Fixture bonus',owner_id,lo-interval '1 day');
 insert into grillad_private.monthly_goal_versions values(o,s,u::text,m,1,1,array[m],'Fixture individual',owner_id,lo-interval '1 day');
 insert into grillad_private.daily_summary values(o,s,m,1,lo,hi,'{"provisional":false}',hi);
 insert into grillad_private.team_bonus_versions values(o,s,m,1,30001,array[u,'b1000000-0000-0000-0000-000000000003'::uuid],owner_id,lo-interval '1 day');
 -- A historical confirmed sale for the synthetic closed period, using existing fixture cash and item.
 insert into grillad_private.sales(id,org,site,item,cash,actor,qty,price,cost,created_at) select gen_random_uuid(),o,s,'ba000000-0000-0000-0000-000000000001',c.id,u,1,3500,2000,lo+interval '12 hours' from grillad_private.cash c where c.org=o and c.site=s limit 1;
end $test$;
set role authenticated;
select set_config('request.jwt.claim.sub','b1000000-0000-0000-0000-000000000001',true);
select set_config('request.jwt.claims','{"session_id":"b1000000-0000-0000-0000-000000000011","app_metadata":{}}',true);
do $test$ declare o uuid:='b2000000-0000-0000-0000-000000000001';s uuid:='b3000000-0000-0000-0000-000000000001';u uuid:='b1000000-0000-0000-0000-000000000002';m date:=(date_trunc('month',now() at time zone 'Africa/Douala')-interval '1 month')::date;last_d date:=(m+interval '1 month - 1 day')::date;e uuid:=gen_random_uuid();v jsonb;
begin
 v:=public.grillad_payroll_award(o,s,u,'fixed',m,m);
 if v->>'state' is distinct from 'ready' or v->>'amount' is distinct from '2000' then raise exception 'fixed due %',v;end if;
 v:=public.grillad_payroll_award(o,s,u,'fixed',m,m,e,2000);
 if v->>'state' is distinct from 'approved' or v->>'paid' is not null or public.grillad_payroll_award(o,s,u,'fixed',m,m,e,2000) is distinct from v then raise exception 'fixed approval/replay %',v;end if;
 begin perform public.grillad_payroll_award(o,s,u,'fixed',m,m,gen_random_uuid(),2000);raise exception 'duplicate wage';exception when invalid_parameter_value then null;end;
 v:=public.grillad_payroll_award(o,s,u,'individual_bonus',m,last_d);
 if v->>'amount' is distinct from '1000' then raise exception 'individual bonus %',v;end if;
 v:=public.grillad_payroll_award(o,s,u,'collective_bonus',m,last_d,gen_random_uuid(),15001);
 if v->>'amount' is distinct from '15001' or v->>'state' is distinct from 'approved' then raise exception 'collective bonus %',v;end if;
 v:=public.grillad_payroll_award(o,s,'b1000000-0000-0000-0000-000000000003','collective_bonus',m,last_d,gen_random_uuid(),15000);
 if v->>'amount' is distinct from '15000' or v->>'paid' is not null then raise exception 'collective remainder %',v;end if;
end $test$;
reset role;
select 'GRILLAD_FIXED_AND_COLLECTIVE_PAYROLL_ASSERTIONS_PASS';
rollback;
