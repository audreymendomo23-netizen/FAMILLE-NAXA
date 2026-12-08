-- Isolated LOYABLE Identity V2 candidate, not a hosted migration.
-- Native UUID, Auth alias and login_id remain unchanged. No callable public RPC.
-- The native adapter must authenticate the issuer and prove native rotation before any release.
begin;
create table naxa_control_private.ly_v2_enrollment(
 account_id uuid primary key references public.ly_auth_accounts(id),
 state text not null default 'pending' check(state in ('pending','issued','setup','rotating','review','complete')),
 identifier text not null unique check(identifier ~ '^LY-[A-Z0-9]+(-[A-Z0-9]+)*$' and length(identifier) between 5 and 49),
 invite_until timestamptz not null default (clock_timestamp()+interval '72 hours'),
 code_digest text check(code_digest ~ '^[0-9a-f]{64}$'),
 code_until timestamptz,
 ticket_digest text unique check(ticket_digest ~ '^[0-9a-f]{64}$'),
 ticket_until timestamptz,
 failures integer not null default 0 check(failures between 0 and 5),
 blocked_until timestamptz,
 operation uuid unique,
 next_identifier text
);
create table naxa_control_private.ly_v2_alias(
 identifier text primary key check(identifier ~ '^LY-[A-Z0-9]+(-[A-Z0-9]+)*$' and length(identifier) between 5 and 49),
 account_id uuid not null references naxa_control_private.ly_v2_enrollment(account_id),
 state text not null check(state in ('current','reserved','retired'))
);
alter table naxa_control_private.ly_v2_enrollment enable row level security;
alter table naxa_control_private.ly_v2_enrollment force row level security;
alter table naxa_control_private.ly_v2_alias enable row level security;
alter table naxa_control_private.ly_v2_alias force row level security;
revoke all on naxa_control_private.ly_v2_enrollment,naxa_control_private.ly_v2_alias from public,anon,authenticated,service_role;

-- All writers share a transaction lock, including the native legacy login allocator.
create function naxa_control_private.ly_v2_legacy_guard() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform pg_advisory_xact_lock(hashtextextended('loyable-public-login-v2',0));
 if exists(select 1 from naxa_control_private.ly_v2_alias x where x.identifier=upper(new.login_id)) then
  raise exception 'LOYABLE_LOGIN_RESERVED' using errcode='23505';
 end if;
 return new;
end $$;
create trigger ly_v2_legacy_guard before insert or update of login_id on public.ly_auth_accounts for each row execute function naxa_control_private.ly_v2_legacy_guard();

create function naxa_control_private.ly_v2_allocate(p_account uuid,p_base text) returns text
language plpgsql security definer set search_path=pg_catalog as $$
declare candidate text; existing text;
begin
 if p_base is null or p_base !~ '^LY-[A-Z]+(-[A-Z]+)*$' or length(p_base) not between 5 and 43 then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-public-login-v2',0));
 if not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id where a.id=p_account and a.active and o.active and a.role_code='owner' and a.password_change_required and not a.reset_pending) then return null;end if;
 select identifier into existing from naxa_control_private.ly_v2_enrollment where account_id=p_account;
 if found then return existing;end if;
 for i in 1..10000 loop
  candidate:=p_base||case when i=1 then '' else i::text end;
  if not exists(select 1 from public.ly_auth_accounts a where upper(a.login_id)=candidate)
     and not exists(select 1 from naxa_control_private.ly_v2_alias x where x.identifier=candidate) then
    insert into naxa_control_private.ly_v2_enrollment(account_id,identifier) values(p_account,candidate);
    insert into naxa_control_private.ly_v2_alias values(candidate,p_account,'current');
    return candidate;
  end if;
 end loop;
 return null;
end $$;

