-- Isolated issuance candidate. Never publish an alias or clear the native password gate.
begin;
create table naxa_control_private.ns_v2_pending_issue(
 request_id uuid primary key, user_id uuid not null unique, account_id uuid not null unique,
 org_id uuid not null, native_login text not null, identifier text not null unique,
 code_digest text check(code_digest ~ '^[a-f0-9]{64}$'),expires_at timestamptz,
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
 if found then return null;end if;
 if exists(select 1 from naxa_control_private.client_login_aliases where app_code='naxa_services' and user_id=p_user) then return null;end if;
 for i in 1..999999 loop
 v:='NS-'||p_stem||case when i=1 then '' else i::text end;
 if v ~ '^NS-[A-F0-9]{12}$' or exists(select 1 from public.ns_accounts where upper(login_id)=v) or exists(select 1 from ns_control_private.promoter_requests where upper(login_id)=v) or exists(select 1 from naxa_control_private.client_login_aliases where app_code='naxa_services' and public_login=v) then continue;end if;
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
 update naxa_control_private.ns_v2_pending_issue set code_digest=p_digest,expires_at=clock_timestamp()+interval '10 minutes'
 where request_id=p_req and user_id=p_user and account_id=p_account and org_id=p_org and native_login=p_native and identifier=p_identifier and code_digest is null;
 return found;
end $ns$;
revoke all on function naxa_control_private.ns_v2_context(uuid,uuid,uuid,uuid,uuid,text),naxa_control_private.ns_v2_prepare(uuid,uuid,uuid,uuid,uuid,text,text),naxa_control_private.ns_v2_issue_bound(uuid,uuid,uuid,uuid,uuid,text,uuid,text,text) from public,anon,authenticated,service_role;
commit;
