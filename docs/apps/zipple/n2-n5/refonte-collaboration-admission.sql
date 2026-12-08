-- Candidate after collaboration and financial adapter; NOT exposed to public gateway.
-- Staff verifies presence in person and approves a guest-specific random challenge.
begin;
create table public.zp_collaboration_activation(
 table_session_id uuid primary key,org_id uuid not null,site_id uuid not null,activated_by uuid not null,activated_at timestamptz not null default now(),
 foreign key(table_session_id,org_id,site_id) references public.zp_table_sessions(id,org_id,site_id),
 foreign key(activated_by,org_id) references public.zp_members(id,org_id)
);
create table public.zp_collaboration_admission(
 guest_id uuid primary key,table_session_id uuid not null,org_id uuid not null,site_id uuid not null,
 challenge uuid not null unique default gen_random_uuid(),expires_at timestamptz not null,
 approved_by uuid,approved_at timestamptz,
 check((approved_by is null)=(approved_at is null)),
 foreign key(guest_id,org_id,site_id) references public.zp_guest_sessions(id,org_id,site_id),
 foreign key(table_session_id,org_id,site_id) references public.zp_table_sessions(id,org_id,site_id),
 foreign key(approved_by,org_id) references public.zp_members(id,org_id)
);
alter table public.zp_collaboration_activation enable row level security;
alter table public.zp_collaboration_admission enable row level security;
revoke all on public.zp_collaboration_activation,public.zp_collaboration_admission from public,anon,authenticated;
grant select,insert on public.zp_collaboration_activation to service_role;
grant select,insert,update on public.zp_collaboration_admission to service_role;
-- Separate append-only revocation of collaborative admission; never destroys receipt ownership.
create table public.zp_collaboration_revocations(
 guest_id uuid primary key,org_id uuid not null,site_id uuid not null,table_session_id uuid not null,member_id uuid not null,reason text not null check(length(reason) between 5 and 500),created_at timestamptz not null default now(),
 foreign key(guest_id,org_id,site_id) references public.zp_guest_sessions(id,org_id,site_id),
 foreign key(table_session_id,org_id,site_id) references public.zp_table_sessions(id,org_id,site_id),
 foreign key(member_id,org_id) references public.zp_members(id,org_id)
);
alter table public.zp_collaboration_revocations enable row level security;
revoke all on public.zp_collaboration_revocations from public,anon,authenticated;
grant select,insert on public.zp_collaboration_revocations to service_role;
create function public.zp_collaboration_participants(p_access text,p_site uuid,p_session uuid) returns jsonb
language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;rows jsonb;
begin
 m:=public.zp_business_actor(p_access,p_site);
 if m.role_code not in ('promoteur','manager') or not public.zp_can_operate(m.id,p_site,'table') or not exists(select 1 from public.zp_collaboration_activation a where a.table_session_id=p_session and a.org_id=m.org_id and a.site_id=p_site) then raise exception 'DENIED';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.approved_at,x.guest_id),'[]') into rows from (
 select a.guest_id,a.approved_at,g.expires_at,coalesce(c.organizer_guest_id=a.guest_id,false) organizer,r.created_at revoked_at,
 (select count(*) from public.zp_orders o where o.guest_id=a.guest_id and o.org_id=a.org_id and o.site_id=a.site_id and o.table_session_id=a.table_session_id) order_count
 from public.zp_collaboration_admission a join public.zp_guest_sessions g on g.id=a.guest_id and g.org_id=a.org_id and g.site_id=a.site_id and g.table_session_id=a.table_session_id
 left join public.zp_table_collaboration c on c.table_session_id=a.table_session_id
 left join public.zp_collaboration_revocations r on r.guest_id=a.guest_id
 where a.org_id=m.org_id and a.site_id=p_site and a.table_session_id=p_session and a.approved_at is not null order by a.approved_at,a.guest_id limit 100)x;
 return jsonb_build_object('participants',rows);
