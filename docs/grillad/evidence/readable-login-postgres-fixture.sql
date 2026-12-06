-- ONLY for disposable PostgreSQL in GrillaD CI. Never run against hosted production.
-- Exact fixture/registry/contracts reused from My NAXA 2507330ab4bacb19e1bad5e61b9040fcc090717f and successful run 47668880092.

-- Source grillad-first-use/native-contract-fixture.sql blob cb04606e80df25760ead933e140f2805ed7cc84d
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


-- Source grillad-first-use/guard.sql blob 2fd4c40b0031417a6f6584ec888d88d14664148b
-- Candidate only. Installed together with the guarded native gateways after qualification.
create table grillad_private.first_use_rotation(
 request_id uuid primary key references naxa_control_private.client_provision_requests(id),
 user_id uuid not null unique references auth.users(id),
 attempt uuid not null unique,
 started_at timestamptz not null default clock_timestamp(),
 completed_at timestamptz,
 check(completed_at is null or completed_at>=started_at)
);
alter table grillad_private.first_use_rotation enable row level security;
alter table grillad_private.first_use_rotation force row level security;
revoke all on grillad_private.first_use_rotation from public,anon,authenticated,service_role;
-- The service may identify only the precise confirmed central identity, never by a caller-selected tenant.
create function grillad_private.first_use_context(p_user uuid,p_request uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
 select jsonb_build_object('state',case when t.completed_at is not null then 'complete' when t.attempt is not null then 'rotating' else 'pending' end,'attempt',t.attempt)
 from naxa_control_private.client_provision_requests r join auth.users u on u.id=r.target_user
 left join grillad_private.first_use_rotation t on t.request_id=r.id and t.user_id=u.id
 where r.id=p_request and r.state='complete' and u.id=p_user and u.email_confirmed_at is not null
 and u.raw_app_meta_data->'grillad_internal'='true'::jsonb
 and u.raw_app_meta_data->>'control_client_request'=r.id::text
 and u.raw_app_meta_data->>'grillad_username'='gr-'||left(replace(r.id::text,'-',''),20)
 and u.email='grillad-'||left(encode(sha256(convert_to('grillad:internal:'||(u.raw_app_meta_data->>'grillad_username'),'UTF8')),'hex'),48)||'@accounts.grillad.invalid'
 and u.raw_app_meta_data->>'grillad_central_phone_hash'=encode(sha256(convert_to('grillad:central:'||r.id::text||':'||r.phone,'UTF8')),'hex')
$$;
create function grillad_private.first_use_ready(p_user uuid,p_session uuid,p_bound boolean) returns boolean
language plpgsql stable security definer set search_path=pg_catalog as $$
declare m jsonb; rid uuid; completed timestamptz; ctx jsonb;
begin
 select raw_app_meta_data into m from auth.users where id=p_user;
 if not found then return false;end if;
 select id into rid from naxa_control_private.client_provision_requests where target_user=p_user and state='complete' limit 1;
 if rid is null then return not(coalesce(m->'grillad_internal'='true'::jsonb,false) and m ? 'control_client_request'); end if;
 ctx:=grillad_private.first_use_context(p_user,rid);
 if ctx->>'state' is distinct from 'complete' or m->>'grillad_first_use_attempt' is distinct from ctx->>'attempt' or m->'must_change_password' is distinct from 'false'::jsonb then return false;end if;
 select completed_at into completed from grillad_private.first_use_rotation where request_id=rid and user_id=p_user;
 return exists(select 1 from auth.sessions s where s.id=p_session and s.user_id=p_user and s.created_at>=completed and (s.not_after is null or s.not_after>now()) and (not p_bound or s.tag='famille:grillad'));
end $$;
create function grillad_private.first_use_begin(p_user uuid,p_request uuid,p_attempt uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if p_attempt is null or grillad_private.first_use_context(p_user,p_request)->>'state' is distinct from 'pending' or not exists(select 1 from auth.users where id=p_user and raw_app_meta_data->'must_change_password'='true'::jsonb) then return false;end if;
 insert into grillad_private.first_use_rotation(request_id,user_id,attempt) values(p_request,p_user,p_attempt) on conflict do nothing;
 return found;
end $$;
create function grillad_private.first_use_finish(p_user uuid,p_request uuid,p_attempt uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if p_attempt is null or grillad_private.first_use_context(p_user,p_request)->>'attempt' is distinct from p_attempt::text or not exists(select 1 from auth.users where id=p_user and raw_app_meta_data->>'grillad_first_use_attempt'=p_attempt::text and raw_app_meta_data->'must_change_password'='false'::jsonb) then return false;end if;
 update grillad_private.first_use_rotation set completed_at=coalesce(completed_at,clock_timestamp()) where request_id=p_request and user_id=p_user and attempt=p_attempt;
 return found;
end $$;
create function public.grillad_first_use_context(p_user uuid,p_request uuid) returns jsonb language sql security invoker set search_path=pg_catalog as $$select grillad_private.first_use_context(p_user,p_request)$$;
create function public.grillad_first_use_begin(p_user uuid,p_request uuid,p_attempt uuid) returns boolean language sql security invoker set search_path=pg_catalog as $$select grillad_private.first_use_begin(p_user,p_request,p_attempt)$$;
create function public.grillad_first_use_finish(p_user uuid,p_request uuid,p_attempt uuid) returns boolean language sql security invoker set search_path=pg_catalog as $$select grillad_private.first_use_finish(p_user,p_request,p_attempt)$$;
revoke all on function grillad_private.first_use_ready(uuid,uuid,boolean),grillad_private.first_use_context(uuid,uuid),grillad_private.first_use_begin(uuid,uuid,uuid),grillad_private.first_use_finish(uuid,uuid,uuid),public.grillad_first_use_context(uuid,uuid),public.grillad_first_use_begin(uuid,uuid,uuid),public.grillad_first_use_finish(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function grillad_private.first_use_context(uuid,uuid),grillad_private.first_use_begin(uuid,uuid,uuid),grillad_private.first_use_finish(uuid,uuid,uuid),public.grillad_first_use_context(uuid,uuid),public.grillad_first_use_begin(uuid,uuid,uuid),public.grillad_first_use_finish(uuid,uuid,uuid) to service_role;


-- Source client-access-reset/client-login-alias-fixture.sql blob f17f0dc3c7917205357ad5dc733604f517d74c10
-- Disposable database only. Reuse exact hosted native admin and GrillaD identity contracts.
alter table famille_core.applications add unique(code);
create schema ns_control_private;
create table ns_control_private.promoter_requests(id uuid primary key,login_id text,auth_alias text,completed_at timestamptz,auth_user_id uuid,account_id uuid);
create table public.ns_accounts(id uuid primary key,auth_user_id uuid,login_id text unique,auth_alias text,status text);


-- Source client-access-reset/client-login-alias-registry.sql blob 579ae4fbdd6ee04754d78f492b7a1c9e44c96aef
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


-- Source client-access-reset/client-login-alias-test.sql blob 03aa2d376b789ff880282b00a3023d3895b46450
begin;
do $test$
declare actor uuid:='10000000-0000-4000-8000-000000000001'; session uuid:='30000000-0000-4000-8000-000000000001'; req uuid; u uuid; phone text:='+10000000000'; login text; v text; n integer; acc uuid; alias text;
begin
 insert into famille_core.applications(id,code,status) values(gen_random_uuid(),'grillad','active'),(gen_random_uuid(),'naxa_services','planned');
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values(actor,'admin@example.invalid',now(),'{"app_code":"naxa-control"}');
 insert into auth.sessions(id,user_id,created_at,aal,not_after) values(session,actor,now(),'aal1',now()+interval '10 minutes');
 insert into auth.mfa_amr_claims(session_id,authentication_method,created_at) values(session,'password',now());
 insert into naxa_control_private.operators(user_id,role_code,active) values(actor,'administrator',true);
 for n in 1..2 loop
  req:=('2000000'||n||'-0000-4000-8000-000000000001')::uuid; u:=gen_random_uuid(); login:='gr-'||left(replace(req::text,'-',''),20);
  insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values(u,'grillad-'||left(encode(sha256(convert_to('grillad:internal:'||login,'UTF8')),'hex'),48)||'@accounts.grillad.invalid',now(),jsonb_build_object('grillad_internal',true,'grillad_username',login,'control_client_request',req::text,'grillad_central_phone_hash',encode(sha256(convert_to('grillad:central:'||req::text||':'||phone,'UTF8')),'hex'),'must_change_password',true));
  insert into naxa_control_private.client_provision_requests(id,actor,phone,organization_name,site_name,plan_code,state,target_user) values(req,actor,phone,'Fixture','Site','grillad_access_month','complete',u);
  if public.naxa_control_assign_client_login_alias('grillad',login,'MENDOMO',u,session) is not null then raise exception 'foreign actor accepted';end if;
  v:=public.naxa_control_assign_client_login_alias('grillad',login,'MENDOMO',actor,session);
  if (n=1 and v is distinct from 'GR-MENDOMO') or (n=2 and v is distinct from 'GR-MENDOMO-2') then raise exception 'homonym allocation failed: %',v;end if;
  if public.naxa_control_resolve_client_login_alias('grillad',lower(v)) is distinct from login then raise exception 'case-insensitive lookup failed';end if;
  if public.naxa_control_assign_client_login_alias('grillad',login,'OTHER',actor,session) is distinct from v then raise exception 'identity reassigned';end if;
  if public.naxa_control_resolve_client_login_alias('naxa_services',v) is not null then raise exception 'cross-app resolution';end if;
 end loop;
 req:=gen_random_uuid();u:=gen_random_uuid();acc:=gen_random_uuid();login:='NS-0123456789AB';alias:='ns-'||req||'@example.invalid';
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values(u,alias,now(),jsonb_build_object('app_code','naxa-services','control_naxa_services_request',req::text));
 insert into public.ns_accounts(id,auth_user_id,login_id,auth_alias,status) values(acc,u,login,alias,'active');
 insert into ns_control_private.promoter_requests(id,login_id,auth_alias,completed_at,auth_user_id,account_id) values(req,login,alias,now(),u,acc);
 if public.naxa_control_assign_client_login_alias('naxa_services',login,'MENDOMO',actor,session) is distinct from 'NS-MENDOMO' then raise exception 'NS alias allocation';end if;
 if public.naxa_control_resolve_client_login_alias('naxa_services','ns-mendomo') is distinct from login then raise exception 'NS resolution';end if;
 begin
  insert into public.ns_accounts(id,login_id,status) values(gen_random_uuid(),'NS-MENDOMO','active');
  raise exception 'native namespace collision accepted';
 exception when unique_violation then null; end;
 update public.ns_accounts set status='inactive' where id=acc;
 if public.naxa_control_resolve_client_login_alias('naxa_services','NS-MENDOMO') is not null then raise exception 'disabled identity resolved';end if;
 if has_function_privilege('authenticated','public.naxa_control_assign_client_login_alias(text,text,text,uuid,uuid)','execute') or has_function_privilege('anon','public.naxa_control_resolve_client_login_alias(text,text)','execute') then raise exception 'public access';end if;
 raise notice 'CLIENT_LOGIN_ALIAS_CONTRACT_PASS';
end $test$;
rollback;

-- Persistent synthetic fixture only in the disposable CI container, for subsequent handler test.
-- No real Auth users, passwords, commercial data or external calls.
grant usage on schema naxa_control_private to service_role;
do $seed$
declare actor uuid:='10000000-0000-4000-8000-000000000001'; session uuid:='30000000-0000-4000-8000-000000000001'; req uuid; uid uuid; phone text:='+10000000000'; native text; alias text; n integer;
begin
 insert into famille_core.applications(id,code,status) values(gen_random_uuid(),'grillad','active'),(gen_random_uuid(),'naxa_services','planned');
 insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values(actor,'admin@example.invalid',now(),'{"app_code":"naxa-control"}');
 insert into auth.sessions(id,user_id,created_at,aal,not_after) values(session,actor,now(),'aal1',now()+interval '10 minutes');
 insert into auth.mfa_amr_claims(session_id,authentication_method,created_at) values(session,'password',now());
 insert into naxa_control_private.operators(user_id,role_code,active) values(actor,'administrator',true);
 for n in 1..2 loop
  req:=('01234567-89ab-cdef-abcd-0123456789a'||n)::uuid;
  uid:=('10000000-0000-4000-8000-00000000000'||(n+1)::text)::uuid;
  -- Change first 20 hexadecimal digits for the second homonym.
  if n=1 then req:='11234567-89ab-cdef-abcd-0123456789ab';end if;
  if n=2 then req:='01234567-89ab-cdef-abcd-0123456789ab';uid:='10000000-0000-4000-8000-000000000001';end if;
  -- Use a distinct operator ID from the fixture handler identity.
  if n=2 then uid:='20000000-0000-4000-8000-000000000002';end if;
  native:='gr-'||left(replace(req::text,'-',''),20);
  insert into auth.users(id,email,email_confirmed_at,raw_app_meta_data) values(uid,'grillad-'||left(encode(sha256(convert_to('grillad:internal:'||native,'UTF8')),'hex'),48)||'@accounts.grillad.invalid',now(),jsonb_build_object('grillad_internal',true,'grillad_username',native,'control_client_request',req::text,'grillad_central_phone_hash',encode(sha256(convert_to('grillad:central:'||req::text||':'||phone,'UTF8')),'hex'),'must_change_password',true));
  insert into naxa_control_private.client_provision_requests(id,actor,phone,organization_name,site_name,plan_code,state,target_user) values(req,actor,phone,'Fixture','Site','grillad_access_month','complete',uid);
  alias:=public.naxa_control_assign_client_login_alias('grillad',native,'MENDOMO',actor,session);
  if alias is distinct from case when n=1 then 'GR-MENDOMO' else 'GR-MENDOMO-2' end then raise exception 'fixture allocation failed';end if;
 end loop;
end $seed$;
set role service_role;
do $acl$
begin
 if public.naxa_control_resolve_client_login_alias('grillad',' gr-mendomo-2 ') is distinct from 'gr-0123456789abcdefabcd' then raise exception 'service resolver failed';end if;
 if public.naxa_control_resolve_client_login_alias('grillad','GR-INCONNU') is not null then raise exception 'unknown alias';end if;
 if public.naxa_control_resolve_client_login_alias('naxa_services','GR-MENDOMO-2') is not null then raise exception 'cross app';end if;
 if has_table_privilege(current_user,'naxa_control_private.client_login_aliases','SELECT') then raise exception 'direct read';end if;
end $acl$;
reset role;
