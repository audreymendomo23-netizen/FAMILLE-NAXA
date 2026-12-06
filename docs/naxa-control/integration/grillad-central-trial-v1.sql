-- GrillaD: one free 72-hour period after verified first-use, no payment evidence created.
create table grillad_private.central_trials(
 request_id uuid primary key references naxa_control_private.client_provision_requests(id),
 user_id uuid not null unique references auth.users(id),
 contact_hash text not null unique check(contact_hash ~ '^[0-9a-f]{64}$'),
 subscription_id uuid not null unique references famille_core.subscriptions(id),
 starts_at timestamptz not null, ends_at timestamptz not null,
 check(ends_at=starts_at+interval '72 hours')
);
alter table grillad_private.central_trials enable row level security;
revoke all on grillad_private.central_trials from public,anon,authenticated,service_role;
create function grillad_private.grant_central_trial(p_request uuid,p_user uuid,p_completed timestamptz) returns boolean
language plpgsql security definer set search_path=pg_catalog as $trial$
declare r naxa_control_private.client_provision_requests%rowtype; s famille_core.subscriptions%rowtype; h text;
begin
 if p_completed is null or p_completed>clock_timestamp() then return false; end if;
 select * into r from naxa_control_private.client_provision_requests where id=p_request and target_user=p_user and state='complete' for update;
 if not found or r.result->>'status' <> 'billing_only' or not exists(select 1 from grillad_private.first_use_rotation f where f.request_id=p_request and f.user_id=p_user and f.completed_at=p_completed) then return false;end if;
 if not exists(select 1 from auth.users u where u.id=p_user and u.email_confirmed_at is not null and u.deleted_at is null and u.raw_app_meta_data->'grillad_internal'='true'::jsonb and u.raw_app_meta_data->'must_change_password'='false'::jsonb and u.raw_app_meta_data->>'control_client_request'=p_request::text) then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('grillad-trial-contact:'||r.phone,0));
 h:=encode(sha256(convert_to('grillad-central-trial:'||r.phone,'UTF8')),'hex');
 if exists(select 1 from grillad_private.central_trials where request_id=p_request or user_id=p_user or contact_hash=h) or exists(select 1 from grillad_private.signup_trials where user_id=p_user or contact_phone=r.phone) then return false;end if;
 select * into s from famille_core.subscriptions where id=(r.result->>'subscription')::uuid and organization_id=(r.result->>'org')::uuid for update;
 if not found or s.status<>'expired' or s.starts_at is not null or s.grace_until is not null or not exists(select 1 from famille_core.plans pl join famille_core.applications a on a.id=pl.app_id where pl.id=s.plan_id and a.id=s.app_id and a.code='grillad' and pl.code=r.plan_code and pl.status='active') then return false;end if;
 if exists(select 1 from famille_core.subscriptions x where x.organization_id=s.organization_id and x.app_id=s.app_id and x.id<>s.id) or exists(select 1 from famille_core.payment_intents i where i.subscription_id=s.id) then return false;end if;
 insert into grillad_private.central_trials values(p_request,p_user,h,s.id,p_completed,p_completed+interval '72 hours');
 update famille_core.subscriptions set status=case when p_completed+interval '72 hours'>now() then 'active' else 'expired' end,starts_at=p_completed,ends_at=p_completed+interval '72 hours',updated_at=now() where id=s.id;
 return true;
