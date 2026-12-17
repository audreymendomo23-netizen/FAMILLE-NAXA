\set ON_ERROR_STOP on
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create table public.zp_orders(id uuid primary key,request_id uuid,org_id uuid,site_id uuid,status text);
create table public.zp_site_scopes(member_id uuid,org_id uuid,site_id uuid);
create table public.zp_sites(id uuid,org_id uuid,active boolean);
create table public.zp_members(id uuid,org_id uuid,role_code text,active boolean,reset_pending boolean);
create table public.zp_sessions(id uuid primary key,member_id uuid,access_hash text,access_until timestamptz,revoked boolean);
\ir ../../docs/apps/zipple/order-push.candidate.sql
\ir ../../docs/apps/zipple/order-push-dispatch.candidate.sql
begin;
insert into public.zp_members values('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','manager',true,false);
insert into public.zp_sites values('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000002',true);
insert into public.zp_site_scopes values('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003');
set constraints all immediate;
insert into public.zp_orders values('00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003','received');
do $$ begin
 if exists(select 1 from zipple_push_private.order_outbox) then raise exception 'unscoped order queued'; end if;
end $$;
insert into zipple_push_private.pilot(request_id,org_id,site_id,recipient_id,expires_at)
values('00000000-0000-4000-8000-000000000021','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001',now()+interval '2 hours');
insert into public.zp_orders values
 ('00000000-0000-4000-8000-000000000020','00000000-0000-4000-8000-000000000021','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003','received'),
 ('00000000-0000-4000-8000-000000000030','00000000-0000-4000-8000-000000000021','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000004','received'),
 ('00000000-0000-4000-8000-000000000040','00000000-0000-4000-8000-000000000021','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003','cancelled');
insert into public.zp_sessions values
 ('00000000-0000-4000-8000-000000000055','00000000-0000-4000-8000-000000000001',repeat('a',64),now()+interval '1 hour',false),
 ('00000000-0000-4000-8000-000000000056','00000000-0000-4000-8000-000000000001',repeat('b',64),now()+interval '1 hour',false);
update zipple_push_private.pilot set device_session_id='00000000-0000-4000-8000-000000000055',
 token_sha256=encode(sha256(convert_to('synthetic_test_device_token','UTF8')),'hex');
do $$ begin
 if has_function_privilege('authenticated','public.zp_order_push_claim()','EXECUTE')
 or has_function_privilege('anon','public.zp_order_push_register(text,text)','EXECUTE')
 then raise exception 'push RPC exposed'; end if;
end $$;
set role service_role;
do $$
declare first_claim record;
begin
 if public.zp_order_push_register(repeat('b',64),'synthetic_test_device_token')
 or public.zp_order_push_register(repeat('a',64),'synthetic_other_device_token')
 then raise exception 'unapproved device enrolled';end if;
 if not public.zp_order_push_register(repeat('a',64),'synthetic_test_device_token') then raise exception 'eligible device denied';end if;
 select * into first_claim from public.zp_order_push_claim();
 if first_claim.event_id is distinct from '00000000-0000-4000-8000-000000000020'::uuid
  or first_claim.device_token is distinct from 'synthetic_test_device_token' then raise exception 'wrong pilot target';end if;
 if exists(select 1 from public.zp_order_push_claim()) then raise exception 'duplicate dispatch';end if;
 if not public.zp_order_push_finish(first_claim.event_id,'accepted') then raise exception 'failure to record outcome';end if;
 if public.zp_order_push_finish(first_claim.event_id,'unknown') then raise exception 'terminal status rewritten';end if;
end $$;
reset role;
update public.zp_orders set status='preparing' where id='00000000-0000-4000-8000-000000000020';
update public.zp_members set active=false;
insert into public.zp_orders values('00000000-0000-4000-8000-000000000050','00000000-0000-4000-8000-000000000021','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003','received');
do $$ begin
 if (select count(*) from zipple_push_private.order_outbox)<>1
 or not exists(select 1 from zipple_push_private.order_outbox
    where order_id='00000000-0000-4000-8000-000000000020'
    and recipient_id='00000000-0000-4000-8000-000000000001')
 or has_table_privilege('authenticated','zipple_push_private.order_outbox','SELECT')
 or has_table_privilege('anon','zipple_push_private.pilot','SELECT')
 then raise exception 'private queue scope mismatch'; end if;
end $$;
rollback;
select 'ZIPPLE_ORDER_PUSH_QUEUE_ISOLATED_PASS' as verdict;
