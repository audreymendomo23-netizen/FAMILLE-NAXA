-- Candidate: public-facing aliases are not Auth emails, account IDs or permissions.
-- Initial adapters: central GrillaD and NAXA SERVICES promoter identities only.
create table naxa_control_private.client_login_aliases(
 app_code text not null references famille_core.applications(code),
 public_login text not null,
 native_login text not null,
 user_id uuid not null,
 provision_id uuid not null,
 assigned_by uuid not null,
 assigned_at timestamptz not null default clock_timestamp(),
 primary key(app_code,public_login),
 unique(app_code,native_login),
 unique(app_code,user_id),
 check(public_login=upper(public_login)),
 check(char_length(public_login) between 5 and 55)
);
alter table naxa_control_private.client_login_aliases enable row level security;
alter table naxa_control_private.client_login_aliases force row level security;
revoke all on naxa_control_private.client_login_aliases from public,anon,authenticated,service_role;

-- Resolve only through a product-qualified, existing native identity. Do not trust caller-supplied UUIDs.
create function naxa_control_private.alias_native_identity(p_app text,p_native text)
returns table(user_id uuid,provision_id uuid) language sql stable security definer set search_path=pg_catalog as $$
 select r.target_user,r.id from naxa_control_private.client_provision_requests r
 join auth.users u on u.id=r.target_user
 where p_app='grillad' and p_native ~ '^gr-[0-9a-f]{20}$' and r.state='complete'
 and u.raw_app_meta_data->>'grillad_username'=p_native and u.deleted_at is null
 and grillad_private.first_use_context(u.id,r.id) is not null
 union all
 select r.auth_user_id,r.id from ns_control_private.promoter_requests r
 join public.ns_accounts a on a.id=r.account_id and a.auth_user_id=r.auth_user_id
 join auth.users u on u.id=r.auth_user_id
 where p_app='naxa_services' and p_native ~ '^NS-[A-Z0-9]{4,12}$'
 and r.completed_at is not null and r.login_id=p_native and a.login_id=r.login_id and a.auth_alias=r.auth_alias
 and u.email=r.auth_alias and u.email_confirmed_at is not null and u.deleted_at is null and a.status='active'
 and u.raw_app_meta_data->>'app_code'='naxa-services' and u.raw_app_meta_data->>'control_naxa_services_request'=r.id::text
$$;

create function naxa_control_private.assign_client_login_alias(p_app text,p_native text,p_stem text,p_actor uuid,p_session uuid)
returns text language plpgsql security definer set search_path=pg_catalog as $$
declare uid uuid; rid uuid; existing text; candidate text; idx integer; prefix text;
begin
 if not naxa_control_private.native_client_admin(p_actor,p_session) then return null;end if;
 prefix:=case p_app when 'grillad' then 'GR' when 'naxa_services' then 'NS' else null end;
 if prefix is null or p_stem is null or char_length(p_stem) not between 2 and 40 or p_stem !~ '^[A-Z]+(-[A-Z]+)*$' then return null;end if;
 perform pg_advisory_xact_lock(hashtextextended('control-public-login:'||p_app,0));
 select n.user_id,n.provision_id into uid,rid from naxa_control_private.alias_native_identity(p_app,p_native)n;
 if not found then return null;end if;
 select a.public_login into existing from naxa_control_private.client_login_aliases a where a.app_code=p_app and a.user_id=uid and a.provision_id=rid and a.native_login=p_native;
 if found then return existing;end if;
 for idx in 1..999999 loop
  candidate:=prefix||'-'||p_stem||case when idx=1 then '' else '-'||idx::text end;
  -- Never occupy generated legacy namespaces, even for a currently unused historical ID.
  if (p_app='grillad' and candidate ~ '^GR-[0-9A-F]{20}$') or (p_app='naxa_services' and candidate ~ '^NS-[0-9A-F]{12}$') then continue;end if;
  if p_app='naxa_services' and (exists(select 1 from public.ns_accounts where login_id=candidate) or exists(select 1 from ns_control_private.promoter_requests where login_id=candidate)) then continue;end if;
  insert into naxa_control_private.client_login_aliases(app_code,public_login,native_login,user_id,provision_id,assigned_by)
  values(p_app,candidate,p_native,uid,rid,p_actor) on conflict(app_code,public_login) do nothing;
  if found then return candidate;end if;
 end loop;
 return null;
end $$;

-- A legacy NS account must not silently claim a friendly alias after its allocation.
-- Keep the common transaction lock for competing registration and legacy insert/update.
create function naxa_control_private.ns_login_alias_collision_guard()
returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform pg_advisory_xact_lock(hashtextextended('control-public-login:naxa_services',0));
 if exists(select 1 from naxa_control_private.client_login_aliases a where a.app_code='naxa_services' and a.public_login=upper(new.login_id)) then
  raise exception 'NS_LOGIN_NAMESPACE_COLLISION' using errcode='23505';
 end if;
 return new;
end $$;
create trigger ns_login_alias_collision_guard before insert or update of login_id on public.ns_accounts
for each row execute function naxa_control_private.ns_login_alias_collision_guard();

create function naxa_control_private.resolve_client_login_alias(p_app text,p_login text)
returns text language sql stable security definer set search_path=pg_catalog as $$
 select a.native_login from naxa_control_private.client_login_aliases a
 join lateral naxa_control_private.alias_native_identity(a.app_code,a.native_login)n on n.user_id=a.user_id and n.provision_id=a.provision_id
 where a.app_code=p_app and a.public_login=upper(btrim(p_login))
$$;
create function public.naxa_control_assign_client_login_alias(p_app text,p_native text,p_stem text,p_actor uuid,p_session uuid)
returns text language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.assign_client_login_alias(p_app,p_native,p_stem,p_actor,p_session)$$;
create function public.naxa_control_resolve_client_login_alias(p_app text,p_login text)
returns text language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.resolve_client_login_alias(p_app,p_login)$$;
revoke all on function naxa_control_private.alias_native_identity(text,text),naxa_control_private.assign_client_login_alias(text,text,text,uuid,uuid),naxa_control_private.resolve_client_login_alias(text,text),naxa_control_private.ns_login_alias_collision_guard(),public.naxa_control_assign_client_login_alias(text,text,text,uuid,uuid),public.naxa_control_resolve_client_login_alias(text,text) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.assign_client_login_alias(text,text,text,uuid,uuid),naxa_control_private.resolve_client_login_alias(text,text),public.naxa_control_assign_client_login_alias(text,text,text,uuid,uuid),public.naxa_control_resolve_client_login_alias(text,text) to service_role;
