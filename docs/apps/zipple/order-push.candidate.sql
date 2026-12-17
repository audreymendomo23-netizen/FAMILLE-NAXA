-- Candidate only. Captures a new committed ZIPPLE order, not kitchen line_state.
-- Empty pilot means no events and no push. This migration never calls Firebase.
begin;
create schema zipple_push_private;
revoke all on schema zipple_push_private from public, anon, authenticated, service_role;

create table zipple_push_private.pilot (
  singleton boolean primary key default true check(singleton),
  request_id uuid not null,
  org_id uuid not null,
  site_id uuid not null,
  recipient_id uuid not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check(expires_at>created_at and expires_at<=created_at+interval '24 hours')
);
create table zipple_push_private.order_outbox (
  order_id uuid primary key,
  request_id uuid not null,
  org_id uuid not null,
  site_id uuid not null,
  recipient_id uuid not null,
  created_at timestamptz not null default now()
);
alter table zipple_push_private.pilot enable row level security;
alter table zipple_push_private.order_outbox enable row level security;
alter table zipple_push_private.pilot force row level security;
alter table zipple_push_private.order_outbox force row level security;
revoke all on zipple_push_private.pilot,zipple_push_private.order_outbox from public,anon,authenticated,service_role;

create function zipple_push_private.queue_received_order()
returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
  if new.status <> 'received' then return null; end if;
  if not exists (select 1 from zipple_push_private.pilot p
    where (p.org_id,p.site_id,p.request_id)=(new.org_id,new.site_id,new.request_id)
    and p.expires_at>now()) then return null; end if;
  insert into zipple_push_private.order_outbox(order_id,request_id,org_id,site_id,recipient_id)
  select new.id,new.request_id,new.org_id,new.site_id,m.id
  from zipple_push_private.pilot p
  join public.zp_site_scopes sc on (sc.org_id,sc.site_id,sc.member_id)=(p.org_id,p.site_id,p.recipient_id)
  join public.zp_sites s on (s.id,s.org_id)=(p.site_id,p.org_id) and s.active
  join public.zp_members m on (m.id,m.org_id)=(p.recipient_id,p.org_id)
  where (p.org_id,p.site_id,p.request_id)=(new.org_id,new.site_id,new.request_id)
    and p.expires_at>now() and m.active and not m.reset_pending and m.role_code in ('promoteur','manager')
    and exists (select 1 from public.zp_orders o
      where (o.id,o.org_id,o.site_id,o.request_id)=(new.id,new.org_id,new.site_id,new.request_id)
      and o.status='received')
  on conflict(order_id) do nothing;
  return null;
end $$;
revoke all on function zipple_push_private.queue_received_order() from public,anon,authenticated,service_role;

create constraint trigger zipple_queue_received_order
after insert on public.zp_orders deferrable initially deferred
for each row execute function zipple_push_private.queue_received_order();

commit;
