-- Run only in a disposable PostgreSQL database.
create role anon;
create role authenticated;
create role service_role;
create schema auth;
create table auth.sessions(id uuid primary key,user_id uuid not null,not_after timestamptz);
create table public.ly_auth_accounts(id uuid primary key,auth_user_id uuid,active boolean,reset_pending boolean);
create table public.ly_auth_legal_documents(kind text,version text,locale text,body text,approved boolean,primary key(kind,version,locale));
\ir ../../../../supabase/drafts/loyable_entry_legal_notice_v1.sql
begin;
insert into public.ly_auth_accounts values ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',true,false);
insert into auth.sessions values ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',now()+interval '1 hour');
insert into public.ly_auth_legal_documents values
 ('terms','2026-11-v1','fr','CGU de recette',true),('privacy','2026-11-v1','fr','Notice de recette',false);
do $$begin
 if has_function_privilege('authenticated','public.ly_auth_record_entry_notice(uuid,uuid,uuid,text,text)','execute') or
    has_function_privilege('anon','public.ly_auth_record_entry_notice(uuid,uuid,uuid,text,text)','execute')
 then raise exception 'ACL';end if;
 if public.ly_auth_record_entry_notice('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','2026-11-v1','fr')
 then raise exception 'Draft accepted';end if;
end$$;
update public.ly_auth_legal_documents set approved=true;
set local role service_role;
do $$
declare a uuid:='10000000-0000-4000-8000-000000000001';u uuid:='20000000-0000-4000-8000-000000000001';s uuid:='30000000-0000-4000-8000-000000000001';
begin
 if public.ly_auth_record_entry_notice(a,u,gen_random_uuid(),'2026-11-v1','fr') then raise exception 'Invalid session';end if;
 if public.ly_auth_record_entry_notice(a,u,s,'2026-11-v1','en') then raise exception 'Wrong language';end if;
 if not public.ly_auth_record_entry_notice(a,u,s,'2026-11-v1','fr') or not public.ly_auth_record_entry_notice(a,u,s,'2026-11-v1','fr')
 then raise exception 'Missing receipt';end if;
end$$;
reset role;
do $$begin if (select count(*) from ly_entry_private.notices)<>1 then raise exception 'Duplicate receipt';end if;end$$;
rollback;
select 'LOYABLE_ENTRY_NOTICE_SQL_PASS';
