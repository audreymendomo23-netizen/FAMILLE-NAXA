-- Disposable CI only. Column shapes and function definitions from production catalog; no data, secrets, full constraints or policies copied.
create role anon nologin;create role authenticated nologin;create role service_role nologin;
create schema auth;
create schema famille_core;
create schema famille_private;
create schema grillad_private;
create schema naxa_control_private;
create type auth.aal_level as enum ('aal1','aal2','aal3');
create table auth.mfa_amr_claims(session_id uuid, created_at timestamp with time zone, updated_at timestamp with time zone, authentication_method text, id uuid);
create table auth.sessions(id uuid, user_id uuid, created_at timestamp with time zone, updated_at timestamp with time zone, factor_id uuid, aal auth.aal_level, not_after timestamp with time zone, refreshed_at timestamp without time zone, user_agent text, ip inet, tag text, oauth_client_id uuid, refresh_token_hmac_key text, refresh_token_counter bigint, scopes text);
create table auth.users(instance_id uuid, id uuid, aud character varying(255), role character varying(255), email character varying(255), encrypted_password character varying(255), email_confirmed_at timestamp with time zone, invited_at timestamp with time zone, confirmation_token character varying(255), confirmation_sent_at timestamp with time zone, recovery_token character varying(255), recovery_sent_at timestamp with time zone, email_change_token_new character varying(255), email_change character varying(255), email_change_sent_at timestamp with time zone, last_sign_in_at timestamp with time zone, raw_app_meta_data jsonb, raw_user_meta_data jsonb, is_super_admin boolean, created_at timestamp with time zone, updated_at timestamp with time zone, phone text, phone_confirmed_at timestamp with time zone, phone_change text, phone_change_token character varying(255), phone_change_sent_at timestamp with time zone, confirmed_at timestamp with time zone, email_change_token_current character varying(255), email_change_confirm_status smallint, banned_until timestamp with time zone, reauthentication_token character varying(255), reauthentication_sent_at timestamp with time zone, is_sso_user boolean, deleted_at timestamp with time zone, is_anonymous boolean);
create table famille_core.applications(id uuid, code text, display_name text, status text, created_at timestamp with time zone, updated_at timestamp with time zone);
create table famille_core.client_app_access(user_id uuid, app_id uuid, status text, granted_by uuid, granted_at timestamp with time zone, revoked_at timestamp with time zone);
create table famille_core.locations(id uuid, organization_id uuid, code text, name text, address text, city text, latitude numeric(9,6), longitude numeric(9,6), timezone text, status text, created_at timestamp with time zone, updated_at timestamp with time zone, deleted_at timestamp with time zone);
create table famille_core.memberships(id uuid, user_id uuid, organization_id uuid, app_id uuid, status text, invited_by uuid, joined_at timestamp with time zone, created_at timestamp with time zone, updated_at timestamp with time zone);
create table famille_core.organization_apps(organization_id uuid, app_id uuid, status text, activated_at timestamp with time zone, created_at timestamp with time zone);
create table famille_core.organizations(id uuid, legal_name text, organization_type text, country_code character(2), status text, created_by uuid, created_at timestamp with time zone, updated_at timestamp with time zone, deleted_at timestamp with time zone);
create table famille_core.plans(id uuid, app_id uuid, code text, name text, amount_fcfa bigint, billing_period text, status text, created_at timestamp with time zone);
create table famille_core.role_assignments(id uuid, membership_id uuid, app_id uuid, organization_id uuid, role_code text, location_id uuid, status text, granted_by uuid, granted_at timestamp with time zone, starts_at timestamp with time zone, expires_at timestamp with time zone, revoked_by uuid, revoked_at timestamp with time zone);
create table famille_core.role_catalog(app_id uuid, role_code text, display_name text, scope_type text, is_system boolean, created_at timestamp with time zone, can_read_transaction_details boolean, can_write_transactions boolean, can_read_financial_aggregates boolean, can_manage_billing boolean, is_platform_admin boolean, is_commercial boolean, is_partner boolean);
create table famille_core.subscriptions(id uuid, organization_id uuid, app_id uuid, plan_id uuid, status text, starts_at timestamp with time zone, ends_at timestamp with time zone, created_at timestamp with time zone, updated_at timestamp with time zone, grace_until timestamp with time zone);
create table famille_private.account_app_access(id uuid, user_id uuid, app_code text, account_kind text, organization_id uuid, location_id uuid, role_code text, plan_code text, duration_days integer, discount_percent numeric(5,2), trial_days integer, starts_at timestamp with time zone, ends_at timestamp with time zone, status text, granted_by uuid, created_at timestamp with time zone, updated_at timestamp with time zone);
create table famille_private.account_audit_log(id bigint, actor_id uuid, subject_user_id uuid, app_code text, event_code text, outcome text, reason_code text, metadata jsonb, created_at timestamp with time zone);
create table famille_private.account_devices(id uuid, user_id uuid, app_code text, organization_id uuid, location_id uuid, installation_id text, auth_session_id uuid, platform text, device_label text, status text, created_at timestamp with time zone, last_seen_at timestamp with time zone, revoked_at timestamp with time zone, revoked_by uuid);
create table famille_private.login_guard(login_hash text, app_code text, failed_attempts integer, locked_until timestamp with time zone, updated_at timestamp with time zone);
create table grillad_private.central_operations(id uuid, kind text, operator_id uuid, payload jsonb, result jsonb, created_at timestamp with time zone);
create table grillad_private.central_requests(id uuid, org uuid, site uuid, actor uuid, kind text, details jsonb, status text, created_at timestamp with time zone, resolved_at timestamp with time zone, resolution text);
create table grillad_private.enabled_sites(org uuid, site uuid, enabled boolean);
create table naxa_control_private.action_log(id bigint, actor uuid, action_code text, target uuid, reason text, created_at timestamp with time zone);
create table naxa_control_private.client_provision_requests(id uuid, actor uuid, phone text, organization_name text, site_name text, plan_code text, identity_note text, state text, target_user uuid, result jsonb, created_at timestamp with time zone);
create table naxa_control_private.operators(user_id uuid, role_code text, active boolean, created_at timestamp with time zone, sessions_valid_after timestamp with time zone);
create table naxa_control_private.password_lifecycle(user_id uuid, state text, generation uuid, expires_at timestamp with time zone, changed_at timestamp with time zone);
alter table auth.users add primary key(id);
alter table auth.sessions add primary key(id);
alter table naxa_control_private.client_provision_requests add primary key(id);
alter table famille_core.client_app_access add unique(user_id,app_id);
alter table famille_core.organizations alter column id set default gen_random_uuid();
alter table famille_core.locations alter column id set default gen_random_uuid();
alter table famille_core.memberships alter column id set default gen_random_uuid();
alter table famille_core.subscriptions alter column id set default gen_random_uuid();
alter table famille_core.role_assignments alter column id set default gen_random_uuid();
alter table famille_private.account_devices alter column id set default gen_random_uuid();
alter table famille_private.account_app_access alter column id set default gen_random_uuid();
alter table famille_core.locations alter column status set default 'active';
alter table famille_core.role_assignments alter column starts_at set default now();
alter table famille_private.account_app_access alter column starts_at set default now();
alter table famille_private.account_app_access alter column status set default 'active';
alter table famille_private.account_devices alter column status set default 'active';
alter table grillad_private.enabled_sites alter column enabled set default true;
create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
-- Synthetic operator-eligibility fixture: this test exercises administrator scope, not BA activity.
create function naxa_control_private.operator_eligible(p_user uuid) returns boolean language sql stable as $$select exists(select 1 from naxa_control_private.operators where user_id=p_user and active)$$;
CREATE OR REPLACE FUNCTION famille_core.current_app_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'famille_core', 'famille_private', 'auth'
AS $function$
  select a.id
  from auth.sessions s
  join famille_core.applications a on s.tag='famille:'||a.code
  where s.id = case when coalesce(auth.jwt()->>'session_id','') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                    then (auth.jwt()->>'session_id')::uuid else null end
    and s.user_id=auth.uid()
    and exists (
      select 1 from famille_private.account_devices d
      where d.auth_session_id=s.id and d.user_id=s.user_id
        and d.app_code=a.code and d.status='active'
    )
  limit 1
