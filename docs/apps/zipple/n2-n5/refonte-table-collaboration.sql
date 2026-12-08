-- Candidate contract only, not a hosted migration. Requires explicit staff activation
-- and a verified presence mechanism before public UI release. Legacy tables untouched.
begin;
create table public.zp_table_collaboration(
 table_session_id uuid primary key,org_id uuid not null,site_id uuid not null,
 mode text not null check(mode in ('M1','M2','M3')),organizer_guest_id uuid,
 created_at timestamptz not null default now(),
 check((mode='M3')=(organizer_guest_id is not null)),
 foreign key(table_session_id,org_id,site_id) references public.zp_table_sessions(id,org_id,site_id),
 foreign key(organizer_guest_id,org_id,site_id) references public.zp_guest_sessions(id,org_id,site_id)
);
alter table public.zp_table_collaboration enable row level security;
revoke all on public.zp_table_collaboration from public,anon,authenticated;
grant select,insert on public.zp_table_collaboration to service_role;
-- Server owns selection; the existing guest token identifies the actual participant.
-- This RPC is NOT exposed through the public gateway until payment and presence gates are qualified.
create function public.zp_collaboration_choice(p_guest_hash text,p_mode text default null) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare g public.zp_guest_sessions;c public.zp_table_collaboration;
begin
 select x.* into g from public.zp_guest_sessions x
 join public.zp_table_sessions t on t.id=x.table_session_id and t.org_id=x.org_id and t.site_id=x.site_id
 join public.zp_tables tbl on tbl.id=t.table_id and tbl.org_id=x.org_id and tbl.site_id=x.site_id and tbl.kind='table'
 join public.zp_sites s on s.id=x.site_id and s.org_id=x.org_id
 join public.zp_organizations o on o.id=x.org_id
 where x.token_hash=p_guest_hash and x.expires_at>now() and t.closed_at is null and s.active and o.active
 for update of t;
 if g.id is null or public.zp_operational_plan(g.org_id) is null then raise exception 'DENIED';end if;
 if p_mode is not null and p_mode not in ('M1','M2','M3') then raise exception 'INVALID_INPUT';end if;
 select * into c from public.zp_table_collaboration where table_session_id=g.table_session_id;
 if c.table_session_id is null and p_mode is not null then
  if exists(select 1 from public.zp_orders where table_session_id=g.table_session_id) then raise exception 'COLLABORATION_ALREADY_STARTED';end if;
  insert into public.zp_table_collaboration(table_session_id,org_id,site_id,mode,organizer_guest_id)
  values(g.table_session_id,g.org_id,g.site_id,p_mode,case when p_mode='M3' then g.id else null end) returning * into c;
 end if;
 if c.table_session_id is null then return jsonb_build_object('mode',null,'can_order',true,'organizer',false);end if;
 return jsonb_build_object('mode',c.mode,'can_order',c.mode<>'M3' or c.organizer_guest_id=g.id,'organizer',coalesce(c.organizer_guest_id=g.id,false));
end $f$;
revoke all on function public.zp_collaboration_choice(text,text) from public,anon,authenticated;
grant execute on function public.zp_collaboration_choice(text,text) to service_role;
-- Defense in depth: all existing order creation paths retain their original stock
-- and pricing logic. Only guest writes in a selected M3 session are constrained.
create function public.zp_collaboration_order_guard() returns trigger
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare c public.zp_table_collaboration;g public.zp_guest_sessions;
begin
 if new.guest_id is null or new.table_session_id is null then return new;end if;
 perform 1 from public.zp_table_sessions where id=new.table_session_id and org_id=new.org_id and site_id=new.site_id and closed_at is null for update;
 if not found then raise exception 'DENIED';end if;
 select * into c from public.zp_table_collaboration where table_session_id=new.table_session_id;
 if not found then return new;end if;
 select * into g from public.zp_guest_sessions where id=new.guest_id and org_id=new.org_id and site_id=new.site_id and table_session_id=new.table_session_id and expires_at>now();
 if g.id is null or (c.mode='M3' and c.organizer_guest_id<>g.id) then raise exception 'DENIED';end if;
 return new;
end $f$;
revoke all on function public.zp_collaboration_order_guard() from public,anon,authenticated;
grant execute on function public.zp_collaboration_order_guard() to service_role;
create trigger zp_collaboration_order_guard before insert on public.zp_orders for each row execute function public.zp_collaboration_order_guard();
commit;
