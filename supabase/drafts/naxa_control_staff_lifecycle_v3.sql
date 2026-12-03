-- B1 candidate only. Apply in disposable qualification; no hosted migration.
begin;
create table naxa_control_private.staff_requests(
 id uuid primary key default gen_random_uuid(),
 requested_by uuid not null references naxa_control_private.operators(user_id),
 display_name text not null check(length(display_name) between 2 and 160),
 email text not null check(length(email)<=254),
 role_code text not null check(role_code in ('commercial','technical','brand_ambassador','finance','support')),
 app_ids uuid[] not null check(cardinality(app_ids) between 1 and 20),
 region_code text not null check(region_code in ('ALL','AD','CE','ES','EN','LT','NO','NW','OU','SU','SW')),
 territory text check(length(territory) between 1 and 100),
 created_at timestamptz not null default now(),
 provisioned_user uuid unique references auth.users(id),
 provisioned_at timestamptz,
 check((provisioned_user is null)=(provisioned_at is null))
);
create unique index staff_requests_pending_email on naxa_control_private.staff_requests(lower(email)) where provisioned_user is null;
create table naxa_control_private.operator_territories(
 user_id uuid primary key references naxa_control_private.operators(user_id),
 region_code text not null check(region_code in ('ALL','AD','CE','ES','EN','LT','NO','NW','OU','SU','SW')),
 territory text check(length(territory) between 1 and 100)
);
create table naxa_control_private.ba_activity(
 user_id uuid primary key references naxa_control_private.operators(user_id),
 last_confirmed_renewal timestamptz,
 reactivated_at timestamptz
);
alter table naxa_control_private.staff_requests enable row level security;
alter table naxa_control_private.operator_territories enable row level security;
alter table naxa_control_private.ba_activity enable row level security;
revoke all on naxa_control_private.staff_requests,naxa_control_private.operator_territories,naxa_control_private.ba_activity from public,anon,authenticated,service_role;

-- This clock is checked on every privileged request, not just on a UI timer.
-- Candidate definition: confirmed renewal; initial activation/reactivation starts a new 30-day window.
create function naxa_control_private.operator_eligible(p_user uuid) returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from naxa_control_private.operators o
 left join naxa_control_private.ba_activity b on b.user_id=o.user_id
 where o.user_id=p_user and o.active and
 (o.role_code<>'brand_ambassador' or greatest(o.created_at,b.last_confirmed_renewal,b.reactivated_at)>now()-interval '30 days'))
$$;
revoke all on function naxa_control_private.operator_eligible(uuid) from public,anon,authenticated,service_role;
create or replace function naxa_control_private.operator_role() returns text
language sql stable security definer set search_path=pg_catalog as $$
 select o.role_code from naxa_control_private.operators o
 where o.user_id=auth.uid() and naxa_control_private.operator_eligible(o.user_id) and auth.jwt()->>'aal'='aal2'
 and exists(select 1 from auth.sessions s where s.user_id=o.user_id and s.id::text=auth.jwt()->>'session_id')
$$;
create or replace function naxa_control_private.mfa_enrollment_allowed() returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from naxa_control_private.operators o
 join auth.sessions s on s.user_id=o.user_id
 where o.user_id=auth.uid() and naxa_control_private.operator_eligible(o.user_id) and auth.jwt()->>'aal'='aal1'
 and s.id::text=auth.jwt()->>'session_id')
$$;
-- Explicit product + territory gate for future dossier, BA and analytics adapters.
-- Missing assignment fails closed. No claim that existing product data has territory attribution.
create function naxa_control_private.territory_allowed(p_app uuid,p_region text,p_territory text) returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select naxa_control_private.operator_role() in ('commercial','technical','brand_ambassador') and exists(
 select 1 from naxa_control_private.operator_app_scopes s
 join naxa_control_private.operator_territories t on t.user_id=s.user_id
 join famille_core.applications a on a.id=s.app_id and a.status='active'
 where s.user_id=auth.uid() and s.app_id=p_app and s.revoked_at is null
 and (t.region_code='ALL' or t.region_code=p_region)
 and (t.territory is null or t.territory=p_territory)
 and p_region in ('AD','CE','ES','EN','LT','NO','NW','OU','SU','SW'))