create function naxa_control_private.ly_v2_issue(p_account uuid,p_identifier text,p_digest text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare r naxa_control_private.ly_v2_enrollment%rowtype;t timestamptz:=clock_timestamp();
begin
 if p_digest is null or p_digest !~ '^[0-9a-f]{64}$' then return false;end if;
 select * into r from naxa_control_private.ly_v2_enrollment where account_id=p_account for update;
 if not found or r.identifier is distinct from p_identifier or r.state not in ('pending','issued','setup') or r.invite_until<=t or (r.failures>=5 and (r.blocked_until is null or r.blocked_until>t)) then return false;end if;
 if not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id where a.id=p_account and a.role_code='owner' and a.active and o.active and a.password_change_required and not a.reset_pending) then return false;end if;
 update naxa_control_private.ly_v2_enrollment set state='issued',code_digest=p_digest,code_until=least(invite_until,t+interval '10 minutes'),ticket_digest=null,ticket_until=null,failures=case when blocked_until<=t then 0 else failures end,blocked_until=case when blocked_until<=t then null else blocked_until end where account_id=p_account;
 return true;
end $$;
create function naxa_control_private.ly_v2_exchange(p_identifier text,p_code text,p_ticket text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare r naxa_control_private.ly_v2_enrollment%rowtype;t timestamptz:=clock_timestamp();
begin
 if p_code is null or p_ticket is null or p_code !~ '^[0-9a-f]{64}$' or p_ticket !~ '^[0-9a-f]{64}$' then return false;end if;
 select * into r from naxa_control_private.ly_v2_enrollment where identifier=p_identifier for update;
 if not found or r.state<>'issued' or r.code_until<=t or r.invite_until<=t or r.failures>=5 then return false;end if;
 if not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id where a.id=r.account_id and a.active and o.active and a.password_change_required and not a.reset_pending) then return false;end if;
 if r.code_digest is distinct from p_code then
  update naxa_control_private.ly_v2_enrollment set failures=failures+1,blocked_until=case when failures=4 then t+interval '30 minutes' else blocked_until end where account_id=r.account_id;
  return false;
 end if;
 update naxa_control_private.ly_v2_enrollment set state='setup',code_digest=null,code_until=null,ticket_digest=p_ticket,ticket_until=least(invite_until,t+interval '5 minutes') where account_id=r.account_id;
 return true;
end $$;
create function naxa_control_private.ly_v2_reserve(p_ticket text,p_identifier text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare r naxa_control_private.ly_v2_enrollment%rowtype;t timestamptz:=clock_timestamp();op uuid:=gen_random_uuid();
begin
 if p_ticket is null or p_ticket !~ '^[0-9a-f]{64}$' or p_identifier is null or p_identifier !~ '^LY-[A-Z0-9]+(-[A-Z0-9]+)*$' or length(p_identifier) not between 5 and 49 then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('loyable-public-login-v2',0));
 select * into r from naxa_control_private.ly_v2_enrollment where ticket_digest=p_ticket for update;
 if not found or r.state<>'setup' or r.ticket_until<=t or r.invite_until<=t then return null;end if;
 if not exists(select 1 from public.ly_auth_accounts a join public.ly_auth_orgs o on o.id=a.org_id where a.id=r.account_id and a.active and o.active and a.password_change_required and not a.reset_pending) then return null;end if;
 if p_identifier<>r.identifier then
  if exists(select 1 from public.ly_auth_accounts a where upper(a.login_id)=p_identifier) or exists(select 1 from naxa_control_private.ly_v2_alias x where x.identifier=p_identifier) then return jsonb_build_object('ok',false,'error','IDENTIFIER_UNAVAILABLE');end if;
  insert into naxa_control_private.ly_v2_alias values(p_identifier,r.account_id,'reserved');
 end if;
 update naxa_control_private.ly_v2_enrollment set state='rotating',ticket_digest=null,ticket_until=null,operation=op,next_identifier=p_identifier where account_id=r.account_id;
 return jsonb_build_object('ok',true,'operation',op,'account_id',r.account_id,'identifier',p_identifier);
end $$;
-- No finish function or external grants until the canonical native rotation proof,
-- legacy gate and session revocation are implemented and qualified.
revoke all on function naxa_control_private.ly_v2_legacy_guard(),naxa_control_private.ly_v2_allocate(uuid,text),naxa_control_private.ly_v2_issue(uuid,text,text),naxa_control_private.ly_v2_exchange(text,text,text),naxa_control_private.ly_v2_reserve(text,text) from public,anon,authenticated,service_role;
commit;
