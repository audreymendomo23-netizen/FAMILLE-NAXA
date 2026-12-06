-- Isolated qualification candidate only; never apply to hosted without explicit release gate.
-- National Finance/Support only; active explicit apps; managed identities; AAL policy unchanged.
begin;
create function naxa_control_private.staff_scoped_provisionable(p_request uuid) returns boolean
language sql stable security definer set search_path=pg_catalog as $gate$
 select coalesce(naxa_control_private.operator_role()='administrator' and exists(
 select 1 from naxa_control_private.staff_requests r
 where r.id=p_request and r.provisioned_user is null and r.role_code in ('finance','support')
 and r.region_code='ALL' and r.territory is null and cardinality(r.app_ids)>0
 and cardinality(r.app_ids)=(select count(*) from famille_core.applications a where a.id=any(r.app_ids) and a.status='active')
 ),false)
$gate$;
revoke all on function naxa_control_private.staff_scoped_provisionable(uuid) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.staff_scoped_provisionable(uuid) to authenticated;
create function public.naxa_control_staff_scoped_provisionable(p_request uuid) returns boolean
language sql stable security invoker set search_path=pg_catalog as $gate$
 select naxa_control_private.staff_scoped_provisionable(p_request)
$gate$;
revoke all on function public.naxa_control_staff_scoped_provisionable(uuid) from public,anon,authenticated,service_role;
grant execute on function public.naxa_control_staff_scoped_provisionable(uuid) to authenticated;
create or replace function naxa_control_private.staff_bind(p_request uuid,p_user uuid,p_reason text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare r naxa_control_private.staff_requests%rowtype;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_user is null or p_user=auth.uid() or length(coalesce(btrim(p_reason),'')) not between 10 and 300 then raise exception 'CONTROL_INVALID_BIND' using errcode='22023';end if;
 select * into r from naxa_control_private.staff_requests where id=p_request for update;
 if not found or r.provisioned_user is not null then raise exception 'CONTROL_STALE_REQUEST' using errcode='40001';end if;
 if r.role_code not in ('commercial','technical','brand_ambassador') and not (naxa_control_private.staff_scoped_provisionable(r.id) and exists(select 1 from auth.users u where u.id=p_user and u.raw_app_meta_data->>'control_password_managed'='true')) then raise exception 'CONTROL_SCOPE_QUALIFICATION_REQUIRED' using errcode='42501';end if;
 if not exists(select 1 from auth.users u where u.id=p_user and lower(u.email)=r.email and u.email_confirmed_at is not null and u.raw_app_meta_data->>'app_code'='naxa-control' and u.raw_app_meta_data->>'control_request_id'=r.id::text)
 or exists(select 1 from famille_core.client_app_access where user_id=p_user)
 or exists(select 1 from famille_core.memberships where user_id=p_user)
 or exists(select 1 from naxa_control_private.operators where user_id=p_user)
 or (select count(*) from famille_core.applications a where a.id=any(r.app_ids) and a.status in ('active','planned'))<>cardinality(r.app_ids)
 then raise exception 'CONTROL_DEDICATED_IDENTITY_REQUIRED' using errcode='42501';end if;
 insert into naxa_control_private.operators(user_id,role_code) values(p_user,r.role_code);
 insert into naxa_control_private.operator_app_scopes(user_id,app_id) select p_user,unnest(r.app_ids);
 insert into naxa_control_private.operator_territories(user_id,region_code,territory) values(p_user,r.region_code,r.territory);
 update naxa_control_private.staff_requests set provisioned_user=p_user,provisioned_at=now() where id=r.id;
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'staff.bind',p_user,btrim(p_reason));
 return true;
end $$;
create or replace function naxa_control_private.password_pending_identity(p_request uuid) returns uuid
language plpgsql stable security definer set search_path=pg_catalog as $$
declare candidate uuid;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 select u.id into strict candidate from naxa_control_private.staff_requests r join auth.users u on lower(u.email)=r.email
 where r.id=p_request and r.provisioned_user is null and (r.role_code in ('commercial','technical','brand_ambassador') or naxa_control_private.staff_scoped_provisionable(r.id))
 and u.email_confirmed_at is not null and u.raw_app_meta_data->>'app_code'='naxa-control'
 and u.raw_app_meta_data->>'control_password_managed'='true' and u.raw_app_meta_data->>'control_request_id'=r.id::text
 and not exists(select 1 from naxa_control_private.operators o where o.user_id=u.id)
 and not exists(select 1 from famille_core.memberships m where m.user_id=u.id)
 and not exists(select 1 from famille_core.client_app_access c where c.user_id=u.id);
 return candidate;
exception when no_data_found then return null;
end $$;
commit;
