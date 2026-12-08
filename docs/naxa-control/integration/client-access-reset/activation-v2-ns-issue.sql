-- Isolated issuance candidate. Never publish an alias or clear the native password gate.
begin;
create table naxa_control_private.ns_v2_pending_issue(
 request_id uuid primary key, user_id uuid not null unique, account_id uuid not null unique,
 org_id uuid not null, native_login text not null, identifier text not null unique,
 state text not null default 'pending' check(state in ('pending','issued','setup','rotating','review')),
 code_digest text check(code_digest ~ '^[a-f0-9]{64}$'),expires_at timestamptz,invite_until timestamptz,
 failures int not null default 0 check(failures between 0 and 5),
 ticket_digest text unique check(ticket_digest ~ '^[a-f0-9]{64}$'),ticket_until timestamptz,
 operation uuid unique,next_identifier text unique,
 check(next_identifier is null or next_identifier ~ '^NS-[A-Z0-9]+(-[A-Z0-9]+)*$'),
 check(identifier ~ '^NS-[A-Z0-9]+(-[A-Z0-9]+)*$')
);
alter table naxa_control_private.ns_v2_pending_issue enable row level security;
alter table naxa_control_private.ns_v2_pending_issue force row level security;
revoke all on naxa_control_private.ns_v2_pending_issue from public,anon,authenticated,service_role;
create function naxa_control_private.ns_v2_context(p_actor uuid,p_session uuid,p_req uuid,p_user uuid,p_org uuid,p_native text)
returns uuid language sql stable security definer set search_path=pg_catalog as $ns$
 select a.id from ns_control_private.promoter_requests r
 join public.ns_accounts a on a.id=r.account_id and a.auth_user_id=r.auth_user_id
 join public.ns_members m on m.id=r.member_id and m.org_id=r.org_id and m.account_id=a.id and m.role_code='promoter' and m.status='active'
 join public.ns_organizations o on o.id=r.org_id and o.status='active'
 join auth.users u on u.id=r.auth_user_id
 join lateral naxa_control_private.alias_native_identity('naxa_services',p_native) n on n.user_id=p_user and n.provision_id=p_req
 where ns_control_private.promoter_operator_allowed(p_actor,p_session) and r.actor=p_actor and r.id=p_req and r.auth_user_id=p_user and r.org_id=p_org
 and r.completed_at is not null and r.login_id=p_native and p_native ~ '^NS-[A-F0-9]{12}$'
 and r.auth_alias='ns-'||p_req::text||'@example.invalid'
 and a.password_change_required is true and a.last_login_at is null
 and u.last_sign_in_at is null and (u.banned_until is null or u.banned_until<=clock_timestamp())
 and not exists(select 1 from auth.sessions s where s.user_id=p_user)
$ns$;
create function naxa_control_private.ns_v2_prepare(p_actor uuid,p_session uuid,p_req uuid,p_user uuid,p_org uuid,p_native text,p_stem text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $ns$
declare acc uuid; v text; i integer; prior naxa_control_private.ns_v2_pending_issue%rowtype;
begin
 if p_stem is null or length(p_stem) not between 2 and 40 or p_stem !~ '^[A-Z]+(-[A-Z]+)*$' then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('control-public-login:naxa_services',0));
 acc:=naxa_control_private.ns_v2_context(p_actor,p_session,p_req,p_user,p_org,p_native);
 if acc is null then return null;end if;
 select * into prior from naxa_control_private.ns_v2_pending_issue where request_id=p_req;
 if found then
  -- Safe retry only before a code has been issued. The original alias is retained.
  if prior.state<>'pending' or prior.code_digest is not null or prior.user_id<>p_user or prior.account_id<>acc or prior.org_id<>p_org or prior.native_login<>p_native then return null;end if;
  return jsonb_build_object('app','naxa-services','status','onboarding_required','activation_state','pending','central_user_id',p_user,'provision_id',p_req,'organization_id',p_org,'native_login',p_native,'native_account_id',acc,'identifier',prior.identifier);
 end if;
 if exists(select 1 from naxa_control_private.client_login_aliases where app_code='naxa_services' and user_id=p_user) then return null;end if;
 for i in 1..999999 loop
 v:='NS-'||p_stem||case when i=1 then '' else i::text end;
 if v ~ '^NS-[A-F0-9]{12}$' or exists(select 1 from naxa_control_private.ns_v2_pending_issue where next_identifier=v) or exists(select 1 from public.ns_accounts where upper(login_id)=v) or exists(select 1 from ns_control_private.promoter_requests where upper(login_id)=v) or exists(select 1 from naxa_control_private.client_login_aliases where app_code='naxa_services' and public_login=v) then continue;end if;
 insert into naxa_control_private.ns_v2_pending_issue(request_id,user_id,account_id,org_id,native_login,identifier) values(p_req,p_user,acc,p_org,p_native,v) on conflict(identifier) do nothing;
 if found then return jsonb_build_object('app','naxa-services','status','onboarding_required','activation_state','pending','central_user_id',p_user,'provision_id',p_req,'organization_id',p_org,'native_login',p_native,'native_account_id',acc,'identifier',v);end if;
 end loop;
 return null;