end $f$;
create function public.zp_collaboration_revoke(p_access text,p_site uuid,p_session uuid,p_guest uuid,p_reason text) returns boolean
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;r public.zp_collaboration_revocations;why text:=trim(coalesce(p_reason,''));
begin
 m:=public.zp_business_actor(p_access,p_site);
 if m.role_code not in ('promoteur','manager') or not public.zp_can_operate(m.id,p_site,'table') or length(why) not between 5 and 500 then raise exception 'DENIED';end if;
 perform 1 from public.zp_table_sessions where id=p_session and org_id=m.org_id and site_id=p_site and closed_at is null for update;
 if not found then raise exception 'DENIED';end if;
 if not exists(select 1 from public.zp_collaboration_admission a where a.guest_id=p_guest and a.org_id=m.org_id and a.site_id=p_site and a.table_session_id=p_session and a.approved_at is not null) then raise exception 'DENIED';end if;
 select * into r from public.zp_collaboration_revocations where guest_id=p_guest;
 if r.guest_id is not null then if (r.member_id,r.reason) is distinct from (m.id,why) then raise exception 'IDEMPOTENCY_CONFLICT';end if;return true;end if;
 -- M3 before first order uses the existing atomic organizer replacement, not a dead-end revocation.
 if exists(select 1 from public.zp_table_collaboration c where c.table_session_id=p_session and c.mode='M3' and c.organizer_guest_id=p_guest)
 and not exists(select 1 from public.zp_orders o where o.org_id=m.org_id and o.site_id=p_site and (o.table_session_id=p_session or o.billing_session_id=p_session)) then raise exception 'COLLABORATION_RECOVERY_REVIEW';end if;
 insert into public.zp_collaboration_revocations(guest_id,org_id,site_id,table_session_id,member_id,reason) values(p_guest,m.org_id,p_site,p_session,m.id,why);
 return true;