$$;
revoke all on function naxa_control_private.territory_allowed(uuid,text,text) from public,anon,authenticated,service_role;
-- Administrative request, never an Auth password or self-registration.
create function naxa_control_private.staff_request(p_name text,p_email text,p_role text,p_apps uuid[],p_region text,p_territory text) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare v uuid; mail text:=lower(btrim(p_email));
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_name is null or length(btrim(p_name)) not between 2 and 160 or mail is null or length(mail)>254 or mail !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
 or p_role is null or p_role not in ('commercial','technical','brand_ambassador','finance','support')
 or p_apps is null or cardinality(p_apps) not between 1 and 20 or array_position(p_apps,null) is not null
 or (select count(distinct x) from unnest(p_apps)x)<>cardinality(p_apps)
 or (select count(*) from famille_core.applications a where a.id=any(p_apps) and a.status='active')<>cardinality(p_apps)
 or p_region is null or p_region not in ('ALL','AD','CE','ES','EN','LT','NO','NW','OU','SU','SW')
 or (p_territory is not null and (length(btrim(p_territory)) not between 1 and 100 or p_region='ALL'))
 then raise exception 'CONTROL_INVALID_STAFF_REQUEST' using errcode='22023';end if;
 insert into naxa_control_private.staff_requests(requested_by,display_name,email,role_code,app_ids,region_code,territory)
 values(auth.uid(),btrim(p_name),mail,p_role,p_apps,p_region,nullif(btrim(p_territory),'')) returning id into v;
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'staff.request',v,'Administrative staff request');
 return v;
end $$;
-- Bind only a dedicated confirmed Auth identity prepared through authorized Auth Admin.
-- No user can self-assign app_metadata. Existing client identities are excluded.
-- Finance/support requests can be recorded but activation is held until scoped writes/reads are qualified.
create function naxa_control_private.staff_bind(p_request uuid,p_user uuid,p_reason text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare r naxa_control_private.staff_requests%rowtype;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_user is null or p_user=auth.uid() or length(coalesce(btrim(p_reason),'')) not between 10 and 300 then raise exception 'CONTROL_INVALID_BIND' using errcode='22023';end if;
 select * into r from naxa_control_private.staff_requests where id=p_request for update;
 if not found or r.provisioned_user is not null then raise exception 'CONTROL_STALE_REQUEST' using errcode='40001';end if;
 if r.role_code not in ('commercial','technical','brand_ambassador') then raise exception 'CONTROL_SCOPE_QUALIFICATION_REQUIRED' using errcode='42501';end if;
 if not exists(select 1 from auth.users u where u.id=p_user and lower(u.email)=r.email and u.email_confirmed_at is not null and u.raw_app_meta_data->>'app_code'='naxa-control' and u.raw_app_meta_data->>'control_request_id'=r.id::text)
 or exists(select 1 from famille_core.client_app_access where user_id=p_user)
 or exists(select 1 from famille_core.memberships where user_id=p_user)
 or exists(select 1 from naxa_control_private.operators where user_id=p_user)
 or (select count(*) from famille_core.applications a where a.id=any(r.app_ids) and a.status='active')<>cardinality(r.app_ids)
 then raise exception 'CONTROL_DEDICATED_IDENTITY_REQUIRED' using errcode='42501';end if;
 insert into naxa_control_private.operators(user_id,role_code) values(p_user,r.role_code);
 insert into naxa_control_private.operator_app_scopes(user_id,app_id) select p_user,unnest(r.app_ids);
 insert into naxa_control_private.operator_territories(user_id,region_code,territory) values(p_user,r.region_code,r.territory);
 update naxa_control_private.staff_requests set provisioned_user=p_user,provisioned_at=now() where id=r.id;
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'staff.bind',p_user,btrim(p_reason));
 return true;
