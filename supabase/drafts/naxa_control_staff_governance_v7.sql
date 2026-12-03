-- Staff governance: optimistic state, atomic allocations and audit. No role escalation or provisioning.
begin;
create table naxa_control_private.staff_assignment_history(
 id bigint generated always as identity primary key,
 actor uuid not null references naxa_control_private.operators(user_id),
 target uuid not null references naxa_control_private.operators(user_id),
 action text not null check(action in ('assignment','mandate.create','mandate.update','mandate.revoke')),
 reason text not null check(length(reason) between 10 and 300),
 before_state jsonb not null, after_state jsonb not null,
 occurred_at timestamptz not null default clock_timestamp()
);
create index staff_assignment_history_target_idx on naxa_control_private.staff_assignment_history(target,id desc);
alter table naxa_control_private.staff_assignment_history enable row level security;
revoke all on naxa_control_private.staff_assignment_history from public,anon,authenticated,service_role;
create function naxa_control_private.staff_assignment_snapshot(p_user uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog as $staff$
 select jsonb_build_object('user_id',o.user_id,'role',o.role_code,'active',o.active,'region',t.region_code,'territory',t.territory,
 'apps',coalesce((select jsonb_agg(s.app_id order by s.app_id) from naxa_control_private.operator_app_scopes s where s.user_id=o.user_id and s.revoked_at is null),'[]'::jsonb),
 'manager',(select m.manager_id from naxa_control_private.regional_members m where m.member_id=o.user_id),
 'mandate',(select jsonb_build_object('regions',m.regions,'members',coalesce((select jsonb_agg(r.member_id order by r.member_id) from naxa_control_private.regional_members r where r.manager_id=o.user_id),'[]'::jsonb)) from naxa_control_private.regional_managers m where m.user_id=o.user_id),
 'revision',coalesce((select max(h.id) from naxa_control_private.staff_assignment_history h where h.target=o.user_id or h.before_state->>'manager'=o.user_id::text or h.after_state->>'manager'=o.user_id::text or (h.before_state->'mandate'->'members')?o.user_id::text or (h.after_state->'mandate'->'members')?o.user_id::text),0))
 from naxa_control_private.operators o left join naxa_control_private.operator_territories t on t.user_id=o.user_id where o.user_id=p_user
$staff$;
create function naxa_control_private.staff_admin_snapshot(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $staff$
declare v jsonb;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 v:=naxa_control_private.staff_assignment_snapshot(p_user);
 if v is null or v->>'role'='administrator' then raise exception 'CONTROL_INVALID_TARGET' using errcode='22023';end if;
 return v;
end $staff$;
create function naxa_control_private.staff_admin_history(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $staff$
begin
 perform naxa_control_private.staff_admin_snapshot(p_user);
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.id desc) from (select id,actor,target,action,reason,before_state,after_state,occurred_at from naxa_control_private.staff_assignment_history where target=p_user or before_state->>'manager'=p_user::text or after_state->>'manager'=p_user::text or (before_state->'mandate'->'members')?p_user::text or (after_state->'mandate'->'members')?p_user::text order by id desc limit 200)x),'[]'::jsonb);
end $staff$;
create function naxa_control_private.staff_admin_change(p_user uuid,p_expected jsonb,p_apps uuid[],p_region text,p_territory text,p_manager uuid,p_reason text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $staff$
declare old jsonb; changed jsonb; prior_manager uuid; rr text; terr text:=nullif(btrim(p_territory),'');
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_user is null or p_user=auth.uid() or p_expected is null or p_apps is null or cardinality(p_apps)>20 or array_position(p_apps,null) is not null or cardinality(p_apps)<>(select count(distinct x) from unnest(p_apps)x) or p_region is null or p_region not in ('ALL','AD','CE','ES','EN','LT','NO','NW','OU','SU','SW') or (terr is not null and (length(terr)>100 or p_region='ALL')) or length(coalesce(btrim(p_reason),'')) not between 10 and 300 then raise exception 'CONTROL_INVALID_ASSIGNMENT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(21439,4201);
 old:=naxa_control_private.staff_admin_snapshot(p_user);
 if old is distinct from p_expected then raise exception 'CONTROL_STALE_ASSIGNMENT' using errcode='40001';end if;
 rr:=old->>'role';prior_manager:=(old->>'manager')::uuid;
 if (select count(*) from famille_core.applications a where a.id=any(p_apps) and (a.status in ('active','planned') or (old->'apps')?a.id::text))<>cardinality(p_apps) then raise exception 'CONTROL_INVALID_APP_SCOPE' using errcode='22023';end if;
 -- Finance/Support product-wide reads cannot represent a territorial restriction. Never change their territory here.
 if rr in ('finance','support') and (p_region is distinct from coalesce(old->>'region','ALL') or terr is distinct from old->>'territory') then raise exception 'CONTROL_TERRITORY_QUALIFICATION_REQUIRED' using errcode='42501';end if;
 if rr in ('finance','support') and (p_region<>'ALL' or terr is not null) and exists(select 1 from unnest(p_apps)x where not (old->'apps')?x::text) then raise exception 'CONTROL_TERRITORY_QUALIFICATION_REQUIRED' using errcode='42501';end if;
 if p_manager is not null and (rr<>'commercial' or p_manager=p_user or old->'mandate'<>'null'::jsonb or not exists(select 1 from naxa_control_private.regional_managers m join naxa_control_private.operators o on o.user_id=m.user_id where m.user_id=p_manager and o.active and o.role_code='commercial' and p_region=any(m.regions))) then raise exception 'CONTROL_REGIONAL_SCOPE_DENIED' using errcode='42501';end if;
 -- Preserve the existing individual role, identity, and historical activity ownership.
 update naxa_control_private.operator_app_scopes set revoked_at=clock_timestamp() where user_id=p_user and revoked_at is null and not(app_id=any(p_apps));
 insert into naxa_control_private.operator_app_scopes(user_id,app_id) select p_user,x from unnest(p_apps)x
 on conflict(user_id,app_id) do update set revoked_at=null,granted_at=clock_timestamp() where operator_app_scopes.revoked_at is not null;
 insert into naxa_control_private.operator_territories(user_id,region_code,territory) values(p_user,p_region,terr)
 on conflict(user_id) do update set region_code=excluded.region_code,territory=excluded.territory;
 delete from naxa_control_private.regional_members where member_id=p_user and manager_id is distinct from p_manager;
 if p_manager is not null then insert into naxa_control_private.regional_members(member_id,manager_id) values(p_user,p_manager) on conflict(member_id) do nothing;end if;
 changed:=naxa_control_private.staff_assignment_snapshot(p_user);
 if old=changed then raise exception 'CONTROL_NO_CHANGE' using errcode='22023';end if;
 insert into naxa_control_private.staff_assignment_history(actor,target,action,reason,before_state,after_state) values(auth.uid(),p_user,'assignment',btrim(p_reason),old,changed);
 update naxa_control_private.operators set sessions_valid_after=clock_timestamp() where user_id=p_user or user_id in (prior_manager,p_manager);
 return true;
end $staff$;
-- Preserve the qualified validation logic as a private engine. No direct caller can bypass governance.
alter function naxa_control_private.regional_configure(uuid,text[],uuid[],text) rename to regional_configure_engine;
revoke all on function naxa_control_private.regional_configure_engine(uuid,text[],uuid[],text) from public,anon,authenticated,service_role;
create function naxa_control_private.staff_admin_mandate(p_manager uuid,p_expected jsonb,p_regions text[],p_members uuid[],p_revoke boolean,p_reason text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $staff$
declare old jsonb; changed jsonb; act text;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_manager is null or p_expected is null or p_revoke is null or length(coalesce(btrim(p_reason),'')) not between 10 and 300 then raise exception 'CONTROL_INVALID_MANDATE' using errcode='22023';end if;
 perform pg_advisory_xact_lock(21439,4201);
 old:=naxa_control_private.staff_admin_snapshot(p_manager);
 if old is distinct from p_expected then raise exception 'CONTROL_STALE_ASSIGNMENT' using errcode='40001';end if;
 if old->>'role'<>'commercial' then raise exception 'CONTROL_REGIONAL_SCOPE_DENIED' using errcode='42501';end if;
 if p_revoke then
  if old->'mandate'='null'::jsonb or p_regions is null or cardinality(p_regions)<>0 or p_members is null or cardinality(p_members)<>0 then raise exception 'CONTROL_INVALID_MANDATE' using errcode='22023';end if;
  delete from naxa_control_private.regional_members where manager_id=p_manager;
  delete from naxa_control_private.regional_managers where user_id=p_manager;
  act:='mandate.revoke';
 else
  perform naxa_control_private.regional_configure_engine(p_manager,p_regions,p_members,p_reason);
  act:=case when old->'mandate'='null'::jsonb then 'mandate.create' else 'mandate.update' end;
 end if;
 changed:=naxa_control_private.staff_assignment_snapshot(p_manager);
 if old=changed then raise exception 'CONTROL_NO_CHANGE' using errcode='22023';end if;
 insert into naxa_control_private.staff_assignment_history(actor,target,action,reason,before_state,after_state) values(auth.uid(),p_manager,act,btrim(p_reason),old,changed);
 -- An initial mandate is additive; an edit/revocation fences the supervisor's existing sessions.
 if act<>'mandate.create' then update naxa_control_private.operators set sessions_valid_after=clock_timestamp() where user_id=p_manager;end if;
 return true;
end $staff$;
-- Compatibility for historical callers: creation only, never an unversioned update.
create function naxa_control_private.regional_configure(p_manager uuid,p_regions text[],p_members uuid[],p_reason text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $staff$
declare old jsonb;
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 perform pg_advisory_xact_lock(21439,4201);
 old:=naxa_control_private.staff_admin_snapshot(p_manager);
 if old->'mandate'<>'null'::jsonb then raise exception 'CONTROL_VERSION_REQUIRED' using errcode='42501';end if;
 return naxa_control_private.staff_admin_mandate(p_manager,old,p_regions,p_members,false,p_reason);
end $staff$;
-- Rebind public SQL wrapper explicitly after the internal rename.
create or replace function public.naxa_control_regional_configure(p_manager uuid,p_regions text[],p_members uuid[],p_reason text) returns boolean language sql security invoker set search_path=pg_catalog as $staff$select naxa_control_private.regional_configure(p_manager,p_regions,p_members,p_reason)$staff$;
create function public.naxa_control_staff_admin_snapshot(p_user uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog as $staff$select naxa_control_private.staff_admin_snapshot(p_user)$staff$;
create function public.naxa_control_staff_admin_history(p_user uuid) returns jsonb language sql stable security invoker set search_path=pg_catalog as $staff$select naxa_control_private.staff_admin_history(p_user)$staff$;
create function public.naxa_control_staff_admin_change(p_user uuid,p_expected jsonb,p_apps uuid[],p_region text,p_territory text,p_manager uuid,p_reason text) returns boolean language sql security invoker set search_path=pg_catalog as $staff$select naxa_control_private.staff_admin_change(p_user,p_expected,p_apps,p_region,p_territory,p_manager,p_reason)$staff$;
create function public.naxa_control_staff_admin_mandate(p_manager uuid,p_expected jsonb,p_regions text[],p_members uuid[],p_revoke boolean,p_reason text) returns boolean language sql security invoker set search_path=pg_catalog as $staff$select naxa_control_private.staff_admin_mandate(p_manager,p_expected,p_regions,p_members,p_revoke,p_reason)$staff$;
revoke all on function naxa_control_private.staff_assignment_snapshot(uuid),naxa_control_private.staff_admin_snapshot(uuid),naxa_control_private.staff_admin_history(uuid),naxa_control_private.staff_admin_change(uuid,jsonb,uuid[],text,text,uuid,text),naxa_control_private.staff_admin_mandate(uuid,jsonb,text[],uuid[],boolean,text),naxa_control_private.regional_configure(uuid,text[],uuid[],text),public.naxa_control_staff_admin_snapshot(uuid),public.naxa_control_staff_admin_history(uuid),public.naxa_control_staff_admin_change(uuid,jsonb,uuid[],text,text,uuid,text),public.naxa_control_staff_admin_mandate(uuid,jsonb,text[],uuid[],boolean,text) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.staff_admin_snapshot(uuid),naxa_control_private.staff_admin_history(uuid),naxa_control_private.staff_admin_change(uuid,jsonb,uuid[],text,text,uuid,text),naxa_control_private.staff_admin_mandate(uuid,jsonb,text[],uuid[],boolean,text),naxa_control_private.regional_configure(uuid,text[],uuid[],text),public.naxa_control_staff_admin_snapshot(uuid),public.naxa_control_staff_admin_history(uuid),public.naxa_control_staff_admin_change(uuid,jsonb,uuid[],text,text,uuid,text),public.naxa_control_staff_admin_mandate(uuid,jsonb,text[],uuid[],boolean,text) to authenticated;
commit;
