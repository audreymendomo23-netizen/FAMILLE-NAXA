-- Identity V2 durable pilot, GrillaD central identities only.
-- Not a migration: qualify with native activation adapter before installation.
begin;
do $guard$ begin if md5(pg_get_functiondef('grillad_private.first_use_ready(uuid,uuid,boolean)'::regprocedure)) is distinct from '0b709034e380af77fb596f81dd56b424' then raise exception 'GRILLAD_READY_BASELINE_DRIFT';end if;end $guard$;
create table naxa_control_private.activation_v2(
 app_code text not null check(app_code='grillad'), user_id uuid not null,
 identifier text not null, provision_id uuid not null,
 state text not null check(state in ('issued','setup','rotating','review','complete')),
 code_digest text check(code_digest ~ '^[a-f0-9]{64}$'), code_until timestamptz,
 ticket_digest text unique check(ticket_digest ~ '^[a-f0-9]{64}$'), ticket_until timestamptz,
 invite_until timestamptz not null, failures int not null default 0 check(failures between 0 and 5),
 blocked_until timestamptz, operation uuid unique, next_identifier text,
 primary key(app_code,user_id),unique(app_code,identifier),
 foreign key(app_code,user_id) references naxa_control_private.client_login_aliases(app_code,user_id)
);
create table naxa_control_private.activation_v2_alias_reservations(
 app_code text not null, public_login text not null, user_id uuid not null,
 retired boolean not null default false,
 primary key(app_code,public_login),
 check(public_login=upper(public_login))
);
alter table naxa_control_private.activation_v2 enable row level security;
alter table naxa_control_private.activation_v2 force row level security;
alter table naxa_control_private.activation_v2_alias_reservations enable row level security;
alter table naxa_control_private.activation_v2_alias_reservations force row level security;
revoke all on naxa_control_private.activation_v2,naxa_control_private.activation_v2_alias_reservations from public,anon,authenticated,service_role;
-- Share the legacy allocator's lock. Direct assignment cannot bypass a reservation or reuse a retired alias.
create function naxa_control_private.activation_v2_alias_guard() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform pg_advisory_xact_lock(hashtextextended('control-public-login:'||new.app_code,0));
 if exists(select 1 from naxa_control_private.activation_v2_alias_reservations r where r.app_code=new.app_code and r.public_login=new.public_login and (r.retired or r.user_id<>new.user_id)) then raise exception 'LOGIN_RESERVED' using errcode='23505'; end if;
 return new;
end $$;
create trigger activation_v2_alias_guard before insert or update of public_login on naxa_control_private.client_login_aliases for each row execute function naxa_control_private.activation_v2_alias_guard();
create function naxa_control_private.activation_v2_issue(p_actor uuid,p_session uuid,p_user uuid,p_digest text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare a naxa_control_private.client_login_aliases%rowtype; r naxa_control_private.activation_v2%rowtype; t timestamptz:=clock_timestamp();
begin
 if p_digest is null or p_digest !~ '^[a-f0-9]{64}$' or not coalesce(naxa_control_private.native_client_admin(p_actor,p_session),false) then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('control-public-login:grillad',0));
 select * into a from naxa_control_private.client_login_aliases where app_code='grillad' and user_id=p_user for update;
 if not found then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-first-use:'||a.provision_id::text,0));
 if exists(select 1 from auth.sessions where user_id=a.user_id) or exists(select 1 from naxa_control_private.client_access_reset where app_code='grillad' and provision_id=a.provision_id) or not exists(select 1 from naxa_control_private.alias_native_identity('grillad',a.native_login) n where n.user_id=a.user_id and n.provision_id=a.provision_id) or grillad_private.first_use_context(a.user_id,a.provision_id)->>'state' is distinct from 'pending' or not exists(select 1 from auth.users u where u.id=p_user and u.raw_app_meta_data->'must_change_password'='true'::jsonb) then return false;end if;
 select * into r from naxa_control_private.activation_v2 where app_code='grillad' and user_id=p_user for update;
 if found then
  if r.state not in ('issued','setup') or r.identifier<>a.public_login or r.invite_until<=t or (r.failures>=5 and (r.blocked_until is null or r.blocked_until>t)) then return false;end if;
  update naxa_control_private.activation_v2 set state='issued',code_digest=p_digest,code_until=least(invite_until,t+interval '10 minutes'),ticket_digest=null,ticket_until=null,failures=case when blocked_until<=t then 0 else failures end,blocked_until=case when blocked_until<=t then null else blocked_until end where app_code='grillad' and user_id=p_user;
 else
  insert into naxa_control_private.activation_v2(app_code,user_id,identifier,provision_id,state,code_digest,code_until,invite_until) values('grillad',p_user,a.public_login,a.provision_id,'issued',p_digest,t+interval '10 minutes',t+interval '72 hours');
 end if;
 return true;
