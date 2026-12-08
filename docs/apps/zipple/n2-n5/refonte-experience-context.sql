-- Candidate read-only role/context evidence independent of order snapshot and payment state.
begin;
create function public.zp_experience_context(p_access text,p_site uuid) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;mode public.zp_site_modes;roles jsonb;plan text;
begin
 m:=public.zp_actor(p_access,p_site);
 select * into mode from public.zp_site_modes where site_id=p_site and org_id=m.org_id;
 plan:=public.zp_operational_plan(m.org_id);
 select coalesce(jsonb_agg(g.role order by g.role),'[]'::jsonb) into roles from public.zp_operational_grants g where g.member_id=m.id and g.org_id=m.org_id and g.site_id=p_site;
 return jsonb_build_object('space',mode.space,'bar_enabled',coalesce(mode.bar_enabled,false),'delivery_enabled',coalesce(mode.delivery_enabled,false),
 'configured',mode.site_id is not null,'business_access',plan is not null and (plan<>'ACCESS' or m.role_code='promoteur'),
 'role',m.role_code,'operation_roles',roles);
end $f$;
revoke all on function public.zp_experience_context(text,uuid) from public,anon,authenticated;
grant execute on function public.zp_experience_context(text,uuid) to service_role;
-- Separate candidate delegations: never alter zp_can_operate, zp_erp_actor or commercial offers.
create table public.zp_specialist_grants(
 org_id uuid not null,site_id uuid not null,member_id uuid not null,role text not null check(role in ('stock','plonge','security')),
 granted_by uuid not null,granted_at timestamptz not null default now(),
 primary key(site_id,member_id,role),
 foreign key(site_id,org_id) references public.zp_site_modes(site_id,org_id),
 foreign key(member_id,org_id) references public.zp_members(id,org_id),
 foreign key(granted_by,org_id) references public.zp_members(id,org_id)
);
create table public.zp_specialist_grant_events(
 id uuid primary key default gen_random_uuid(),org_id uuid not null,site_id uuid not null,member_id uuid not null,
 role text not null check(role in ('stock','plonge','security')),enabled boolean not null,actor_id uuid not null,created_at timestamptz not null default now(),
 foreign key(site_id,org_id) references public.zp_site_modes(site_id,org_id),
 foreign key(member_id,org_id) references public.zp_members(id,org_id),
 foreign key(actor_id,org_id) references public.zp_members(id,org_id)
);
alter table public.zp_specialist_grants enable row level security;
alter table public.zp_specialist_grant_events enable row level security;
revoke all on public.zp_specialist_grants,public.zp_specialist_grant_events from public,anon,authenticated;
grant select,insert,delete on public.zp_specialist_grants to service_role;
grant select,insert on public.zp_specialist_grant_events to service_role;
create function public.zp_specialist_grant(p_access text,p_site uuid,p_member uuid,p_role text,p_enabled boolean) returns boolean
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;space text;changed integer;
begin
 m:=public.zp_actor(p_access,p_site);
 if m.role_code<>'promoteur' or p_role is null or p_role not in ('stock','plonge','security') or p_enabled is null then raise exception 'DENIED';end if;
 -- Serializes grant decisions with site mode changes. Revocation is possible after expiry.
 select sm.space into space from public.zp_site_modes sm where sm.site_id=p_site and sm.org_id=m.org_id for update;
 if space is null then raise exception 'DENIED';end if;
 if p_enabled then
  if public.zp_paid_plan(m.org_id) is distinct from 'PREMIUM' or (p_role='plonge' and space<>'restaurant') or not exists(
   select 1 from public.zp_members u join public.zp_site_scopes sc on sc.member_id=u.id and sc.org_id=u.org_id
   where u.id=p_member and u.org_id=m.org_id and sc.site_id=p_site and u.active and not u.reset_pending and u.role_code='staff') then raise exception 'DENIED';end if;
  insert into public.zp_specialist_grants(org_id,site_id,member_id,role,granted_by) values(m.org_id,p_site,p_member,p_role,m.id) on conflict do nothing;
 else
  delete from public.zp_specialist_grants where org_id=m.org_id and site_id=p_site and member_id=p_member and role=p_role;
 end if;
 get diagnostics changed=row_count;
 if changed>0 then insert into public.zp_specialist_grant_events(org_id,site_id,member_id,role,enabled,actor_id) values(m.org_id,p_site,p_member,p_role,p_enabled,m.id);end if;
 return true;