end $trial$;
revoke all on function grillad_private.grant_central_trial(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;
create function grillad_private.activate_central_trial_after_rotation() returns trigger
language plpgsql security definer set search_path=pg_catalog as $trigger$
begin
 if new.completed_at is not null and (old.completed_at is distinct from new.completed_at) then
  perform grillad_private.grant_central_trial(new.request_id,new.user_id,new.completed_at);
 end if;
 return new;
end $trigger$;
revoke all on function grillad_private.activate_central_trial_after_rotation() from public,anon,authenticated,service_role;
create trigger central_trial_after_rotation after update of completed_at on grillad_private.first_use_rotation for each row execute function grillad_private.activate_central_trial_after_rotation();
CREATE OR REPLACE FUNCTION grillad_private.self_trial(p_user uuid, p_session uuid, p_email text, p_name text, p_phone text, p_org text, p_site text, p_terms text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare a uuid;pl uuid;o uuid;s uuid;m uuid;sub uuid;t timestamptz:=now();h text;old grillad_private.signup_trials%rowtype;
begin
 if p_user is null or p_session is null or p_email is null or p_terms is distinct from 'grillad-2026-11-28-v1' or p_phone is null or p_phone!~'^\+[1-9][0-9]{7,14}$' or length(coalesce(btrim(p_name),'')) not between 2 and 80 or length(coalesce(btrim(p_org),'')) not between 2 and 160 or length(coalesce(btrim(p_site),'')) not between 2 and 160 or concat(p_name,p_org,p_site)~'[[:cntrl:]]' then raise exception 'GRILLAD_SIGNUP_INPUT' using errcode='22023';end if;
 if not exists(
  select 1 from auth.users u
  where u.id=p_user and lower(u.email)=lower(p_email)
    and coalesce(to_jsonb(u)->>'is_anonymous','false')='false'
    and (
      (p_email ~ '^grillad-[0-9a-f]{48}@accounts[.]grillad[.]invalid$' and u.raw_app_meta_data->>'grillad_internal'='true')
      or (p_email ~ '^grillad-naxa-[0-9a-f]{48}@accounts[.]grillad[.]invalid$' and u.raw_app_meta_data->>'grillad_federated'='true'
          and u.raw_app_meta_data->>'naxa_subject' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
    )
 ) or not exists(
  select 1 from auth.sessions s where s.id=p_session and s.user_id=p_user and (s.tag is null or s.tag='famille:grillad')
 ) then raise exception 'GRILLAD_IDENTITY_UNVERIFIED' using errcode='42501';end if;
 h:=encode(sha256(convert_to('grillad-trial:'||lower(p_email),'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended('grillad-central:'||p_user::text,0));
 perform pg_advisory_xact_lock(hashtextextended('grillad-trial:'||h,0));
 perform pg_advisory_xact_lock(hashtextextended('grillad-trial-contact:'||p_phone,0));
 select * into old from grillad_private.signup_trials where user_id=p_user;
 if found then return jsonb_build_object('org',old.org,'site',old.site,'trial_ends_at',old.ends_at);end if;
 if exists(select 1 from grillad_private.signup_trials where email_hash=h or contact_phone=p_phone) or exists(select 1 from grillad_private.central_trials where user_id=p_user or contact_hash=encode(sha256(convert_to('grillad-central-trial:'||p_phone,'UTF8')),'hex')) then raise exception 'GRILLAD_TRIAL_USED' using errcode='42501';end if;
 select id into a from famille_core.applications where code='grillad' and status in ('planned','active') for update;
 select id into pl from famille_core.plans where app_id=a and code='grillad_premium_month' and status='active';
 if pl is null then raise exception 'GRILLAD_PLAN' using errcode='22023';end if;
 if exists(select 1 from famille_core.memberships where user_id=p_user and app_id=a) or exists(select 1 from famille_core.client_app_access where user_id=p_user and app_id=a) or exists(select 1 from famille_private.account_app_access where user_id=p_user and app_code='grillad') then raise exception 'GRILLAD_EXISTING_ACCOUNT' using errcode='42501';end if;
 update famille_core.applications set status='active' where id=a and status='planned';
 insert into famille_core.organizations(legal_name,organization_type,status,created_by) values(btrim(p_org),'retail','active',p_user) returning id into o;
 insert into famille_core.organization_apps(organization_id,app_id,status,activated_at) values(o,a,'active',t);
 insert into famille_core.locations(organization_id,name) values(o,btrim(p_site)) returning id into s;
 insert into grillad_private.enabled_sites(org,site) values(o,s);
 insert into famille_core.memberships(user_id,organization_id,app_id,status,joined_at) values(p_user,o,a,'active',t) returning id into m;
 insert into famille_core.role_assignments(membership_id,app_id,organization_id,role_code,granted_by) values(m,a,o,'owner',p_user);
 insert into famille_core.client_app_access(user_id,app_id,status,granted_by) values(p_user,a,'granted',p_user);
 insert into famille_private.account_app_access(user_id,app_code,account_kind,organization_id,role_code,granted_by) values(p_user,'grillad','professional',o,'owner',p_user);
 insert into famille_core.subscriptions(organization_id,app_id,plan_id,status,starts_at,ends_at) values(o,a,pl,'active',t,t+interval '72 hours') returning id into sub;
 insert into grillad_private.signup_trials values(p_user,h,o,s,sub,p_phone,p_terms,t,t+interval '72 hours');
 insert into grillad_private.personal_profiles(user_id,display_name,revision) values(p_user,btrim(p_name),1);
 return jsonb_build_object('org',o,'site',s,'trial_ends_at',t+interval '72 hours');
end $function$
;
-- Backfill only previously verified first-use activations, preserving their original timestamp.
select grillad_private.grant_central_trial(request_id,user_id,completed_at) from grillad_private.first_use_rotation where completed_at is not null order by completed_at;
