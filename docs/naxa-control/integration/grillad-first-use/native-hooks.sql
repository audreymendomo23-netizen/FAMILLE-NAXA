-- Candidate. Guard exact hosted definitions before replacing; abort on drift.
do $$begin
 if md5(pg_get_functiondef('grillad_private.auth_finish(text,uuid,uuid,uuid,text)'::regprocedure))<>'be105e895dce7ba4754bf30babab0faa' then raise exception 'GRILLAD_BASE_DRIFT_auth_finish';end if;
 if md5(pg_get_functiondef('grillad_private.business_scope_base(uuid,uuid)'::regprocedure))<>'69a9319b0cd9953391ba27ba5728a032' then raise exception 'GRILLAD_BASE_DRIFT_business_scope_base';end if;
 if md5(pg_get_functiondef('naxa_control_private.client_grillad_finish(uuid,uuid,uuid,uuid)'::regprocedure))<>'77e17021d74d04b989a3df917069d44f' then raise exception 'GRILLAD_BASE_DRIFT_client_grillad_finish';end if;
 if md5(pg_get_functiondef('grillad_private.renewal_workspace()'::regprocedure))<>'3e1942b6e1ccb9a5f717e0a8e9298152' then raise exception 'GRILLAD_BASE_DRIFT_renewal_workspace';end if;
end$$;
CREATE OR REPLACE FUNCTION grillad_private.auth_finish(p_hash text, p_user uuid, p_session uuid, p_installation uuid, p_platform text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare d famille_private.account_devices%rowtype;tag_value text;
begin
 if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' or p_user is null or p_session is null or p_installation is null or p_platform not in ('android','web') then return false;end if;
 if not grillad_private.first_use_ready(p_user,p_session,false) then return false;end if;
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
end $function$
;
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
 if not grillad_private.first_use_ready(u,sid,true) then raise exception 'GRILLAD_FIRST_USE_REQUIRED' using errcode='42501';end if;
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
end $function$
;
CREATE OR REPLACE FUNCTION naxa_control_private.client_grillad_finish(p_id uuid, p_actor uuid, p_session uuid, p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare r naxa_control_private.client_provision_requests%rowtype; native_result jsonb;
begin
 select * into r from naxa_control_private.client_provision_requests where id=p_id for update;
 if not found or r.actor<>p_actor or r.state<>'reserved' then raise exception 'CONTROL_STALE_REQUEST' using errcode='42501';end if;
 if not naxa_control_private.native_client_admin(p_actor,p_session) then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if not exists(select 1 from auth.users u where u.id=p_user and u.raw_app_meta_data->>'control_client_request'=r.id::text and (
  (ltrim(u.phone,'+')=ltrim(r.phone,'+') and u.phone_confirmed_at is not null)
  or (u.email_confirmed_at is not null and u.phone is null and u.raw_app_meta_data->'grillad_internal'='true'::jsonb
   and u.raw_app_meta_data->>'grillad_username'='gr-'||left(replace(r.id::text,'-',''),20))
 )) or exists(select 1 from naxa_control_private.operators where user_id=p_user) or exists(select 1 from famille_core.memberships where user_id=p_user) or exists(select 1 from famille_core.client_app_access where user_id=p_user) or exists(select 1 from famille_private.account_app_access where user_id=p_user) then raise exception 'CONTROL_IDENTITY_REVIEW' using errcode='42501';end if;
 if not exists(select 1 from auth.users where id=p_user and raw_app_meta_data->'grillad_internal'='true'::jsonb and raw_app_meta_data->'must_change_password'='true'::jsonb) then raise exception 'CONTROL_FIRST_USE_REQUIRED' using errcode='42501';end if;
 -- Product-native provisioning, no duplicate subscription or payment fabrication.
 native_result:=public.grillad_central_provision(r.id,p_actor,p_user,r.phone,r.organization_name,r.site_name,r.plan_code);
 if native_result->>'status' is distinct from 'billing_only' then raise exception 'CONTROL_NATIVE_RESULT';end if;
 update naxa_control_private.client_provision_requests set state='complete',target_user=p_user,result=native_result where id=r.id;
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(p_actor,'client.grillad.provision',r.id,'Native GrillaD billing-only account');
 return native_result;
end $function$
;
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
 where e.enabled and grillad_private.first_use_ready(auth.uid(),case when auth.jwt()->>'session_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then (auth.jwt()->>'session_id')::uuid else null end,true) and coalesce(auth.jwt()->>'is_anonymous','false')<>'true'
 and famille_core.can_access_outlet(e.org,a.id,e.site)
 and exists(select 1 from famille_private.account_app_access g where g.user_id=auth.uid() and g.app_code='grillad' and g.organization_id=e.org and (g.location_id is null or g.location_id=e.site) and g.status='active' and g.starts_at<=now() and (g.ends_at is null or g.ends_at>now()))
 and not famille_core.subscription_allows_workspace(e.org,a.id)
 and exists(select 1 from famille_core.subscriptions s join famille_core.plans p on p.id=s.plan_id and p.app_id=s.app_id where s.organization_id=e.org and s.app_id=a.id and s.status in ('expired','past_due','active') and s.ends_at<now() and p.code in ('grillad_access_month','grillad_access_year','grillad_premium_month','grillad_premium_year'))
 and not exists(select 1 from famille_core.subscriptions s where s.organization_id=e.org and s.app_id=a.id and s.status='suspended')
 order by e.org,e.site)x
$function$
;