end $ns$;
create function naxa_control_private.ns_v2_issue_bound(p_actor uuid,p_session uuid,p_req uuid,p_user uuid,p_org uuid,p_native text,p_account uuid,p_identifier text,p_digest text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $ns$
begin
 if p_digest is null or p_digest !~ '^[a-f0-9]{64}$' then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('control-public-login:naxa_services',0));
 if naxa_control_private.ns_v2_context(p_actor,p_session,p_req,p_user,p_org,p_native) is distinct from p_account or p_account is null then return false;end if;
 if exists(select 1 from naxa_control_private.client_login_aliases where app_code='naxa_services' and (user_id=p_user or public_login=p_identifier)) or exists(select 1 from public.ns_accounts where upper(login_id)=p_identifier) or exists(select 1 from ns_control_private.promoter_requests where upper(login_id)=p_identifier) then return false;end if;
 update naxa_control_private.ns_v2_pending_issue set state='issued',code_digest=p_digest,expires_at=clock_timestamp()+interval '10 minutes',invite_until=clock_timestamp()+interval '72 hours'
 where request_id=p_req and user_id=p_user and account_id=p_account and org_id=p_org and native_login=p_native and identifier=p_identifier and state='pending' and code_digest is null;
 return found;
end $ns$;
revoke all on function naxa_control_private.ns_v2_context(uuid,uuid,uuid,uuid,uuid,text),naxa_control_private.ns_v2_prepare(uuid,uuid,uuid,uuid,uuid,text,text),naxa_control_private.ns_v2_issue_bound(uuid,uuid,uuid,uuid,uuid,text,uuid,text,text) from public,anon,authenticated,service_role;
-- Both native and historical alias writers share the namespace lock.
-- The private reservation must stay invisible to the historical login resolver.
create or replace function naxa_control_private.ns_login_alias_collision_guard()
returns trigger language plpgsql security definer set search_path=pg_catalog as $ns$
begin
 perform pg_advisory_xact_lock(hashtextextended('control-public-login:naxa_services',0));
 if exists(select 1 from naxa_control_private.client_login_aliases a where a.app_code='naxa_services' and a.public_login=upper(new.login_id))
 or exists(select 1 from naxa_control_private.ns_v2_pending_issue p where upper(new.login_id) in (p.identifier,p.next_identifier)) then
 raise exception 'NS_LOGIN_NAMESPACE_COLLISION' using errcode='23505';
 end if;
 return new;
end $ns$;
create trigger ns_v2_promoter_namespace_guard before insert or update of login_id on ns_control_private.promoter_requests
for each row execute function naxa_control_private.ns_login_alias_collision_guard();
create function naxa_control_private.ns_v2_legacy_alias_guard()
returns trigger language plpgsql security definer set search_path=pg_catalog as $ns$
begin
 if new.app_code='naxa_services' then
 perform pg_advisory_xact_lock(hashtextextended('control-public-login:naxa_services',0));
 if exists(select 1 from naxa_control_private.ns_v2_pending_issue p where new.public_login in (p.identifier,p.next_identifier) or p.user_id=new.user_id or p.native_login=new.native_login) then
 raise exception 'NS_V2_ALIAS_RESERVED' using errcode='23505';
 end if;
 end if;
 return new;
end $ns$;
create trigger ns_v2_legacy_alias_guard before insert or update of app_code,public_login,user_id,native_login on naxa_control_private.client_login_aliases
for each row execute function naxa_control_private.ns_v2_legacy_alias_guard();
revoke all on function naxa_control_private.ns_v2_legacy_alias_guard() from public,anon,authenticated,service_role;

-- The end user has no staff session; revalidate the immutable native provision independently.
create function naxa_control_private.ns_v2_pending_native(p_req uuid,p_user uuid,p_org uuid,p_account uuid,p_native text)
returns boolean language sql stable security definer set search_path=pg_catalog as $ns$
 select exists(
 select 1 from ns_control_private.promoter_requests r
 join public.ns_accounts a on a.id=r.account_id and a.auth_user_id=r.auth_user_id
 join public.ns_members m on m.id=r.member_id and m.org_id=r.org_id and m.account_id=a.id and m.role_code='promoter' and m.status='active'
 join public.ns_organizations o on o.id=r.org_id and o.status='active'
 join auth.users u on u.id=r.auth_user_id
 join lateral naxa_control_private.alias_native_identity('naxa_services',p_native) n on n.user_id=p_user and n.provision_id=p_req
 where r.id=p_req and r.auth_user_id=p_user and r.account_id=p_account and r.org_id=p_org
 and r.completed_at is not null and r.login_id=p_native and r.auth_alias='ns-'||p_req::text||'@example.invalid'
 and a.password_change_required is true and a.last_login_at is null and u.last_sign_in_at is null
 and (u.banned_until is null or u.banned_until<=clock_timestamp())
 and not exists(select 1 from auth.sessions s where s.user_id=p_user)
 )
