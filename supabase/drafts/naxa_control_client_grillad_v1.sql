-- Candidate: My NAXA client provisioning, GrillaD pilot. No product writes during installation.
begin;
create table naxa_control_private.client_provision_requests(
 id uuid primary key, actor uuid not null references auth.users(id), phone text not null unique,
 organization_name text not null, site_name text not null, plan_code text not null,
 identity_note text not null, state text not null check(state in ('reserved','complete','review')),
 target_user uuid references auth.users(id), result jsonb, created_at timestamptz not null default clock_timestamp()
);
alter table naxa_control_private.client_provision_requests enable row level security;
revoke all on naxa_control_private.client_provision_requests from public,anon,authenticated,service_role;
-- Reserve before the Auth call. No password or token is stored; uncertain requests require review.
create function naxa_control_private.client_grillad_reserve(p_id uuid,p_phone text,p_org text,p_site text,p_plan text,p_note text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' or auth.jwt()->>'aal' is distinct from 'aal2' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_id is null or p_phone is null or p_phone !~ '^[+][1-9][0-9]{7,14}$' or length(coalesce(btrim(p_org),'')) not between 2 and 160 or length(coalesce(btrim(p_site),'')) not between 2 and 160 or length(coalesce(btrim(p_note),'')) not between 15 and 500 or not exists(select 1 from famille_core.plans p join famille_core.applications a on a.id=p.app_id where a.code='grillad' and a.status in ('active','planned') and p.code=p_plan and p.status='active' and p.code in ('grillad_access_month','grillad_access_year','grillad_premium_month','grillad_premium_year')) then raise exception 'CONTROL_INVALID_CLIENT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('control-client:'||p_phone,0));
 if exists(select 1 from auth.users u where ltrim(u.phone,'+')=ltrim(p_phone,'+')) then raise exception 'CONTROL_EXISTING_IDENTITY_REVIEW' using errcode='42501';end if;
 insert into naxa_control_private.client_provision_requests(id,actor,phone,organization_name,site_name,plan_code,identity_note,state) values(p_id,auth.uid(),p_phone,btrim(p_org),btrim(p_site),p_plan,btrim(p_note),'reserved');
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'client.grillad.reserve',p_id,'Verified identity and customer consent attested by administrator');
 return true;
end $$;
-- Finalize from service runtime only, rechecking live administrator session and target markers.
create function naxa_control_private.client_grillad_finish(p_id uuid,p_actor uuid,p_session uuid,p_user uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare r naxa_control_private.client_provision_requests%rowtype; result jsonb;
begin
 select * into r from naxa_control_private.client_provision_requests where id=p_id for update;
 if not found or r.actor<>p_actor or r.state<>'reserved' then raise exception 'CONTROL_STALE_REQUEST' using errcode='42501';end if;
 if not exists(select 1 from naxa_control_private.operators o join auth.sessions s on s.user_id=o.user_id join auth.users u on u.id=o.user_id where o.user_id=p_actor and o.role_code='administrator' and o.active and s.id=p_session and s.aal::text='aal2' and (o.sessions_valid_after is null or s.created_at>o.sessions_valid_after) and u.raw_app_meta_data->>'app_code'='naxa-control') then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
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
end $$;
revoke all on function naxa_control_private.client_grillad_reserve(uuid,text,text,text,text,text),naxa_control_private.client_grillad_finish(uuid,uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.client_grillad_reserve(uuid,text,text,text,text,text) to authenticated;
grant execute on function naxa_control_private.client_grillad_finish(uuid,uuid,uuid,uuid) to service_role;
create function public.naxa_control_client_grillad_reserve(p_id uuid,p_phone text,p_org text,p_site text,p_plan text,p_note text) returns boolean language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.client_grillad_reserve(p_id,p_phone,p_org,p_site,p_plan,p_note)$$;
create function public.naxa_control_client_grillad_finish(p_id uuid,p_actor uuid,p_session uuid,p_user uuid) returns jsonb language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.client_grillad_finish(p_id,p_actor,p_session,p_user)$$;
revoke all on function public.naxa_control_client_grillad_reserve(uuid,text,text,text,text,text),public.naxa_control_client_grillad_finish(uuid,uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.naxa_control_client_grillad_reserve(uuid,text,text,text,text,text) to authenticated;
grant execute on function public.naxa_control_client_grillad_finish(uuid,uuid,uuid,uuid) to service_role;
create function naxa_control_private.client_grillad_status(p_id uuid) returns text
language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' or auth.jwt()->>'aal' is distinct from 'aal2' then
  raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';
 end if;
 return coalesce((select r.state from naxa_control_private.client_provision_requests r
  where r.id=p_id and r.actor=auth.uid()),'not_found');
end
$$;
create function public.naxa_control_client_grillad_status(p_id uuid) returns text
language sql stable security invoker set search_path=pg_catalog as $$
 select naxa_control_private.client_grillad_status(p_id)
$$;
revoke all on function naxa_control_private.client_grillad_status(uuid),public.naxa_control_client_grillad_status(uuid) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.client_grillad_status(uuid),public.naxa_control_client_grillad_status(uuid) to authenticated;
commit;
