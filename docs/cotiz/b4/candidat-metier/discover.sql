-- Candidate only. CDC §§15–17. No public release or media upload.
begin;
create table public.cz_b4_views(
 group_id uuid not null references public.cz_b1_groups(id),
 viewer_id uuid not null references public.cz_b1_profiles(id),
 view_day date not null,
 primary key(group_id,viewer_id,view_day)
);
alter table public.cz_b4_views enable row level security;
revoke all on public.cz_b4_views from public,anon,authenticated;
grant select,insert on public.cz_b4_views to service_role;
create function public.cz_b4_discover(p_actor uuid,p_session uuid,p_action text,p_payload jsonb) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $body$
declare gid uuid; q text; city text; result jsonb; today date:=(now() at time zone 'Africa/Douala')::date;
begin
 if public.cz_b1_session_valid(p_actor,p_session) is not true or not exists(select 1 from public.cz_b1_profiles where id=p_actor) then raise exception 'unauthorized';end if;
 if p_action='list' then
  q:=trim(coalesce(p_payload->>'query','')); city:=trim(coalesce(p_payload->>'city',''));
  if length(q)>120 or length(city)>120 then raise exception 'invalid_filter';end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.name,x.id),'[]'::jsonb) into result from (
   select g.id,g.dossier->>'name' as name,g.dossier->>'city' as city,g.dossier->>'region' as region,g.dossier->>'category' as category,g.dossier->>'periodicity' as periodicity,
   (select count(*) from public.cz_b1_memberships m where m.group_id=g.id and m.active) as members,
   greatest(0,case when g.dossier->>'capacity_max' ~ '^[1-9][0-9]{0,9}$' then (g.dossier->>'capacity_max')::bigint else 0 end-(select count(*) from public.cz_b1_memberships m where m.group_id=g.id and m.active)) as available,
   (select count(*) from public.cz_b4_views v where v.group_id=g.id and v.view_day between today-6 and today) as qualified_view_days_7
   from public.cz_b1_groups g where g.state='active' and g.dossier->>'visibility'='public'
    and (q='' or strpos(lower(coalesce(g.dossier->>'name','')),lower(q))>0)
    and (city='' or lower(g.dossier->>'city')=lower(city))
   order by g.dossier->>'name',g.id limit 50
  ) x;
  return result;
 elsif p_action='view' then
  gid:=(p_payload->>'group_id')::uuid;
  perform 1 from public.cz_b1_groups where id=gid and state='active' and dossier->>'visibility'='public' for share;
  if not found then raise exception 'forbidden';end if;
  insert into public.cz_b4_views values(gid,p_actor,today) on conflict do nothing;
  return jsonb_build_object('recorded',found);
 else raise exception 'unknown_action';end if;
end $body$;
revoke all on function public.cz_b4_discover(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.cz_b4_discover(uuid,uuid,text,jsonb) to service_role;
commit;