$ns$;
create function naxa_control_private.ns_v2_exchange(p_login text,p_code_digest text,p_ticket_digest text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $ns$
declare r naxa_control_private.ns_v2_pending_issue%rowtype;t timestamptz;
begin
 if p_login is null or p_code_digest is null or p_ticket_digest is null or p_code_digest !~ '^[a-f0-9]{64}$' or p_ticket_digest !~ '^[a-f0-9]{64}$' then return false;end if;
 select * into r from naxa_control_private.ns_v2_pending_issue where identifier=upper(btrim(p_login)) for update;
 t:=clock_timestamp();
 if not found or r.state<>'issued' or r.expires_at is null or r.expires_at<=t or r.invite_until is null or r.invite_until<=t or r.failures>=5 then return false;end if;
 if not naxa_control_private.ns_v2_pending_native(r.request_id,r.user_id,r.org_id,r.account_id,r.native_login) then return false;end if;
 if r.code_digest is distinct from p_code_digest then
 update naxa_control_private.ns_v2_pending_issue set failures=failures+1 where request_id=r.request_id;
 return false;
 end if;
 update naxa_control_private.ns_v2_pending_issue set state='setup',code_digest=null,expires_at=null,ticket_digest=p_ticket_digest,ticket_until=least(r.invite_until,t+interval '5 minutes') where request_id=r.request_id;
 return true;
end $ns$;
revoke all on function naxa_control_private.ns_v2_pending_native(uuid,uuid,uuid,uuid,text),naxa_control_private.ns_v2_exchange(text,text,text) from public,anon,authenticated,service_role;

-- Claim the setup ticket and proposed final alias atomically. Do not open native access.
create function naxa_control_private.ns_v2_reserve(p_ticket text,p_login text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $ns$
declare r naxa_control_private.ns_v2_pending_issue%rowtype; t timestamptz; op uuid:=gen_random_uuid(); v text:=upper(btrim(p_login));
begin
 if p_ticket is null or p_ticket !~ '^[a-f0-9]{64}$' or v is null or v !~ '^NS-[A-Z0-9]+(-[A-Z0-9]+)*$' or length(v) not between 5 and 49 or v ~ '^NS-[A-F0-9]{12}$' then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('control-public-login:naxa_services',0));
 select * into r from naxa_control_private.ns_v2_pending_issue where ticket_digest=p_ticket for update;
 t:=clock_timestamp();
 if not found or r.state<>'setup' or r.ticket_until is null or r.ticket_until<=t or r.invite_until<=t then return null;end if;
 if not naxa_control_private.ns_v2_pending_native(r.request_id,r.user_id,r.org_id,r.account_id,r.native_login) then return null;end if;
 if exists(select 1 from naxa_control_private.ns_v2_pending_issue p where p.request_id<>r.request_id and v in (p.identifier,p.next_identifier))
 or exists(select 1 from public.ns_accounts where upper(login_id)=v)
 or exists(select 1 from ns_control_private.promoter_requests where upper(login_id)=v)
 or exists(select 1 from naxa_control_private.client_login_aliases where app_code='naxa_services' and public_login=v) then
 return jsonb_build_object('ok',false,'error','IDENTIFIER_UNAVAILABLE');
 end if;
 update naxa_control_private.ns_v2_pending_issue set state='rotating',operation=op,next_identifier=v,ticket_digest=null,ticket_until=null where request_id=r.request_id;
 return jsonb_build_object('ok',true,'operation',op,'user_id',r.user_id,'provision_id',r.request_id,'account_id',r.account_id,'organization_id',r.org_id,'identifier',v);
end $ns$;
create function naxa_control_private.ns_v2_review(p_operation uuid)
returns boolean language plpgsql security definer set search_path=pg_catalog as $ns$
begin
 update naxa_control_private.ns_v2_pending_issue set state='review' where operation=p_operation and state='rotating';
 return found;
end $ns$;
revoke all on function naxa_control_private.ns_v2_reserve(text,text),naxa_control_private.ns_v2_review(uuid) from public,anon,authenticated,service_role;

commit;