$function$;

CREATE OR REPLACE FUNCTION famille_core.can_access_outlet(p_org uuid, p_app uuid, p_loc uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'famille_core', 'auth'
AS $function$
  select famille_core.current_app_id()=p_app and exists (
    select 1 from famille_core.locations l
    join famille_core.memberships m on m.organization_id=l.organization_id
      and m.app_id=p_app and m.user_id=auth.uid() and m.status='active'
    join famille_core.role_assignments ra on ra.membership_id=m.id and ra.app_id=m.app_id
      and ra.organization_id=m.organization_id and ra.status='active'
      and ra.starts_at<=now() and (ra.expires_at is null or ra.expires_at>now())
    join famille_core.role_catalog rc on rc.app_id=ra.app_id and rc.role_code=ra.role_code
    join famille_core.organization_apps oa on oa.organization_id=m.organization_id
      and oa.app_id=m.app_id and oa.status='active'
    where l.id=p_loc and l.organization_id=p_org and l.status='active'
      and ((rc.scope_type='organization' and ra.location_id is null)
        or (rc.scope_type='location' and ra.location_id=l.id))
  );
$function$;

CREATE OR REPLACE FUNCTION famille_core.subscription_allows_workspace(p_org uuid, p_app uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'famille_core'
AS $function$
  select famille_core.current_app_id()=p_app and exists (
    select 1 from famille_core.subscriptions s
    where s.organization_id=p_org and s.app_id=p_app
      and ((s.status='active' and (s.starts_at is null or s.starts_at<=now())
        and (s.ends_at is null or s.ends_at>=now()))
        or (s.status='past_due' and s.grace_until is not null and s.grace_until>=now()))
  );
$function$;

CREATE OR REPLACE FUNCTION famille_private.bind_auth_session(p_user_id uuid, p_session_id uuid, p_app_code text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'auth', 'famille_private'
AS $function$
begin
  if p_user_id is null or p_session_id is null or p_app_code not in ('kiosko','bootik','zipple','naxa_services','cotiz','loyable','naxa_hotel','campus237','naxa_security','grillad') then
    raise exception 'invalid_session_binding' using errcode='22023';
  end if;
  update auth.sessions set tag='famille:'||p_app_code where id=p_session_id and user_id=p_user_id;
  return found;
end $function$;

CREATE OR REPLACE FUNCTION famille_private.clear_login_failures(p_login_hash text, p_app_code text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'famille_private'
AS $function$ delete from famille_private.login_guard where login_hash=p_login_hash and app_code=p_app_code $function$;

CREATE OR REPLACE FUNCTION naxa_control_private.staff_password_session(p_actor uuid, p_session uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
 select exists(
  select 1 from naxa_control_private.operators o
  join auth.users u on u.id=o.user_id
  join auth.sessions s on s.user_id=u.id
  left join naxa_control_private.password_lifecycle p on p.user_id=o.user_id
  where o.user_id=p_actor and naxa_control_private.operator_eligible(o.user_id)
   and u.email_confirmed_at is not null and u.raw_app_meta_data->>'app_code'='naxa-control'
   and (p.state='ready' or (p.user_id is null and u.raw_app_meta_data->>'control_password_managed' is distinct from 'true'))
   and s.id=p_session and s.aal::text='aal1'
   and s.created_at>=now()-interval '10 minutes'
   and (s.not_after is null or s.not_after>now())
   and (o.sessions_valid_after is null or s.created_at>o.sessions_valid_after)
   and exists(select 1 from auth.mfa_amr_claims m where m.session_id=s.id and m.authentication_method='password' and m.created_at>=now()-interval '10 minutes')
 )
$function$;

CREATE OR REPLACE FUNCTION naxa_control_private.native_client_admin(p_actor uuid, p_session uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
  select exists (
    select 1
    from naxa_control_private.operators o
    join auth.users u on u.id=o.user_id
    join auth.sessions s on s.user_id=u.id
    left join naxa_control_private.password_lifecycle w on w.user_id=o.user_id
    where o.user_id=p_actor and o.active and o.role_code='administrator'
      and s.id=p_session and (s.aal::text='aal2' or naxa_control_private.staff_password_session(p_actor,p_session))
      and (s.not_after is null or s.not_after>now())
      and (o.sessions_valid_after is null or s.created_at>o.sessions_valid_after)
      and u.raw_app_meta_data->>'app_code'='naxa-control'
      and (w.state='ready' or (w.user_id is null and u.raw_app_meta_data->>'control_password_managed' is distinct from 'true'))
  )
$function$;

CREATE OR REPLACE FUNCTION grillad_private.central_provision(p_event uuid, p_operator uuid, p_user uuid, p_phone text, p_org_name text, p_site_name text, p_plan text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare a uuid; pl uuid; amount bigint; o uuid; s uuid; m uuid; sub uuid; old grillad_private.central_operations%rowtype; v jsonb; data jsonb;
begin
 if p_event is null or not exists(select 1 from auth.users where id=p_operator) or p_user is null or p_phone is null or p_phone!~'^\+[1-9][0-9]{7,14}$' or length(coalesce(btrim(p_org_name),'')) not between 2 and 160 or length(coalesce(btrim(p_site_name),'')) not between 2 and 160 then raise exception 'GRILLAD_PROVISION_INPUT' using errcode='22023';end if;
 data:=jsonb_build_object('user',p_user,'phone',p_phone,'org',btrim(p_org_name),'site',btrim(p_site_name),'plan',p_plan);
 perform pg_advisory_xact_lock(hashtextextended('grillad-central:'||p_user::text,0));
 select * into old from grillad_private.central_operations where id=p_event;
 if found then if old.kind<>'owner' or old.operator_id<>p_operator or old.payload<>data then raise exception 'GRILLAD_CENTRAL_REPLAY' using errcode='22023';end if;return old.result;end if;
 -- Keep verified phone identities. Central internal aliases use the same deterministic identity as the commercial login.
 if not exists(
  select 1 from auth.users u
  cross join lateral (select to_jsonb(u) as identity) source
  cross join lateral (select source.identity->'raw_app_meta_data' as claims) metadata
  where u.id=p_user and (
   (ltrim(source.identity->>'phone','+')=ltrim(p_phone,'+') and source.identity->>'phone_confirmed_at' is not null)
   or (
    source.identity->>'email_confirmed_at' is not null
    and coalesce(source.identity->>'is_anonymous','false')='false'
    and metadata.claims->'grillad_internal'='true'::jsonb
    and metadata.claims->>'grillad_username' ~ '^[a-z][a-z0-9_.-]{3,31}$'
    and u.email='grillad-'||left(encode(sha256(convert_to('grillad:internal:'||(metadata.claims->>'grillad_username'),'UTF8')),'hex'),48)||'@accounts.grillad.invalid'
    and metadata.claims->>'control_client_request'=p_event::text
    and metadata.claims->>'grillad_central_phone_hash'=encode(sha256(convert_to('grillad:central:'||p_event::text||':'||p_phone,'UTF8')),'hex')
   )
  )
 ) then raise exception 'GRILLAD_IDENTITY_UNVERIFIED' using errcode='42501';end if;
 select id into a from famille_core.applications where code='grillad' and status in ('planned','active') for update;
 select id,amount_fcfa into pl,amount from famille_core.plans where app_id=a and code=p_plan and status='active' and code in ('grillad_access_month','grillad_access_year','grillad_premium_month','grillad_premium_year');
 if pl is null then raise exception 'GRILLAD_PLAN' using errcode='22023';end if;
 if exists(select 1 from famille_core.memberships where user_id=p_user and app_id=a and status in ('active','invited','suspended')) or exists(select 1 from famille_core.client_app_access where user_id=p_user and app_id=a and status<>'granted') then raise exception 'GRILLAD_EXISTING_ACCOUNT' using errcode='22023';end if;
 update famille_core.applications set status='active' where id=a and status='planned';
 insert into famille_core.organizations(legal_name,organization_type,status,created_by) values(btrim(p_org_name),'retail','active',p_operator) returning id into o;
 insert into famille_core.organization_apps(organization_id,app_id,status,activated_at) values(o,a,'active',now());
 insert into famille_core.locations(organization_id,name) values(o,btrim(p_site_name)) returning id into s;
 insert into grillad_private.enabled_sites(org,site) values(o,s);
 insert into famille_core.memberships(user_id,organization_id,app_id,status,invited_by,joined_at) values(p_user,o,a,'active',p_operator,now()) returning id into m;
 insert into famille_core.role_assignments(membership_id,app_id,organization_id,role_code,granted_by) values(m,a,o,'owner',p_operator);
 insert into famille_core.client_app_access(user_id,app_id,status,granted_by) values(p_user,a,'granted',p_operator) on conflict(user_id,app_id) do nothing;
 insert into famille_private.account_app_access(user_id,app_code,account_kind,organization_id,role_code,granted_by) values(p_user,'grillad','professional',o,'owner',p_operator);
 -- No trial or free activation: the initial workspace is billing-only until payment confirmation.
 insert into famille_core.subscriptions(organization_id,app_id,plan_id,status,ends_at) values(o,a,pl,'expired',now()-interval '1 second') returning id into sub;
 insert into grillad_private.central_requests(id,org,site,actor,kind,details) values(p_event,o,s,p_user,'renewal',jsonb_build_object('plan',p_plan,'amount',amount,'currency','FCFA'));
 v:=jsonb_build_object('org',o,'site',s,'subscription',sub,'request',p_event,'status','billing_only');
 insert into grillad_private.central_operations values(p_event,'owner',p_operator,data,v,now());return v;
end $function$;

CREATE OR REPLACE FUNCTION public.grillad_central_provision(p_event uuid, p_operator uuid, p_user uuid, p_phone text, p_org_name text, p_site_name text, p_plan text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog'
AS $function$select grillad_private.central_provision(p_event,p_operator,p_user,p_phone,p_org_name,p_site_name,p_plan)$function$;

CREATE OR REPLACE FUNCTION grillad_private.auth_finish(p_hash text, p_user uuid, p_session uuid, p_installation uuid, p_platform text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare d famille_private.account_devices%rowtype;tag_value text;
begin
 if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' or p_user is null or p_session is null or p_installation is null or p_platform not in ('android','web') then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-device:'||p_user::text,0));
 select tag into tag_value from auth.sessions where id=p_session and user_id=p_user for update;
 if not found or (tag_value is not null and tag_value<>'famille:grillad') then return false;end if;
 if not exists(select 1 from famille_private.account_app_access g where g.user_id=p_user and g.app_code='grillad' and g.status='active' and g.starts_at<=now() and (g.ends_at is null or g.ends_at>now())) then return false;end if;
 select * into d from famille_private.account_devices where user_id=p_user and app_code='grillad' and installation_id=p_installation::text;
 if found and d.status<>'active' then return false;end if;
 -- Adapt the family's two-device protection per individual, not per shop.
 -- Never evict a different seller or automatically revoke an active device.
 if d.id is null and (select count(*) from famille_private.account_devices where user_id=p_user and app_code='grillad' and status='active')>=2 then return false;end if;
 if not famille_private.bind_auth_session(p_user,p_session,'grillad') then return false;end if;
 if d.id is null then
  insert into famille_private.account_devices(user_id,app_code,installation_id,auth_session_id,platform,device_label) values(p_user,'grillad',p_installation::text,p_session,p_platform,'GRILLAD');
 else update famille_private.account_devices set auth_session_id=p_session,last_seen_at=now(),platform=p_platform where id=d.id;
 end if;
 perform famille_private.clear_login_failures(p_hash,'grillad');
 insert into famille_private.account_audit_log(actor_id,subject_user_id,app_code,event_code,outcome) values(p_user,p_user,'grillad','device.registered','success');
 return true;
end $function$;

CREATE OR REPLACE FUNCTION grillad_private.business_scope_base(p_org uuid, p_site uuid)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare u uuid:=auth.uid(); a uuid; sid uuid; r text; plan_code text; plan_count bigint;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'GRILLAD_AUTH' using errcode='42501'; end if;
 begin sid:=(auth.jwt()->>'session_id')::uuid; exception when invalid_text_representation then raise exception 'GRILLAD_AUTH' using errcode='42501'; end;
 if sid is null or not exists(select 1 from auth.sessions where id=sid and user_id=u) then raise exception 'GRILLAD_SESSION' using errcode='42501'; end if;
 select id into a from famille_core.applications where code='grillad' and status='active';
 if a is null or famille_core.current_app_id() is distinct from a or
 not exists(select 1 from famille_core.client_app_access where user_id=u and app_id=a and status='granted') or
 not exists(select 1 from famille_core.organizations where id=p_org and status='active') or
 not exists(select 1 from grillad_private.enabled_sites where org=p_org and site=p_site and enabled) or
 not famille_core.can_access_outlet(p_org,a,p_site) or not famille_core.subscription_allows_workspace(p_org,a) then
 raise exception 'GRILLAD_SCOPE' using errcode='42501'; end if;
 select count(*),min(p.code) into plan_count,plan_code from famille_core.subscriptions s join famille_core.plans p on p.id=s.plan_id and p.app_id=s.app_id
 where s.organization_id=p_org and s.app_id=a and p.status='active'
 and ((s.status='active' and (s.starts_at is null or s.starts_at<=now()) and (s.ends_at is null or s.ends_at>=now())) or (s.status='past_due' and s.grace_until is not null and s.grace_until>=now()))
 and ((p.code='grillad_access_month' and p.amount_fcfa=2000 and p.billing_period='monthly') or (p.code='grillad_access_year' and p.amount_fcfa=24000 and p.billing_period='yearly') or (p.code='grillad_premium_month' and p.amount_fcfa=6000 and p.billing_period='monthly') or (p.code='grillad_premium_year' and p.amount_fcfa=60000 and p.billing_period='yearly'));
 if plan_count<>1 or (plan_code like 'grillad_access_%' and (select count(*) from grillad_private.enabled_sites where org=p_org and enabled)<>1) then raise exception 'GRILLAD_ENTITLEMENT' using errcode='42501';end if;
 select ra.role_code into r from famille_core.memberships m join famille_core.role_assignments ra on ra.membership_id=m.id and ra.app_id=m.app_id and ra.organization_id=m.organization_id
 where m.user_id=u and m.app_id=a and m.organization_id=p_org and m.status='active' and ra.status='active' and ra.starts_at<=now() and (ra.expires_at is null or ra.expires_at>now())
 and ((ra.role_code='owner' and ra.location_id is null) or (ra.role_code in ('manager','seller') and ra.location_id=p_site))
 order by case ra.role_code when 'owner' then 1 when 'manager' then 2 else 3 end limit 1;
 if r is null then raise exception 'GRILLAD_ROLE' using errcode='42501'; end if;
 return r;
end $function$;

CREATE OR REPLACE FUNCTION grillad_private.renewal_workspace()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
 select coalesce(jsonb_agg(to_jsonb(x) order by x.organization,x.site),'[]'::jsonb) from (
 select distinct on(e.org) e.org,e.site,l.name,o.legal_name organization,'owner'::text role
 from grillad_private.enabled_sites e join famille_core.locations l on l.id=e.site and l.organization_id=e.org
 join famille_core.organizations o on o.id=e.org and o.status='active'
 join famille_core.applications a on a.code='grillad' and a.id=famille_core.current_app_id() and a.status='active'
 join famille_core.memberships m on m.user_id=auth.uid() and m.organization_id=e.org and m.app_id=a.id and m.status='active'
 join famille_core.role_assignments ra on ra.membership_id=m.id and ra.app_id=a.id and ra.organization_id=e.org and ra.role_code='owner' and ra.location_id is null and ra.status='active' and ra.starts_at<=now() and (ra.expires_at is null or ra.expires_at>now())
 join famille_core.client_app_access ca on ca.user_id=m.user_id and ca.app_id=a.id and ca.status='granted'
 where e.enabled and coalesce(auth.jwt()->>'is_anonymous','false')<>'true'
 and famille_core.can_access_outlet(e.org,a.id,e.site)
 and exists(select 1 from famille_private.account_app_access g where g.user_id=auth.uid() and g.app_code='grillad' and g.organization_id=e.org and (g.location_id is null or g.location_id=e.site) and g.status='active' and g.starts_at<=now() and (g.ends_at is null or g.ends_at>now()))
 and not famille_core.subscription_allows_workspace(e.org,a.id)
 and exists(select 1 from famille_core.subscriptions s join famille_core.plans p on p.id=s.plan_id and p.app_id=s.app_id where s.organization_id=e.org and s.app_id=a.id and s.status in ('expired','past_due','active') and s.ends_at<now() and p.code in ('grillad_access_month','grillad_access_year','grillad_premium_month','grillad_premium_year'))
 and not exists(select 1 from famille_core.subscriptions s where s.organization_id=e.org and s.app_id=a.id and s.status='suspended')
 order by e.org,e.site)x
$function$;

CREATE OR REPLACE FUNCTION naxa_control_private.client_grillad_finish(p_id uuid, p_actor uuid, p_session uuid, p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare r naxa_control_private.client_provision_requests%rowtype; result jsonb;
begin
 select * into r from naxa_control_private.client_provision_requests where id=p_id for update;
 if not found or r.actor<>p_actor or r.state<>'reserved' then raise exception 'CONTROL_STALE_REQUEST' using errcode='42501';end if;
 if not naxa_control_private.native_client_admin(p_actor,p_session) then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if not exists(select 1 from auth.users u where u.id=p_user and u.raw_app_meta_data->>'control_client_request'=r.id::text and (
  (ltrim(u.phone,'+')=ltrim(r.phone,'+') and u.phone_confirmed_at is not null)
  or (u.email_confirmed_at is not null and u.phone is null and u.raw_app_meta_data->'grillad_internal'='true'::jsonb
   and u.raw_app_meta_data->>'grillad_username'='gr-'||left(replace(r.id::text,'-',''),20))
 )) or exists(select 1 from naxa_control_private.operators where user_id=p_user) or exists(select 1 from famille_core.memberships where user_id=p_user) or exists(select 1 from famille_core.client_app_access where user_id=p_user) or exists(select 1 from famille_private.account_app_access where user_id=p_user) then raise exception 'CONTROL_IDENTITY_REVIEW' using errcode='42501';end if;
 -- Product-native provisioning, no duplicate subscription or payment fabrication.
 result:=public.grillad_central_provision(r.id,p_actor,p_user,r.phone,r.organization_name,r.site_name,r.plan_code);
 if result->>'status' is distinct from 'billing_only' then raise exception 'CONTROL_NATIVE_RESULT';end if;
 update naxa_control_private.client_provision_requests set state='complete',target_user=p_user,result=client_grillad_finish.result where id=r.id;
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(p_actor,'client.grillad.provision',r.id,'Native GrillaD billing-only account');
 return result;
end $function$;
