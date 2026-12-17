-- BOOTIK: candidate migration. Requires the trade fulfillment and Android session schemas.
begin;
-- Fail closed: no notification is queued or sent without an unexpired, single-device pilot.
create table bootik.bk_order_push_pilot (
  singleton boolean primary key default true check (singleton),
  order_id uuid not null references bootik.bk_trade_orders(id) on delete cascade,
  site_id uuid not null,
  user_id uuid not null,
  token_sha256 text not null check (token_sha256 ~ '^[0-9a-f]{64}create table bootik.bk_order_push_devices (
  token text primary key check (length(token) between 20 and 4096),
  device_session_id uuid not null unique references bootik.bk_sessions(device_session_id) on delete cascade,
  installation_id uuid not null,
  updated_at timestamptz not null default now()
);
create table bootik.bk_order_push_outbox (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references bootik.bk_trade_orders(id),
  status text not null check (status in ('waiting_supplier_approval','confirmed','supplier_rejected','shipped','delivered')),
  device_session_id uuid not null references bootik.bk_sessions(device_session_id) on delete cascade,
  activity_id uuid not null,
  site_id uuid not null,
  created_at timestamptz not null default now(),
  next_at timestamptz not null default now(),
  lease uuid,
  attempts int not null default 0,
  finished_at timestamptz,
  unique(order_id,status,device_session_id)
);
create index bk_order_push_ready on bootik.bk_order_push_outbox(next_at) where finished_at is null;
alter table bootik.bk_order_push_devices enable row level security;
alter table bootik.bk_order_push_devices force row level security;
alter table bootik.bk_order_push_outbox enable row level security;
alter table bootik.bk_order_push_outbox force row level security;
revoke all on bootik.bk_order_push_devices,bootik.bk_order_push_outbox from public,anon,authenticated,service_role;

create function public.bootik_order_push_register(p_hash text,p_token text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
declare s bootik.bk_sessions%rowtype;
begin
  if p_hash is null or p_token is null or p_hash !~ '^[0-9a-f]{64}$' or length(p_token) not between 20 and 4096 or p_token !~ '^[A-Za-z0-9_:-]+$' then return false; end if;
  select x.* into s from bootik.bk_sessions x join bootik.bk_members m using(organization_id,app_id,user_id)
  where x.token_hash=p_hash and x.revoked_at is null and x.expires_at>now()
  and x.platform='android' and x.installation_id is not null and m.active and m.role='promoteur'
  and not exists(select 1 from bootik.bk_password_controls p where (p.organization_id,p.app_id,p.user_id)=(x.organization_id,x.app_id,x.user_id) and p.requires_change);
  if not found then return false; end if;
  if not exists(select 1 from bootik.bk_order_push_pilot p
    join bootik.bk_device_site_bindings b on b.device_session_id=s.device_session_id and b.location_id=p.site_id
    where p.user_id=s.user_id and p.expires_at>now()
      and p.token_sha256=encode(sha256(convert_to(p_token,'UTF8')),'hex')) then return false; end if;
  -- Serialize rotations for the same installation and prevent reassignment by another installation.
  perform pg_advisory_xact_lock(hashtextextended('bootik-push:'||s.installation_id::text,0));
  delete from bootik.bk_order_push_devices where device_session_id=s.device_session_id and token<>p_token;
  insert into bootik.bk_order_push_devices as prior(token,device_session_id,installation_id)
  values(p_token,s.device_session_id,s.installation_id)
  on conflict(token) do update set device_session_id=excluded.device_session_id,updated_at=now()
  where prior.installation_id=excluded.installation_id;
  return found;
end $$;

create function bootik.bk_queue_order_push()
returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare f bootik.bk_trade_fulfillment%rowtype; o bootik.bk_trade_orders%rowtype;
  dest_org uuid; dest_activity uuid; dest_site uuid;
begin
  if new.status not in ('waiting_supplier_approval','confirmed','supplier_rejected','shipped','delivered') then return null; end if;
  if tg_op='UPDATE' and old.status=new.status then return null; end if;
  -- This trigger is deferred: the fulfillment (with both exact sites) may be written after the order insert.
  select * into o from bootik.bk_trade_orders where id=new.id and status=new.status;
  if not found then return null; end if;
  select * into f from bootik.bk_trade_fulfillment where order_id=o.id;
  if not found then return null; end if;
  if o.status in ('waiting_supplier_approval','delivered') then
    dest_org:=o.seller_organization_id; dest_activity:=o.seller_activity_id; dest_site:=f.seller_site;
  else
    dest_org:=o.buyer_organization_id; dest_activity:=o.buyer_activity_id; dest_site:=f.buyer_site;
  end if;
  if dest_site is null then return null; end if;
  insert into bootik.bk_order_push_outbox(order_id,status,device_session_id,activity_id,site_id)
  select o.id,o.status,d.device_session_id,dest_activity,dest_site
  from bootik.bk_order_push_devices d join bootik.bk_sessions s using(device_session_id)
  join bootik.bk_members m using(organization_id,app_id,user_id)
  where s.organization_id=dest_org and s.app_id=o.app_id and m.active and m.role='promoteur'
    and s.revoked_at is null and greatest(s.expires_at,s.refresh_expires_at)>now()
    and not exists(select 1 from bootik.bk_password_controls p where (p.organization_id,p.app_id,p.user_id)=(s.organization_id,s.app_id,s.user_id) and p.requires_change)
    and bootik.bk_can_access_activity(s.organization_id,s.app_id,s.user_id,dest_site,dest_activity)
    and exists(select 1 from bootik.bk_device_site_bindings b where b.device_session_id=s.device_session_id and b.location_id=dest_site)
    and exists(select 1 from bootik.bk_order_push_pilot p
      where p.order_id=o.id and p.site_id=dest_site and p.user_id=s.user_id and p.expires_at>now()
        and p.token_sha256=encode(sha256(convert_to(d.token,'UTF8')),'hex'))
  on conflict do nothing;
  return null;
end $$;

create constraint trigger bk_queue_order_push
after insert or update on bootik.bk_trade_orders
deferrable initially deferred for each row execute function bootik.bk_queue_order_push();

create function public.bootik_order_push_claim()
returns table(id uuid, lease uuid, token text) language sql security definer set search_path=pg_catalog as $$
  with eligible as (
    select q.id,d.token from bootik.bk_order_push_outbox q
    join bootik.bk_order_push_devices d using(device_session_id)
    join bootik.bk_sessions s using(device_session_id)
    join bootik.bk_members m using(organization_id,app_id,user_id)
    join bootik.bk_trade_orders o on o.id=q.order_id and o.status=q.status and o.app_id=s.app_id
    where q.finished_at is null and q.next_at<=now() and q.attempts<4 and q.created_at>now()-interval '15 minutes'
      and s.revoked_at is null and greatest(s.expires_at,s.refresh_expires_at)>now() and m.active and m.role='promoteur'
      and not exists(select 1 from bootik.bk_password_controls p where (p.organization_id,p.app_id,p.user_id)=(s.organization_id,s.app_id,s.user_id) and p.requires_change)
      and bootik.bk_can_access_activity(s.organization_id,s.app_id,s.user_id,q.site_id,q.activity_id)
      and exists(select 1 from bootik.bk_device_site_bindings b where b.device_session_id=s.device_session_id and b.location_id=q.site_id)
      and exists(select 1 from bootik.bk_order_push_pilot p
        where p.order_id=q.order_id and p.site_id=q.site_id and p.user_id=s.user_id and p.expires_at>now()
          and p.token_sha256=encode(sha256(convert_to(d.token,'UTF8')),'hex'))
    order by q.created_at,q.id limit 10 for update of q skip locked
  ), leased as (
    update bootik.bk_order_push_outbox q
      set lease=gen_random_uuid(),next_at=now()+interval '3 minutes',attempts=q.attempts+1
      from eligible e where q.id=e.id returning q.id,q.lease,e.token
  ) select l.id,l.lease,l.token from leased l;
$$;

create function public.bootik_order_push_finish(p_id uuid,p_lease uuid,p_status text,p_token text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
declare s uuid;
begin
  if p_status not in ('ok','unregistered','permanent','retry') then return false; end if;
  update bootik.bk_order_push_outbox q set
    lease=null,next_at=now()+interval '1 minute',
    finished_at=case when p_status<>'retry' or attempts>=4 then now() else null end
  where q.id=p_id and q.lease=p_lease and q.finished_at is null returning device_session_id into s;
  if not found then return false; end if;
  if p_status='unregistered' then
    delete from bootik.bk_order_push_devices where device_session_id=s and token=p_token;
  end if;
  return true;
end $$;

revoke all on function bootik.bk_queue_order_push() from public,anon,authenticated,service_role;
revoke all on function public.bootik_order_push_register(text,text),public.bootik_order_push_claim(),public.bootik_order_push_finish(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.bootik_order_push_register(text,text),public.bootik_order_push_claim(),public.bootik_order_push_finish(uuid,uuid,text,text) to service_role;
notify pgrst, 'reload schema';
commit;
),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check (expires_at > created_at and expires_at <= created_at + interval '24 hours')
);
alter table bootik.bk_order_push_pilot enable row level security;
alter table bootik.bk_order_push_pilot force row level security;
revoke all on bootik.bk_order_push_pilot from public,anon,authenticated,service_role;

create table bootik.bk_order_push_devices (
  token text primary key check (length(token) between 20 and 4096),
  device_session_id uuid not null unique references bootik.bk_sessions(device_session_id) on delete cascade,
  installation_id uuid not null,
  updated_at timestamptz not null default now()
);
create table bootik.bk_order_push_outbox (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references bootik.bk_trade_orders(id),
  status text not null check (status in ('waiting_supplier_approval','confirmed','supplier_rejected','shipped','delivered')),
  device_session_id uuid not null references bootik.bk_sessions(device_session_id) on delete cascade,
  activity_id uuid not null,
  site_id uuid not null,
  created_at timestamptz not null default now(),
  next_at timestamptz not null default now(),
  lease uuid,
  attempts int not null default 0,
  finished_at timestamptz,
  unique(order_id,status,device_session_id)
);
create index bk_order_push_ready on bootik.bk_order_push_outbox(next_at) where finished_at is null;
alter table bootik.bk_order_push_devices enable row level security;
alter table bootik.bk_order_push_devices force row level security;
alter table bootik.bk_order_push_outbox enable row level security;
alter table bootik.bk_order_push_outbox force row level security;
revoke all on bootik.bk_order_push_devices,bootik.bk_order_push_outbox from public,anon,authenticated,service_role;

create function public.bootik_order_push_register(p_hash text,p_token text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
declare s bootik.bk_sessions%rowtype;
begin
  if p_hash is null or p_token is null or p_hash !~ '^[0-9a-f]{64}$' or length(p_token) not between 20 and 4096 or p_token !~ '^[A-Za-z0-9_:-]+$' then return false; end if;
  select x.* into s from bootik.bk_sessions x join bootik.bk_members m using(organization_id,app_id,user_id)
  where x.token_hash=p_hash and x.revoked_at is null and x.expires_at>now()
  and x.platform='android' and x.installation_id is not null and m.active and m.role='promoteur'
  and not exists(select 1 from bootik.bk_password_controls p where (p.organization_id,p.app_id,p.user_id)=(x.organization_id,x.app_id,x.user_id) and p.requires_change);
  if not found then return false; end if;
  -- Serialize rotations for the same installation and prevent reassignment by another installation.
  perform pg_advisory_xact_lock(hashtextextended('bootik-push:'||s.installation_id::text,0));
  delete from bootik.bk_order_push_devices where device_session_id=s.device_session_id and token<>p_token;
  insert into bootik.bk_order_push_devices as prior(token,device_session_id,installation_id)
  values(p_token,s.device_session_id,s.installation_id)
  on conflict(token) do update set device_session_id=excluded.device_session_id,updated_at=now()
  where prior.installation_id=excluded.installation_id;
  return found;
end $$;

create function bootik.bk_queue_order_push()
returns trigger language plpgsql security definer set search_path=pg_catalog as $$
declare f bootik.bk_trade_fulfillment%rowtype; o bootik.bk_trade_orders%rowtype;
  dest_org uuid; dest_activity uuid; dest_site uuid;
begin
  if new.status not in ('waiting_supplier_approval','confirmed','supplier_rejected','shipped','delivered') then return null; end if;
  if tg_op='UPDATE' and old.status=new.status then return null; end if;
  -- This trigger is deferred: the fulfillment (with both exact sites) may be written after the order insert.
  select * into o from bootik.bk_trade_orders where id=new.id and status=new.status;
  if not found then return null; end if;
  select * into f from bootik.bk_trade_fulfillment where order_id=o.id;
  if not found then return null; end if;
  if o.status in ('waiting_supplier_approval','delivered') then
    dest_org:=o.seller_organization_id; dest_activity:=o.seller_activity_id; dest_site:=f.seller_site;
  else
    dest_org:=o.buyer_organization_id; dest_activity:=o.buyer_activity_id; dest_site:=f.buyer_site;
  end if;
  if dest_site is null then return null; end if;
  insert into bootik.bk_order_push_outbox(order_id,status,device_session_id,activity_id,site_id)
  select o.id,o.status,d.device_session_id,dest_activity,dest_site
  from bootik.bk_order_push_devices d join bootik.bk_sessions s using(device_session_id)
  join bootik.bk_members m using(organization_id,app_id,user_id)
  where s.organization_id=dest_org and s.app_id=o.app_id and m.active and m.role='promoteur'
    and s.revoked_at is null and greatest(s.expires_at,s.refresh_expires_at)>now()
    and not exists(select 1 from bootik.bk_password_controls p where (p.organization_id,p.app_id,p.user_id)=(s.organization_id,s.app_id,s.user_id) and p.requires_change)
    and bootik.bk_can_access_activity(s.organization_id,s.app_id,s.user_id,dest_site,dest_activity)
    and exists(select 1 from bootik.bk_device_site_bindings b where b.device_session_id=s.device_session_id and b.location_id=dest_site)
  on conflict do nothing;
  return null;
end $$;

create constraint trigger bk_queue_order_push
after insert or update on bootik.bk_trade_orders
deferrable initially deferred for each row execute function bootik.bk_queue_order_push();

create function public.bootik_order_push_claim()
returns table(id uuid, lease uuid, token text) language sql security definer set search_path=pg_catalog as $$
  with eligible as (
    select q.id,d.token from bootik.bk_order_push_outbox q
    join bootik.bk_order_push_devices d using(device_session_id)
    join bootik.bk_sessions s using(device_session_id)
    join bootik.bk_members m using(organization_id,app_id,user_id)
    join bootik.bk_trade_orders o on o.id=q.order_id and o.status=q.status and o.app_id=s.app_id
    where q.finished_at is null and q.next_at<=now() and q.attempts<4 and q.created_at>now()-interval '15 minutes'
      and s.revoked_at is null and greatest(s.expires_at,s.refresh_expires_at)>now() and m.active and m.role='promoteur'
      and not exists(select 1 from bootik.bk_password_controls p where (p.organization_id,p.app_id,p.user_id)=(s.organization_id,s.app_id,s.user_id) and p.requires_change)
      and bootik.bk_can_access_activity(s.organization_id,s.app_id,s.user_id,q.site_id,q.activity_id)
      and exists(select 1 from bootik.bk_device_site_bindings b where b.device_session_id=s.device_session_id and b.location_id=q.site_id)
    order by q.created_at,q.id limit 10 for update of q skip locked
  ), leased as (
    update bootik.bk_order_push_outbox q
      set lease=gen_random_uuid(),next_at=now()+interval '3 minutes',attempts=q.attempts+1
      from eligible e where q.id=e.id returning q.id,q.lease,e.token
  ) select l.id,l.lease,l.token from leased l;
$$;

create function public.bootik_order_push_finish(p_id uuid,p_lease uuid,p_status text,p_token text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
declare s uuid;
begin
  if p_status not in ('ok','unregistered','permanent','retry') then return false; end if;
  update bootik.bk_order_push_outbox q set
    lease=null,next_at=now()+interval '1 minute',
    finished_at=case when p_status<>'retry' or attempts>=4 then now() else null end
  where q.id=p_id and q.lease=p_lease and q.finished_at is null returning device_session_id into s;
  if not found then return false; end if;
  if p_status='unregistered' then
    delete from bootik.bk_order_push_devices where device_session_id=s and token=p_token;
  end if;
  return true;
end $$;

revoke all on function bootik.bk_queue_order_push() from public,anon,authenticated,service_role;
revoke all on function public.bootik_order_push_register(text,text),public.bootik_order_push_claim(),public.bootik_order_push_finish(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.bootik_order_push_register(text,text),public.bootik_order_push_claim(),public.bootik_order_push_finish(uuid,uuid,text,text) to service_role;
notify pgrst, 'reload schema';
commit;
