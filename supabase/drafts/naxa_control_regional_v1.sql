-- B1/B3 candidate. Regional supervision is an explicit delegation, never an elevated operator role.
begin;
create table naxa_control_private.regional_managers(
 user_id uuid primary key references naxa_control_private.operators(user_id),
 regions text[] not null check(cardinality(regions) between 2 and 10 and array_position(regions,null) is null),
 updated_at timestamptz not null default now()
);
create table naxa_control_private.regional_members(
 member_id uuid primary key references naxa_control_private.operators(user_id),
 manager_id uuid not null references naxa_control_private.regional_managers(user_id),
 check(member_id<>manager_id)
);
alter table naxa_control_private.regional_managers enable row level security;
alter table naxa_control_private.regional_members enable row level security;
revoke all on naxa_control_private.regional_managers,naxa_control_private.regional_members from public,anon,authenticated,service_role;
create function naxa_control_private.regional_configure(p_manager uuid,p_regions text[],p_members uuid[],p_reason text) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_manager is null or p_regions is null or cardinality(p_regions) not between 2 and 10 or array_position(p_regions,null) is not null
 or not (p_regions <@ array['AD','CE','ES','EN','LT','NO','NW','OU','SU','SW']::text[])
 or cardinality(p_regions)<>(select count(distinct x) from unnest(p_regions)x)
 or p_members is null or cardinality(p_members)>32 or array_position(p_members,null) is not null
 or cardinality(p_members)<>(select count(distinct x) from unnest(p_members)x)
 or p_manager=any(p_members) or length(coalesce(btrim(p_reason),'')) not between 10 and 300
 then raise exception 'CONTROL_INVALID_REGIONAL_ASSIGNMENT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(21439,4201);
 if naxa_control_private.operator_role() is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if not exists(select 1 from naxa_control_private.operators where user_id=p_manager and active and role_code='commercial')
 or exists(select 1 from naxa_control_private.regional_members where member_id=p_manager)
 or exists(select 1 from unnest(p_members)m where not exists(select 1 from naxa_control_private.operators o join naxa_control_private.operator_territories t on t.user_id=o.user_id where o.user_id=m and o.active and o.role_code='commercial' and t.region_code=any(p_regions)))
 or exists(select 1 from naxa_control_private.regional_managers where user_id=any(p_members))
 or exists(select 1 from naxa_control_private.regional_members where member_id=any(p_members) and manager_id<>p_manager)
 then raise exception 'CONTROL_REGIONAL_SCOPE_DENIED' using errcode='42501';end if;
 insert into naxa_control_private.regional_managers(user_id,regions) values(p_manager,p_regions)
 on conflict(user_id) do update set regions=excluded.regions,updated_at=now();
 delete from naxa_control_private.regional_members where manager_id=p_manager;
 insert into naxa_control_private.regional_members(member_id,manager_id) select m,p_manager from unnest(p_members)m;
 insert into naxa_control_private.action_log(actor,action_code,target,reason) values(auth.uid(),'regional.configure',p_manager,btrim(p_reason));
 return true;
end $$;
create function naxa_control_private.regional_register() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text:=naxa_control_private.operator_role();
begin
 if r is distinct from 'administrator' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('manager_id',m.user_id,'regions',m.regions,'members',coalesce((select jsonb_agg(x.member_id order by x.member_id) from naxa_control_private.regional_members x where x.manager_id=m.user_id),'[]'::jsonb)) order by m.user_id) from naxa_control_private.regional_managers m),'[]'::jsonb);
end $$;
create function naxa_control_private.regional_summary(p_from date,p_to date) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r text:=naxa_control_private.operator_role(); d date:=(now() at time zone 'Africa/Douala')::date; z text[];
begin
 if r is distinct from 'commercial' then raise exception 'CONTROL_ACCESS_DENIED' using errcode='42501';end if;
 if p_from is null or p_to is null or p_from>p_to or p_to>d or p_to-p_from>92 then raise exception 'CONTROL_INVALID_PERIOD' using errcode='22023';end if;
 select regions into z from naxa_control_private.regional_managers where user_id=auth.uid();
 if not found then return jsonb_build_object('is_manager',false,'items','[]'::jsonb);end if;
 return jsonb_build_object('is_manager',true,'regions',z,'items',coalesce((select jsonb_agg(to_jsonb(x) order by x.region_code,x.product,x.kind) from (
 select a.region_code,p.display_name as product,a.kind,count(*) as activity_count
 from naxa_control_private.crm_reports q join naxa_control_private.crm_activities a on a.report_id=q.id
 join naxa_control_private.regional_members m on m.member_id=q.author_id and m.manager_id=auth.uid()
 join naxa_control_private.operators o on o.user_id=m.member_id and o.active and o.role_code='commercial'
 join naxa_control_private.operator_territories t on t.user_id=m.member_id and t.region_code=a.region_code and (t.territory is null or t.territory=a.territory)
 join famille_core.applications p on p.id=a.app_id and p.status='active'
 where q.status='submitted' and q.business_date between p_from and p_to and a.region_code=any(z)
 and exists(select 1 from naxa_control_private.operator_app_scopes s where s.user_id=auth.uid() and s.app_id=a.app_id and s.revoked_at is null)
 and exists(select 1 from naxa_control_private.operator_app_scopes s where s.user_id=m.member_id and s.app_id=a.app_id and s.revoked_at is null)
 group by a.region_code,p.display_name,a.kind
 )x),'[]'::jsonb));
end $$;
create function public.naxa_control_regional_configure(p_manager uuid,p_regions text[],p_members uuid[],p_reason text) returns boolean language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.regional_configure(p_manager,p_regions,p_members,p_reason)$$;
create function public.naxa_control_regional_register() returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.regional_register()$$;
create function public.naxa_control_regional_summary(p_from date,p_to date) returns jsonb language sql stable security invoker set search_path=pg_catalog as $$select naxa_control_private.regional_summary(p_from,p_to)$$;
revoke all on function naxa_control_private.regional_configure(uuid,text[],uuid[],text),naxa_control_private.regional_register(),naxa_control_private.regional_summary(date,date),public.naxa_control_regional_configure(uuid,text[],uuid[],text),public.naxa_control_regional_register(),public.naxa_control_regional_summary(date,date) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.regional_configure(uuid,text[],uuid[],text),naxa_control_private.regional_register(),naxa_control_private.regional_summary(date,date),public.naxa_control_regional_configure(uuid,text[],uuid[],text),public.naxa_control_regional_register(),public.naxa_control_regional_summary(date,date) to authenticated;
commit;
