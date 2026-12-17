-- Candidate runner; apply only after order-push.candidate.sql in a controlled environment.
-- A single approved session/token may dispatch, and never before a pilot is provisioned.
begin;
alter table zipple_push_private.pilot
 add column device_session_id uuid,
 add column token_sha256 text check (token_sha256 ~ '^[0-9a-f]{64}$'),
 add check ((device_session_id is null)=(token_sha256 is null));
alter table zipple_push_private.order_outbox
 add unique(org_id,site_id,request_id),
 add column claimed_at timestamptz,
 add column result text check(result in ('accepted','refused','unknown'));
create table zipple_push_private.device(
 session_id uuid primary key,
 token text not null check(length(token) between 20 and 4096 and token ~ '^[A-Za-z0-9_:-]+,
 enrolled_at timestamptz not null default now()
);
alter table zipple_push_private.device enable row level security;
alter table zipple_push_private.device force row level security;
revoke all on zipple_push_private.device from public,anon,authenticated,service_role;

-- Opaque ZIPPLE access token is hashed before this server-only RPC.
create function public.zp_order_push_register(p_access_hash text,p_token text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
begin
 if p_access_hash is null or p_access_hash !~ '^[0-9a-f]{64}$'
    or p_token is null or length(p_token) not between 20 and 4096 or p_token !~ '^[A-Za-z0-9_:-]+ then return false;end if;
 insert into zipple_push_private.device(session_id,token)
 select s.id,p_token from zipple_push_private.pilot p
 join public.zp_sessions s on s.id=p.device_session_id and s.member_id=p.recipient_id
 join public.zp_members m on m.id=s.member_id and m.org_id=p.org_id and m.active and not m.reset_pending and m.role_code in ('promoteur','manager')
 join public.zp_site_scopes sc on (sc.org_id,sc.site_id,sc.member_id)=(p.org_id,p.site_id,p.recipient_id)
 join public.zp_sites si on (si.id,si.org_id)=(p.site_id,p.org_id) and si.active
 where p.expires_at>now() and p.token_sha256=encode(sha256(convert_to(p_token,'UTF8')),'hex')
   and s.access_hash=p_access_hash and not s.revoked and s.access_until>now()
 on conflict(session_id) do update set token=excluded.token,enrolled_at=now();
 return found;
end $$;

-- At most one attempt for one order; an uncertain upstream response is not automatically replayed.
create function public.zp_order_push_claim()
returns table(event_id uuid,device_token text) language sql security definer set search_path=pg_catalog as $$
 with eligible as (
  select q.order_id,d.token
  from zipple_push_private.order_outbox q
  join zipple_push_private.pilot p on (q.org_id,q.site_id,q.request_id,q.recipient_id)=(p.org_id,p.site_id,p.request_id,p.recipient_id)
  join zipple_push_private.device d on d.session_id=p.device_session_id and p.token_sha256=encode(sha256(convert_to(d.token,'UTF8')),'hex')
  join public.zp_sessions s on s.id=d.session_id and s.member_id=p.recipient_id and not s.revoked and s.access_until>now()
  join public.zp_members m on m.id=s.member_id and m.org_id=p.org_id and m.active and not m.reset_pending and m.role_code in ('promoteur','manager')
  join public.zp_site_scopes sc on (sc.org_id,sc.site_id,sc.member_id)=(p.org_id,p.site_id,p.recipient_id)
  join public.zp_sites si on (si.id,si.org_id)=(p.site_id,p.org_id) and si.active
  join public.zp_orders o on (o.id,o.org_id,o.site_id,o.request_id)=(q.order_id,q.org_id,q.site_id,q.request_id) and o.status='received'
  where p.expires_at>now() and q.created_at>now()-interval '5 minutes' and q.claimed_at is null
  order by q.created_at,q.order_id limit 1 for update of q skip locked
 ), claimed as (
  update zipple_push_private.order_outbox q set claimed_at=now()
  from eligible e where q.order_id=e.order_id returning q.order_id,e.token
 ) select order_id,token from claimed;
$$;
create function public.zp_order_push_finish(p_event uuid,p_result text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
begin
 if p_result is null or p_result not in ('accepted','refused','unknown') then return false;end if;
 update zipple_push_private.order_outbox set result=p_result where order_id=p_event and claimed_at is not null and result is null;
 return found;
end $$;
revoke all on function public.zp_order_push_register(text,text), public.zp_order_push_claim(), public.zp_order_push_finish(uuid,text)
 from public,anon,authenticated,service_role;
grant execute on function public.zp_order_push_register(text,text), public.zp_order_push_claim(), public.zp_order_push_finish(uuid,text) to service_role;
commit;
),
 enrolled_at timestamptz not null default now()
);
alter table zipple_push_private.device enable row level security;
alter table zipple_push_private.device force row level security;
revoke all on zipple_push_private.device from public,anon,authenticated,service_role;

-- Opaque ZIPPLE access token is hashed before this server-only RPC.
create function public.zp_order_push_register(p_access_hash text,p_token text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
begin
 if p_access_hash is null or p_access_hash !~ '^[0-9a-f]{64}$'
    or p_token is null or p_token !~ '^[A-Za-z0-9_:-]{20,4096}$' then return false;end if;
 insert into zipple_push_private.device(session_id,token)
 select s.id,p_token from zipple_push_private.pilot p
 join public.zp_sessions s on s.id=p.device_session_id and s.member_id=p.recipient_id
 join public.zp_members m on m.id=s.member_id and m.org_id=p.org_id and m.active and not m.reset_pending and m.role_code in ('promoteur','manager')
 join public.zp_site_scopes sc on (sc.org_id,sc.site_id,sc.member_id)=(p.org_id,p.site_id,p.recipient_id)
 join public.zp_sites si on (si.id,si.org_id)=(p.site_id,p.org_id) and si.active
 where p.expires_at>now() and p.token_sha256=encode(sha256(convert_to(p_token,'UTF8')),'hex')
   and s.access_hash=p_access_hash and not s.revoked and s.access_until>now()
 on conflict(session_id) do update set token=excluded.token,enrolled_at=now();
 return found;
end $$;

-- At most one attempt for one order; an uncertain upstream response is not automatically replayed.
create function public.zp_order_push_claim()
returns table(event_id uuid,device_token text) language sql security definer set search_path=pg_catalog as $$
 with eligible as (
  select q.order_id,d.token
  from zipple_push_private.order_outbox q
  join zipple_push_private.pilot p on (q.org_id,q.site_id,q.request_id,q.recipient_id)=(p.org_id,p.site_id,p.request_id,p.recipient_id)
  join zipple_push_private.device d on d.session_id=p.device_session_id and p.token_sha256=encode(sha256(convert_to(d.token,'UTF8')),'hex')
  join public.zp_sessions s on s.id=d.session_id and s.member_id=p.recipient_id and not s.revoked and s.access_until>now()
  join public.zp_members m on m.id=s.member_id and m.org_id=p.org_id and m.active and not m.reset_pending and m.role_code in ('promoteur','manager')
  join public.zp_site_scopes sc on (sc.org_id,sc.site_id,sc.member_id)=(p.org_id,p.site_id,p.recipient_id)
  join public.zp_sites si on (si.id,si.org_id)=(p.site_id,p.org_id) and si.active
  join public.zp_orders o on (o.id,o.org_id,o.site_id,o.request_id)=(q.order_id,q.org_id,q.site_id,q.request_id) and o.status='received'
  where p.expires_at>now() and q.created_at>now()-interval '5 minutes' and q.claimed_at is null
  order by q.created_at,q.order_id limit 1 for update of q skip locked
 ), claimed as (
  update zipple_push_private.order_outbox q set claimed_at=now()
  from eligible e where q.order_id=e.order_id returning q.order_id,e.token
 ) select order_id,token from claimed;
$$;
create function public.zp_order_push_finish(p_event uuid,p_result text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
begin
 if p_result is null or p_result not in ('accepted','refused','unknown') then return false;end if;
 update zipple_push_private.order_outbox set result=p_result where order_id=p_event and claimed_at is not null and result is null;
 return found;
end $$;
revoke all on function public.zp_order_push_register(text,text), public.zp_order_push_claim(), public.zp_order_push_finish(uuid,text)
 from public,anon,authenticated,service_role;
grant execute on function public.zp_order_push_register(text,text), public.zp_order_push_claim(), public.zp_order_push_finish(uuid,text) to service_role;
commit;
 then return false;end if;
 insert into zipple_push_private.device(session_id,token)
 select s.id,p_token from zipple_push_private.pilot p
 join public.zp_sessions s on s.id=p.device_session_id and s.member_id=p.recipient_id
 join public.zp_members m on m.id=s.member_id and m.org_id=p.org_id and m.active and not m.reset_pending and m.role_code in ('promoteur','manager')
 join public.zp_site_scopes sc on (sc.org_id,sc.site_id,sc.member_id)=(p.org_id,p.site_id,p.recipient_id)
 join public.zp_sites si on (si.id,si.org_id)=(p.site_id,p.org_id) and si.active
 where p.expires_at>now() and p.token_sha256=encode(sha256(convert_to(p_token,'UTF8')),'hex')
   and s.access_hash=p_access_hash and not s.revoked and s.access_until>now()
 on conflict(session_id) do update set token=excluded.token,enrolled_at=now();
 return found;
end $$;

-- At most one attempt for one order; an uncertain upstream response is not automatically replayed.
create function public.zp_order_push_claim()
returns table(event_id uuid,device_token text) language sql security definer set search_path=pg_catalog as $$
 with eligible as (
  select q.order_id,d.token
  from zipple_push_private.order_outbox q
  join zipple_push_private.pilot p on (q.org_id,q.site_id,q.request_id,q.recipient_id)=(p.org_id,p.site_id,p.request_id,p.recipient_id)
  join zipple_push_private.device d on d.session_id=p.device_session_id and p.token_sha256=encode(sha256(convert_to(d.token,'UTF8')),'hex')
  join public.zp_sessions s on s.id=d.session_id and s.member_id=p.recipient_id and not s.revoked and s.access_until>now()
  join public.zp_members m on m.id=s.member_id and m.org_id=p.org_id and m.active and not m.reset_pending and m.role_code in ('promoteur','manager')
  join public.zp_site_scopes sc on (sc.org_id,sc.site_id,sc.member_id)=(p.org_id,p.site_id,p.recipient_id)
  join public.zp_sites si on (si.id,si.org_id)=(p.site_id,p.org_id) and si.active
  join public.zp_orders o on (o.id,o.org_id,o.site_id,o.request_id)=(q.order_id,q.org_id,q.site_id,q.request_id) and o.status='received'
  where p.expires_at>now() and q.created_at>now()-interval '5 minutes' and q.claimed_at is null
  order by q.created_at,q.order_id limit 1 for update of q skip locked
 ), claimed as (
  update zipple_push_private.order_outbox q set claimed_at=now()
  from eligible e where q.order_id=e.order_id returning q.order_id,e.token
 ) select order_id,token from claimed;
$$;
create function public.zp_order_push_finish(p_event uuid,p_result text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
begin
 if p_result is null or p_result not in ('accepted','refused','unknown') then return false;end if;
 update zipple_push_private.order_outbox set result=p_result where order_id=p_event and claimed_at is not null and result is null;
 return found;
end $$;
revoke all on function public.zp_order_push_register(text,text), public.zp_order_push_claim(), public.zp_order_push_finish(uuid,text)
 from public,anon,authenticated,service_role;
grant execute on function public.zp_order_push_register(text,text), public.zp_order_push_claim(), public.zp_order_push_finish(uuid,text) to service_role;
commit;
),
 enrolled_at timestamptz not null default now()
);
alter table zipple_push_private.device enable row level security;
alter table zipple_push_private.device force row level security;
revoke all on zipple_push_private.device from public,anon,authenticated,service_role;

-- Opaque ZIPPLE access token is hashed before this server-only RPC.
create function public.zp_order_push_register(p_access_hash text,p_token text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
begin
 if p_access_hash is null or p_access_hash !~ '^[0-9a-f]{64}$'
    or p_token is null or p_token !~ '^[A-Za-z0-9_:-]{20,4096}$' then return false;end if;
 insert into zipple_push_private.device(session_id,token)
 select s.id,p_token from zipple_push_private.pilot p
 join public.zp_sessions s on s.id=p.device_session_id and s.member_id=p.recipient_id
 join public.zp_members m on m.id=s.member_id and m.org_id=p.org_id and m.active and not m.reset_pending and m.role_code in ('promoteur','manager')
 join public.zp_site_scopes sc on (sc.org_id,sc.site_id,sc.member_id)=(p.org_id,p.site_id,p.recipient_id)
 join public.zp_sites si on (si.id,si.org_id)=(p.site_id,p.org_id) and si.active
 where p.expires_at>now() and p.token_sha256=encode(sha256(convert_to(p_token,'UTF8')),'hex')
   and s.access_hash=p_access_hash and not s.revoked and s.access_until>now()
 on conflict(session_id) do update set token=excluded.token,enrolled_at=now();
 return found;
end $$;

-- At most one attempt for one order; an uncertain upstream response is not automatically replayed.
create function public.zp_order_push_claim()
returns table(event_id uuid,device_token text) language sql security definer set search_path=pg_catalog as $$
 with eligible as (
  select q.order_id,d.token
  from zipple_push_private.order_outbox q
  join zipple_push_private.pilot p on (q.org_id,q.site_id,q.request_id,q.recipient_id)=(p.org_id,p.site_id,p.request_id,p.recipient_id)
  join zipple_push_private.device d on d.session_id=p.device_session_id and p.token_sha256=encode(sha256(convert_to(d.token,'UTF8')),'hex')
  join public.zp_sessions s on s.id=d.session_id and s.member_id=p.recipient_id and not s.revoked and s.access_until>now()
  join public.zp_members m on m.id=s.member_id and m.org_id=p.org_id and m.active and not m.reset_pending and m.role_code in ('promoteur','manager')
  join public.zp_site_scopes sc on (sc.org_id,sc.site_id,sc.member_id)=(p.org_id,p.site_id,p.recipient_id)
  join public.zp_sites si on (si.id,si.org_id)=(p.site_id,p.org_id) and si.active
  join public.zp_orders o on (o.id,o.org_id,o.site_id,o.request_id)=(q.order_id,q.org_id,q.site_id,q.request_id) and o.status='received'
  where p.expires_at>now() and q.created_at>now()-interval '5 minutes' and q.claimed_at is null
  order by q.created_at,q.order_id limit 1 for update of q skip locked
 ), claimed as (
  update zipple_push_private.order_outbox q set claimed_at=now()
  from eligible e where q.order_id=e.order_id returning q.order_id,e.token
 ) select order_id,token from claimed;
$$;
create function public.zp_order_push_finish(p_event uuid,p_result text)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
begin
 if p_result is null or p_result not in ('accepted','refused','unknown') then return false;end if;
 update zipple_push_private.order_outbox set result=p_result where order_id=p_event and claimed_at is not null and result is null;
 return found;
end $$;
revoke all on function public.zp_order_push_register(text,text), public.zp_order_push_claim(), public.zp_order_push_finish(uuid,text)
 from public,anon,authenticated,service_role;
grant execute on function public.zp_order_push_register(text,text), public.zp_order_push_claim(), public.zp_order_push_finish(uuid,text) to service_role;
commit;