end $$;
create function naxa_control_private.activation_v2_exchange(p_login text,p_code_digest text,p_ticket_digest text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare r naxa_control_private.activation_v2%rowtype; t timestamptz:=clock_timestamp();
begin
 if p_code_digest is null or p_ticket_digest is null or p_code_digest !~ '^[a-f0-9]{64}$' or p_ticket_digest !~ '^[a-f0-9]{64}$' then return false;end if;
 select * into r from naxa_control_private.activation_v2 where app_code='grillad' and identifier=upper(btrim(p_login)) for update;
 if not found or r.state<>'issued' or r.code_until<=t or r.invite_until<=t or r.failures>=5 then return false;end if;
 if r.code_digest is distinct from p_code_digest then
  update naxa_control_private.activation_v2 set failures=failures+1,blocked_until=case when failures=4 then t+interval '30 minutes' else blocked_until end where app_code=r.app_code and user_id=r.user_id;
  return false;
 end if;
 update naxa_control_private.activation_v2 set state='setup',code_digest=null,code_until=null,ticket_digest=p_ticket_digest,ticket_until=least(invite_until,t+interval '5 minutes') where app_code=r.app_code and user_id=r.user_id;
 return true;
end $$;
create function naxa_control_private.activation_v2_reserve(p_ticket text,p_login text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare r naxa_control_private.activation_v2%rowtype; op uuid:=gen_random_uuid(); login text:=upper(btrim(p_login));t timestamptz:=clock_timestamp();
begin
 if p_ticket is null or p_ticket !~ '^[a-f0-9]{64}$' or login is null or login !~ '^GR-[A-Z0-9]+(-[A-Z0-9]+)*$' or length(login) not between 5 and 49 or login ~ '^GR-[0-9A-F]{20}$' then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('control-public-login:grillad',0));
 select * into r from naxa_control_private.activation_v2 where app_code='grillad' and ticket_digest=p_ticket for update;
 if not found or r.state<>'setup' or r.ticket_until<=t or r.invite_until<=t then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-first-use:'||r.provision_id::text,0));
 if exists(select 1 from auth.sessions where user_id=r.user_id) or grillad_private.first_use_context(r.user_id,r.provision_id)->>'state' is distinct from 'pending' or exists(select 1 from naxa_control_private.client_access_reset where app_code='grillad' and provision_id=r.provision_id) then return null;end if;
 if exists(select 1 from naxa_control_private.client_login_aliases a where a.app_code='grillad' and a.public_login=login and a.user_id<>r.user_id) or exists(select 1 from naxa_control_private.activation_v2_alias_reservations a where a.app_code='grillad' and a.public_login=login) then return jsonb_build_object('ok',false,'error','IDENTIFIER_UNAVAILABLE');end if;
 if login<>r.identifier then insert into naxa_control_private.activation_v2_alias_reservations values('grillad',login,r.user_id,false);end if;
 update naxa_control_private.activation_v2 set state='rotating',ticket_digest=null,ticket_until=null,operation=op,next_identifier=login where app_code=r.app_code and user_id=r.user_id;
 if not grillad_private.first_use_begin(r.user_id,r.provision_id,op) then raise exception 'NATIVE_ROTATION_RESERVATION_FAILED';end if;
 return jsonb_build_object('ok',true,'operation',op,'user_id',r.user_id,'provision_id',r.provision_id,'identifier',login);
end $$;
-- Native completion is separately proved by the existing canonical first-use ledger and Auth marker.
create function naxa_control_private.activation_v2_finish(p_operation uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare r naxa_control_private.activation_v2%rowtype;
begin
 perform pg_advisory_xact_lock(hashtextextended('control-public-login:grillad',0));
 select * into r from naxa_control_private.activation_v2 where app_code='grillad' and operation=p_operation for update;
 if not found or r.state not in ('rotating','review') or grillad_private.first_use_context(r.user_id,r.provision_id)->>'state' is distinct from 'complete' or grillad_private.first_use_context(r.user_id,r.provision_id)->>'attempt' is distinct from p_operation::text or not exists(select 1 from auth.users u where u.id=r.user_id and u.raw_app_meta_data->'must_change_password'='false'::jsonb and u.raw_app_meta_data->>'grillad_first_use_attempt'=p_operation::text) then return false;end if;
 if r.next_identifier<>r.identifier then
  insert into naxa_control_private.activation_v2_alias_reservations values('grillad',r.identifier,r.user_id,true);
  update naxa_control_private.client_login_aliases set public_login=r.next_identifier where app_code=r.app_code and user_id=r.user_id and public_login=r.identifier;
  if not found then raise exception 'ALIAS_DRIFT';end if;
  delete from naxa_control_private.activation_v2_alias_reservations where app_code='grillad' and public_login=r.next_identifier and user_id=r.user_id and not retired;
 end if;
 update naxa_control_private.activation_v2 set state='complete',identifier=r.next_identifier where app_code=r.app_code and user_id=r.user_id;
 return true;
end $$;
create function naxa_control_private.activation_v2_review(p_operation uuid) returns boolean language plpgsql security definer set search_path=pg_catalog as $$
begin
 update naxa_control_private.activation_v2 set state='review' where operation=p_operation and state='rotating';return found;
end $$;
revoke all on function naxa_control_private.activation_v2_alias_guard(),naxa_control_private.activation_v2_issue(uuid,uuid,uuid,text),naxa_control_private.activation_v2_exchange(text,text,text),naxa_control_private.activation_v2_reserve(text,text),naxa_control_private.activation_v2_finish(uuid),naxa_control_private.activation_v2_review(uuid) from public,anon,authenticated,service_role;
-- Serialize with canonical native first-use reservation; legacy routes cannot consume a V2 enrollment.
create function naxa_control_private.activation_v2_native_guard() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if exists(select 1 from naxa_control_private.activation_v2 v where v.app_code='grillad' and v.provision_id=new.request_id and (v.state<>'rotating' or v.operation is distinct from new.attempt or v.user_id is distinct from new.user_id)) then raise exception 'V2_NATIVE_ROTATION_DENIED' using errcode='42501';end if;
 return new;
end $$;
create trigger activation_v2_native_guard before insert on grillad_private.first_use_rotation for each row execute function naxa_control_private.activation_v2_native_guard();
create function naxa_control_private.activation_v2_reset_guard() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.app_code='grillad' and exists(select 1 from naxa_control_private.activation_v2 v where v.app_code='grillad' and v.provision_id=new.provision_id) then raise exception 'V2_LEGACY_RESET_DENIED' using errcode='42501';end if;
 return new;
end $$;
create trigger activation_v2_reset_guard before insert on naxa_control_private.client_access_reset for each row execute function naxa_control_private.activation_v2_reset_guard();
revoke all on function naxa_control_private.activation_v2_native_guard(),naxa_control_private.activation_v2_reset_guard() from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION grillad_private.first_use_ready(p_user uuid, p_session uuid, p_bound boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare m jsonb; rid uuid; completed timestamptz; ctx jsonb;
begin
 select raw_app_meta_data into m from auth.users where id=p_user;
 if not found then return false;end if;
 select id into rid from naxa_control_private.client_provision_requests where target_user=p_user and state='complete' limit 1;
 if rid is null then return not(coalesce(m->'grillad_internal'='true'::jsonb,false) and m ? 'control_client_request'); end if;
 if exists(select 1 from naxa_control_private.activation_v2 v where v.app_code='grillad' and v.user_id=p_user and v.state<>'complete') then return false;end if;
 ctx:=grillad_private.first_use_context(p_user,rid);
 if ctx->>'state' is distinct from 'complete' or m->>'grillad_first_use_attempt' is distinct from ctx->>'attempt' or m->'must_change_password' is distinct from 'false'::jsonb then return false;end if;
 select completed_at into completed from grillad_private.first_use_rotation where request_id=rid and user_id=p_user;
 return exists(select 1 from auth.sessions s where s.id=p_session and s.user_id=p_user and s.created_at>=completed and (s.not_after is null or s.not_after>now()) and (not p_bound or s.tag='famille:grillad'));
end $function$;
-- V2-only initial allocation, sharing the legacy namespace and lock, preserving existing aliases.
-- Internal candidate only: no callable API or service_role grant.
create function naxa_control_private.gr_v2_prepare_issue(p_actor uuid,p_session uuid,p_request uuid,p_user uuid,p_native text,p_stem text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $grv2$
declare candidate text; existing text; idx int;
begin
 if not coalesce(naxa_control_private.native_client_admin(p_actor,p_session),false) or p_request is null or p_user is null
 or p_native is distinct from 'gr-'||left(replace(p_request::text,'-',''),20)
 or p_stem is null or length(p_stem) not between 2 and 40 or p_stem !~ '^[A-Z]+(-[A-Z]+)*$' then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('control-public-login:grillad',0));
 perform pg_advisory_xact_lock(hashtextextended('grillad-first-use:'||p_request::text,0));
 if not exists(select 1 from naxa_control_private.alias_native_identity('grillad',p_native) n where n.user_id=p_user and n.provision_id=p_request)
 or grillad_private.first_use_context(p_user,p_request)->>'state' is distinct from 'pending'
 or exists(select 1 from auth.sessions where user_id=p_user)
 or exists(select 1 from naxa_control_private.client_access_reset where app_code='grillad' and provision_id=p_request)
 or not exists(select 1 from auth.users u where u.id=p_user and u.raw_app_meta_data->'must_change_password'='true'::jsonb and u.raw_app_meta_data->>'control_client_request'=p_request::text and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())) then return null;end if;
 select a.public_login into existing from naxa_control_private.client_login_aliases a where a.app_code='grillad' and a.user_id=p_user and a.provision_id=p_request and a.native_login=p_native;
 if found then return jsonb_build_object('identifier',existing,'user_id',p_user,'provision_id',p_request,'native_login',p_native);end if;
 for idx in 1..999999 loop
  candidate:='GR-'||p_stem||case when idx=1 then '' else idx::text end;
  if candidate ~ '^GR-[0-9A-F]{20}$' or length(candidate)>49
   or exists(select 1 from naxa_control_private.activation_v2_alias_reservations r where r.app_code='grillad' and r.public_login=candidate) then continue;end if;
  insert into naxa_control_private.client_login_aliases(app_code,public_login,native_login,user_id,provision_id,assigned_by)
  values('grillad',candidate,p_native,p_user,p_request,p_actor) on conflict(app_code,public_login) do nothing;
  if found then return jsonb_build_object('identifier',candidate,'user_id',p_user,'provision_id',p_request,'native_login',p_native);end if;
 end loop;
 return null;
end $grv2$;
-- Bind the HMAC to the exact alias and native provision resolved during preparation.
create function naxa_control_private.gr_v2_issue_bound(p_actor uuid,p_session uuid,p_request uuid,p_user uuid,p_identifier text,p_digest text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $grv2$
begin
 if not coalesce(naxa_control_private.native_client_admin(p_actor,p_session),false) then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('control-public-login:grillad',0));
 if not exists(select 1 from naxa_control_private.client_login_aliases a where a.app_code='grillad' and a.user_id=p_user and a.provision_id=p_request and a.public_login=p_identifier and a.native_login='gr-'||left(replace(p_request::text,'-',''),20)) then return false;end if;
 return naxa_control_private.activation_v2_issue(p_actor,p_session,p_user,p_digest);
end $grv2$;
revoke all on function naxa_control_private.gr_v2_prepare_issue(uuid,uuid,uuid,uuid,text,text),naxa_control_private.gr_v2_issue_bound(uuid,uuid,uuid,uuid,text,text) from public,anon,authenticated,service_role;
-- The provisioning record and the native operation must agree on organization and user.
create function naxa_control_private.gr_v2_native_org_matches(p_request uuid,p_user uuid,p_org uuid)
returns boolean language sql stable security definer set search_path=pg_catalog as $org$
 select p_org is not null and exists(
  select 1 from naxa_control_private.client_provision_requests r
  join grillad_private.central_operations o on o.id=r.id and o.kind='owner' and o.operator_id=r.actor
  join famille_core.applications a on a.code='grillad'
  join famille_core.memberships m on m.app_id=a.id and m.user_id=r.target_user and m.organization_id=p_org and m.status='active'
  join famille_core.organization_apps oa on oa.organization_id=p_org and oa.app_id=a.id and oa.status='active'
  where r.id=p_request and r.target_user=p_user and r.state='complete'
   and r.result->>'org'=p_org::text and r.result->>'request'=p_request::text and r.result->>'status'='billing_only'
   and o.result=r.result and o.payload->>'user'=p_user::text
 )
$org$;
create function naxa_control_private.gr_v2_prepare_scoped(p_actor uuid,p_session uuid,p_request uuid,p_user uuid,p_org uuid,p_native text,p_stem text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $org$
declare v jsonb;
begin
 if not coalesce(naxa_control_private.native_client_admin(p_actor,p_session),false) then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('control-public-login:grillad',0));
 if not naxa_control_private.gr_v2_native_org_matches(p_request,p_user,p_org) then return null;end if;
 v:=naxa_control_private.gr_v2_prepare_issue(p_actor,p_session,p_request,p_user,p_native,p_stem);
 if v is null then return null;end if;
 return v||jsonb_build_object('organization_id',p_org);
end $org$;
create function naxa_control_private.gr_v2_issue_scoped(p_actor uuid,p_session uuid,p_request uuid,p_user uuid,p_org uuid,p_identifier text,p_digest text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $org$
begin
 if not coalesce(naxa_control_private.native_client_admin(p_actor,p_session),false) then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('control-public-login:grillad',0));
 if not naxa_control_private.gr_v2_native_org_matches(p_request,p_user,p_org) then return false;end if;
 return naxa_control_private.gr_v2_issue_bound(p_actor,p_session,p_request,p_user,p_identifier,p_digest);
end $org$;
revoke all on function naxa_control_private.gr_v2_native_org_matches(uuid,uuid,uuid),naxa_control_private.gr_v2_prepare_scoped(uuid,uuid,uuid,uuid,uuid,text,text),naxa_control_private.gr_v2_issue_scoped(uuid,uuid,uuid,uuid,uuid,text,text) from public,anon,authenticated,service_role;
-- No external RPC or service grants until native gate and role isolation pass.
commit;