end $f$;
create function public.zp_specialist_workspace(p_access text,p_site uuid) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;space text;roles jsonb;stock jsonb:='[]';tasks jsonb:='[]';members jsonb:='[]';grants jsonb:='[]';sites jsonb:='[]';
begin
 m:=public.zp_actor(p_access,p_site);
 select sm.space into space from public.zp_site_modes sm where sm.site_id=p_site and sm.org_id=m.org_id;
 if m.role_code='promoteur' then
  -- Minimal eligible employee list and existing grants, no HR records.
  select coalesce(jsonb_agg(to_jsonb(x) order by x.label,x.id),'[]') into members from (
   select u.id,coalesce(d.display_name,u.login_id) label from public.zp_members u join public.zp_site_scopes sc on sc.member_id=u.id and sc.org_id=u.org_id left join public.zp_profile_details d on d.member_id=u.id
   where sc.site_id=p_site and u.org_id=m.org_id and u.active and not u.reset_pending and u.role_code='staff' order by u.id limit 200)x;
  select coalesce(jsonb_agg(jsonb_build_object('member_id',g.member_id,'role',g.role) order by g.member_id,g.role),'[]') into grants from public.zp_specialist_grants g where g.org_id=m.org_id and g.site_id=p_site;
  -- Multi-site directory uses only the actor's active authorized sites; no financial aggregation.
  select coalesce(jsonb_agg(to_jsonb(x) order by x.name,x.id),'[]') into sites from (
   select s.id,s.name,sm.space from public.zp_sites s join public.zp_site_scopes sc on sc.site_id=s.id and sc.org_id=s.org_id left join public.zp_site_modes sm on sm.site_id=s.id and sm.org_id=s.org_id
   where sc.member_id=m.id and s.org_id=m.org_id and s.active order by s.id limit 200)x;
  return jsonb_build_object('roles','[]'::jsonb,'stock',stock,'tasks',tasks,'members',members,'grants',grants,'sites',sites,'can_grant',coalesce(public.zp_paid_plan(m.org_id)='PREMIUM' and space is not null,false),'space',space);
 end if;
 if m.role_code<>'staff' or public.zp_operational_plan(m.org_id) is distinct from 'PREMIUM' or space is null then
  return jsonb_build_object('roles','[]'::jsonb,'stock',stock,'tasks',tasks,'members',members,'grants',grants,'sites',sites,'can_grant',false,'space',space);
 end if;
 select coalesce(jsonb_agg(g.role order by g.role),'[]') into roles from public.zp_specialist_grants g where g.org_id=m.org_id and g.site_id=p_site and g.member_id=m.id and (g.role<>'plonge' or space='restaurant');
 if roles ? 'stock' then
  select coalesce(jsonb_agg(to_jsonb(x) order by x.name,x.id),'[]') into stock from (
   select i.id,i.name,i.unit,i.reorder_milli,coalesce((select sum(l.remaining_milli) from public.zp_ingredient_lots l where l.ingredient_id=i.id and l.org_id=m.org_id and l.site_id=p_site and (l.expires_on is null or l.expires_on>=(now() at time zone 'Africa/Douala')::date) and (l.usable_until is null or l.usable_until>now())),0) available_milli
   from public.zp_ingredients i where i.org_id=m.org_id and i.site_id=p_site order by i.name,i.id limit 200)x;
 end if;
 if roles ? 'plonge' or roles ? 'security' then
  -- Reuse assigned work items only. No camera, customer, or unassigned incident data.
  select coalesce(jsonb_agg(to_jsonb(x) order by x.due_at nulls last,x.id),'[]') into tasks from (
   select w.id,w.title,w.detail,w.state,w.due_at,w.category from public.zp_work_items w
   where w.org_id=m.org_id and w.site_id=p_site and w.assignee_id=m.id and w.state in ('open','in_progress')
   and ((roles ? 'security' and w.kind='incident' and w.category='safety') or (roles ? 'plonge' and w.kind in ('objective','incident') and w.category in ('cleaning','plonge')))
   order by w.due_at nulls last,w.id limit 100)x;
 end if;
 return jsonb_build_object('roles',roles,'stock',stock,'tasks',tasks,'members',members,'grants',grants,'sites',sites,'can_grant',false,'space',space);
end $f$;
revoke all on function public.zp_specialist_grant(text,uuid,uuid,text,boolean),public.zp_specialist_workspace(text,uuid) from public,anon,authenticated;
grant execute on function public.zp_specialist_grant(text,uuid,uuid,text,boolean),public.zp_specialist_workspace(text,uuid) to service_role;
commit;
