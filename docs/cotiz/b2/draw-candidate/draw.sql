-- Candidate only: installed exclusively in the disposable COTIZ laboratory.
begin;
create table public.cz_draw_keys(
 cycle_id uuid not null references public.cz_b2_cycles(id),
 member_id uuid not null references public.cz_b1_profiles(id),
 alias text not null check(alias ~ '^[a-f0-9]{32}$'),
 public_key text not null check(length(public_key) between 80 and 256),
 fingerprint text not null check(fingerprint ~ '^[a-f0-9]{64}$'),
 registered_at timestamptz not null default now(),
 primary key(cycle_id,member_id),unique(cycle_id,alias),unique(cycle_id,fingerprint)
);
create table public.cz_draw_events(
 cycle_id uuid not null references public.cz_b2_cycles(id),
 event_key text not null check(event_key ~ '^(freeze|organizer|controller|result|timestamp|recovery_request:[a-f0-9]{32}|recovery_organizer:[a-f0-9]{32}|recovery_controller:[a-f0-9]{32}|recovery_granted:[a-f0-9]{32}|participation:[a-f0-9]{32}|contest:[a-f0-9]{32}|resolution:[a-f0-9]{32})$'),
 actor uuid not null references public.cz_b1_profiles(id),
 data jsonb not null check(jsonb_typeof(data)='object'),
 created_at timestamptz not null default now(),
 primary key(cycle_id,event_key)
);
alter table public.cz_draw_keys enable row level security;
alter table public.cz_draw_events enable row level security;
revoke all on public.cz_draw_keys,public.cz_draw_events from public,anon,authenticated,service_role;
grant select,insert on public.cz_draw_keys,public.cz_draw_events to service_role;
-- Prevent changing the input list via the older B2 parts endpoint after commitment.
create function public.cz_draw_guard_parts() returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
 if tg_op in ('UPDATE','DELETE') then
  if exists(select 1 from public.cz_draw_events where cycle_id=old.cycle_id and event_key='freeze') then raise exception 'draw parts frozen';end if;
 end if;
 if tg_op in ('UPDATE','INSERT') then
  if exists(select 1 from public.cz_draw_events where cycle_id=new.cycle_id and event_key='freeze') then raise exception 'draw parts frozen';end if;
  return new;
 end if;
 return old;
end $$;
revoke all on function public.cz_draw_guard_parts() from public,anon,authenticated;
grant execute on function public.cz_draw_guard_parts() to service_role;
create trigger cz_draw_guard_parts before insert or update or delete on public.cz_b2_parts for each row execute function public.cz_draw_guard_parts();
commit;