end $$;
create function naxa_control_private.staff_list() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
 select r.id,r.display_name,r.email,r.role_code,r.region_code,r.territory,r.created_at,r.provisioned_user,
 case when r.provisioned_user is null then 'pending_identity' when naxa_control_private.operator_eligible(r.provisioned_user) then 'active' else 'blocked' end as status
 from naxa_control_private.staff_requests r order by r.created_at desc limit 200)x),'[]'::jsonb);
end $$;
-- Only inactivity lock can be reset here. Deliberate suspension remains separate.
create function naxa_control_private.ba_reactivate(p_user uuid,p_reason text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if length(coalesce(btrim(p_reason),'')) not between 10 and 300 then raise exception 'CONTROL_INVALID_REASON' using errcode='22023';end if;
 perform 1 from naxa_control_private.operators where user_id=p_user and role_code='brand_ambassador' and active for update;
 if not found or naxa_control_private.operator_eligible(p_user) then raise exception 'CONTROL_BA_NOT_INACTIVITY_LOCKED' using errcode='42501';end if;
 insert into naxa_control_private.ba_activity(user_id,reactivated_at) values(p_user,now()) on conflict(user_id) do update set reactivated_at=excluded.reactivated_at;
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'ba.reactivate',p_user,btrim(p_reason));
 return true;
end $$;
-- Restrict aggregate data to national assignments until territorial source data exists.
-- Existing v2 dashboard continues unchanged for historical roles; territorial BI is withheld.
create function naxa_control_private.staff_dashboard(p_app uuid default null) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare d jsonb:=naxa_control_private.dashboard(p_app); t naxa_control_private.operator_territories%rowtype;
begin
 if d->>'role' in ('commercial','technical','brand_ambassador') then
 select * into t from naxa_control_private.operator_territories where user_id=auth.uid();
 if found then d:=d||jsonb_build_object('region_code',t.region_code,'territory',t.territory);end if;
 if d->>'role'='technical' and (t.region_code is distinct from 'ALL' or t.territory is not null) then
 d:=d||jsonb_build_object('access_counts','[]'::jsonb,'territorial_metrics_unavailable',true);
 end if;
 end if;
 return d;
end $$;
-- Deny direct execution of v2 dashboard to avoid bypassing territory wrapper.
revoke all on function naxa_control_private.dashboard(uuid) from public,anon,authenticated,service_role;
create or replace function public.naxa_control_dashboard(p_app uuid default null) returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.staff_dashboard(p_app)$$;
create function public.naxa_control_staff_request(p_name text,p_email text,p_role text,p_apps uuid[],p_region text,p_territory text) returns uuid language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.staff_request(p_name,p_email,p_role,p_apps,p_region,p_territory)$$;
create function public.naxa_control_staff_bind(p_request uuid,p_user uuid,p_reason text) returns boolean language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.staff_bind(p_request,p_user,p_reason)$$;
create function public.naxa_control_staff_list() returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.staff_list()$$;
create function public.naxa_control_ba_reactivate(p_user uuid,p_reason text) returns boolean language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.ba_reactivate(p_user,p_reason)$$;
revoke all on function naxa_control_private.staff_dashboard(uuid),naxa_control_private.staff_request(text,text,text,uuid[],text,text),naxa_control_private.staff_bind(uuid,uuid,text),naxa_control_private.staff_list(),naxa_control_private.ba_reactivate(uuid,text),public.naxa_control_staff_request(text,text,text,uuid[],text,text),public.naxa_control_staff_bind(uuid,uuid,text),public.naxa_control_staff_list(),public.naxa_control_ba_reactivate(uuid,text) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.staff_dashboard(uuid),naxa_control_private.staff_request(text,text,text,uuid[],text,text),naxa_control_private.staff_bind(uuid,uuid,text),naxa_control_private.staff_list(),naxa_control_private.ba_reactivate(uuid,text),public.naxa_control_staff_request(text,text,text,uuid[],text,text),public.naxa_control_staff_bind(uuid,uuid,text),public.naxa_control_staff_list(),public.naxa_control_ba_reactivate(uuid,text) to authenticated;
commit;