end $f$;
revoke all on function public.zp_collaboration_participants(text,uuid,uuid),public.zp_collaboration_revoke(text,uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.zp_collaboration_participants(text,uuid,uuid),public.zp_collaboration_revoke(text,uuid,uuid,uuid,text) to service_role;
create function public.zp_collaboration_activate(p_access text,p_site uuid,p_session uuid) returns boolean
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;
begin
 m:=public.zp_business_actor(p_access,p_site);
 if not public.zp_can_operate(m.id,p_site,'table') then raise exception 'DENIED';end if;
 perform 1 from public.zp_table_sessions t join public.zp_tables b on b.id=t.table_id and b.org_id=t.org_id and b.site_id=t.site_id
 where t.id=p_session and t.org_id=m.org_id and t.site_id=p_site and t.closed_at is null and b.kind='table' for update of t;
 if not found then raise exception 'DENIED';end if;
 if exists(select 1 from public.zp_collaboration_activation where table_session_id=p_session) then return true;end if;
 if exists(select 1 from public.zp_orders where table_session_id=p_session or billing_session_id=p_session) or exists(select 1 from public.zp_table_collaboration where table_session_id=p_session) then raise exception 'COLLABORATION_ALREADY_STARTED';end if;
 insert into public.zp_collaboration_activation values(p_session,m.org_id,p_site,m.id,now());
 return true;
end $f$;
create function public.zp_collaboration_guest_admission(p_guest_hash text) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare g public.zp_guest_sessions;a public.zp_collaboration_admission;
begin
 select x.* into g from public.zp_guest_sessions x join public.zp_table_sessions t on t.id=x.table_session_id and t.org_id=x.org_id and t.site_id=x.site_id
 join public.zp_sites s on s.id=x.site_id and s.org_id=x.org_id join public.zp_organizations o on o.id=x.org_id
 where x.token_hash=p_guest_hash and x.expires_at>now() and t.closed_at is null and s.active and o.active for update of t;
 if g.id is null or public.zp_operational_plan(g.org_id) is null then raise exception 'DENIED';end if;
 if not exists(select 1 from public.zp_collaboration_activation where table_session_id=g.table_session_id) then return jsonb_build_object('enabled',false);end if;
 if exists(select 1 from public.zp_collaboration_revocations where guest_id=g.id) then raise exception 'DENIED';end if;
 select * into a from public.zp_collaboration_admission where guest_id=g.id;
 if a.guest_id is null then
 insert into public.zp_collaboration_admission(guest_id,table_session_id,org_id,site_id,expires_at)
 values(g.id,g.table_session_id,g.org_id,g.site_id,least(g.expires_at,now()+interval '5 minutes')) returning * into a;
 elsif a.approved_at is null and a.expires_at<=now() then
 update public.zp_collaboration_admission set challenge=gen_random_uuid(),expires_at=least(g.expires_at,now()+interval '5 minutes') where guest_id=g.id returning * into a;
 end if;
 return jsonb_build_object('enabled',true,'participant_reference',g.id,'approved',a.approved_at is not null,'challenge',case when a.approved_at is null then a.challenge else null end,'expires_at',case when a.approved_at is null then a.expires_at else null end);
end $f$;
create function public.zp_collaboration_approve(p_access text,p_site uuid,p_session uuid,p_challenge uuid) returns boolean
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;a public.zp_collaboration_admission;
begin
 m:=public.zp_business_actor(p_access,p_site);
 if not public.zp_can_operate(m.id,p_site,'table') then raise exception 'DENIED';end if;
 perform 1 from public.zp_table_sessions where id=p_session and org_id=m.org_id and site_id=p_site and closed_at is null for update;
 if not found then raise exception 'DENIED';end if;
 select x.* into a from public.zp_collaboration_admission x join public.zp_guest_sessions g on g.id=x.guest_id and g.table_session_id=x.table_session_id and g.org_id=x.org_id and g.site_id=x.site_id
 where x.challenge=p_challenge and x.table_session_id=p_session and x.org_id=m.org_id and x.site_id=p_site and g.expires_at>now();
 if a.guest_id is null or exists(select 1 from public.zp_collaboration_revocations where guest_id=a.guest_id) then raise exception 'DENIED';end if;
 if a.approved_at is not null then return true;end if;
 if a.expires_at<=now() then raise exception 'DENIED';end if;
 update public.zp_collaboration_admission set approved_by=m.id,approved_at=now() where guest_id=a.guest_id;
 return true;
end $f$;
create function public.zp_collaboration_select_admitted(p_guest_hash text,p_mode text default null) returns jsonb
language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare g public.zp_guest_sessions;
begin
 select x.* into g from public.zp_guest_sessions x join public.zp_table_sessions t on t.id=x.table_session_id and t.org_id=x.org_id and t.site_id=x.site_id
 where x.token_hash=p_guest_hash and x.expires_at>now() and t.closed_at is null for update of t;
 if g.id is null or exists(select 1 from public.zp_collaboration_revocations where guest_id=g.id) or not exists(select 1 from public.zp_collaboration_activation where table_session_id=g.table_session_id) or not exists(select 1 from public.zp_collaboration_admission where guest_id=g.id and table_session_id=g.table_session_id and approved_at is not null) then raise exception 'DENIED';end if;
 return public.zp_collaboration_choice(p_guest_hash,p_mode);
end $f$;
-- Admission gate applies ONLY to explicitly activated tables. Ordinary QR unchanged.
create function public.zp_collaboration_admission_guard() returns trigger
language plpgsql security invoker set search_path=pg_catalog,public as $f$
begin
 if new.guest_id is null or new.table_session_id is null then return new;end if;
 perform 1 from public.zp_table_sessions where id=new.table_session_id and org_id=new.org_id and site_id=new.site_id for update;
 if not exists(select 1 from public.zp_collaboration_activation where table_session_id=new.table_session_id) then return new;end if;
 if exists(select 1 from public.zp_collaboration_revocations where guest_id=new.guest_id) or not exists(select 1 from public.zp_collaboration_admission where guest_id=new.guest_id and table_session_id=new.table_session_id and org_id=new.org_id and site_id=new.site_id and approved_at is not null)
 or not exists(select 1 from public.zp_table_collaboration where table_session_id=new.table_session_id) then raise exception 'DENIED';end if;
 return new;
end $f$;
create trigger zp_collaboration_admission_guard before insert on public.zp_orders for each row execute function public.zp_collaboration_admission_guard();
revoke all on function public.zp_collaboration_activate(text,uuid,uuid),public.zp_collaboration_guest_admission(text),public.zp_collaboration_approve(text,uuid,uuid,uuid),public.zp_collaboration_select_admitted(text,text),public.zp_collaboration_admission_guard() from public,anon,authenticated;
grant execute on function public.zp_collaboration_activate(text,uuid,uuid),public.zp_collaboration_guest_admission(text),public.zp_collaboration_approve(text,uuid,uuid,uuid),public.zp_collaboration_select_admitted(text,text),public.zp_collaboration_admission_guard() to service_role;
commit;
