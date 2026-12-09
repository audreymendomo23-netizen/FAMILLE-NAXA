-- Local candidate: BOOTIK credit/loyalty, NAXA SERVICES roster, ZIPPLE financial statement invariants.
begin;
create table kiosko_private.customers(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,customer_id uuid not null,
 name text not null check(length(name) between 1 and 120),credit_limit bigint not null check(credit_limit between 0 and 9007199254740991),
 outstanding bigint not null default 0 check(outstanding between 0 and credit_limit),
 version bigint not null default 0 check(version between 0 and 9007199254740991),
 actor uuid not null references auth.users(id),primary key(org_id,app_id,site_id,customer_id),
 foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id));
create table kiosko_private.credit_events(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,customer_id uuid not null,
 actor uuid not null references auth.users(id),kind text not null check(kind in ('credit','repay')),amount bigint not null check(amount between 1 and 9007199254740991),
 reference text not null check(length(reference) between 1 and 100),expected_version bigint not null,result_version bigint not null,
 balance_after bigint not null check(balance_after>=0),status text not null default 'declared' check(status='declared'),
 created_at timestamptz not null default clock_timestamp(),
 primary key(org_id,app_id,event_id),unique(org_id,app_id,site_id,kind,reference),check(result_version=expected_version+1),
 foreign key(org_id,app_id,site_id,customer_id) references kiosko_private.customers(org_id,app_id,site_id,customer_id));
create table kiosko_private.staff_profiles(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,staff_id uuid not null,
 name text not null check(length(name) between 1 and 120),actor uuid not null references auth.users(id),
 present boolean not null default false,version bigint not null default 0 check(version between 0 and 9007199254740991),
 primary key(org_id,app_id,site_id,staff_id),foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id));
create table kiosko_private.attendance_events(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,staff_id uuid not null,
 actor uuid not null references auth.users(id),kind text not null check(kind in ('in','out')),expected_version bigint not null,result_version bigint not null,
 recorded_at timestamptz not null default clock_timestamp(),primary key(org_id,app_id,event_id),
 check(result_version=expected_version+1),unique(org_id,app_id,site_id,staff_id,result_version),
 foreign key(org_id,app_id,site_id,staff_id) references kiosko_private.staff_profiles(org_id,app_id,site_id,staff_id));
create table kiosko_private.expenses(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,
 actor uuid not null references auth.users(id),amount bigint not null check(amount between 1 and 9007199254740991),
 reference text not null check(length(reference) between 1 and 100),category text not null check(category in ('rent','utilities','staff','transport','other')),
 status text not null default 'declared' check(status='declared'),created_at timestamptz not null default clock_timestamp(),
 primary key(org_id,app_id,event_id),unique(org_id,app_id,site_id,reference),
 foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id));
alter table kiosko_private.customers enable row level security;
alter table kiosko_private.credit_events enable row level security;
alter table kiosko_private.staff_profiles enable row level security;
alter table kiosko_private.attendance_events enable row level security;
alter table kiosko_private.expenses enable row level security;
revoke all on kiosko_private.customers,kiosko_private.credit_events,kiosko_private.staff_profiles,kiosko_private.attendance_events,kiosko_private.expenses from public,anon,authenticated;
-- Owner-only administration; staff profiles are business records, never accounts or permission grants.
create function kiosko_private.owner_scope(p_org uuid,p_app uuid,p_site uuid) returns boolean
language sql stable security definer set search_path=pg_catalog as $body$
select kiosko_private.authorized(p_org,p_app,p_site,true) and exists(
 select 1 from famille_core.memberships m join famille_core.role_assignments r on r.membership_id=m.id and r.app_id=m.app_id and r.organization_id=m.organization_id
 where m.user_id=auth.uid() and m.organization_id=p_org and m.app_id=p_app and m.status='active' and r.role_code='owner' and r.location_id is null and r.status='active' and r.starts_at<=now() and (r.expires_at is null or r.expires_at>now()))
$body$;
revoke all on function kiosko_private.owner_scope(uuid,uuid,uuid) from public,anon,authenticated;
create function kiosko_private.create_customer(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_name text,p_limit bigint) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare c kiosko_private.customers%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_name is null or length(trim(p_name)) not between 1 and 120 or p_limit is null or p_limit not between 0 and 9007199254740991 then raise exception 'invalid_customer' using errcode='22023';end if;
 insert into kiosko_private.customers(org_id,app_id,site_id,customer_id,name,credit_limit,actor) values(p_org,p_app,p_site,p_id,trim(p_name),p_limit,auth.uid()) on conflict(org_id,app_id,site_id,customer_id) do nothing;
 select * into c from kiosko_private.customers where org_id=p_org and app_id=p_app and site_id=p_site and customer_id=p_id;
 if c.actor<>auth.uid() or c.name<>trim(p_name) or c.credit_limit<>p_limit then raise exception 'event_conflict' using errcode='23505';end if;
 return to_jsonb(c);
end;
$body$;
create function kiosko_private.post_credit(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_customer uuid,p_kind text,p_amount bigint,p_reference text,p_version bigint) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare c kiosko_private.customers%rowtype;e kiosko_private.credit_events%rowtype;n bigint;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_customer is null or p_kind is null or p_kind not in ('credit','repay') or p_amount is null or p_amount not between 1 and 9007199254740991 or p_reference is null or length(trim(p_reference)) not between 1 and 100 or p_version is null or p_version not between 0 and 9007199254740990 then raise exception 'invalid_credit' using errcode='22023';end if;
 select * into c from kiosko_private.customers where org_id=p_org and app_id=p_app and site_id=p_site and customer_id=p_customer for update;
 if not found then raise exception 'customer_not_found' using errcode='P0002';end if;
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into e from kiosko_private.credit_events where org_id=p_org and app_id=p_app and event_id=p_id;
 if found then
 if e.actor<>auth.uid() or e.site_id<>p_site or e.customer_id<>p_customer or e.kind<>p_kind or e.amount<>p_amount or e.reference<>trim(p_reference) or e.expected_version<>p_version then raise exception 'event_conflict' using errcode='23505';end if;return to_jsonb(e);end if;
 if c.version<>p_version then raise exception 'version_conflict' using errcode='40001';end if;
 n:=c.outstanding+case when p_kind='credit' then p_amount else -p_amount end;
 if n not between 0 and c.credit_limit then raise exception 'credit_limit_or_overpayment' using errcode='22023';end if;
 update kiosko_private.customers set outstanding=n,version=p_version+1 where org_id=p_org and app_id=p_app and site_id=p_site and customer_id=p_customer;
 insert into kiosko_private.credit_events(org_id,app_id,site_id,event_id,customer_id,actor,kind,amount,reference,expected_version,result_version,balance_after) values(p_org,p_app,p_site,p_id,p_customer,auth.uid(),p_kind,p_amount,trim(p_reference),p_version,p_version+1,n) returning * into e;
 return to_jsonb(e);
end;
$body$;
create function kiosko_private.create_staff_profile(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_name text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare s kiosko_private.staff_profiles%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_name is null or length(trim(p_name)) not between 1 and 120 then raise exception 'invalid_staff' using errcode='22023';end if;
 insert into kiosko_private.staff_profiles(org_id,app_id,site_id,staff_id,name,actor) values(p_org,p_app,p_site,p_id,trim(p_name),auth.uid()) on conflict(org_id,app_id,site_id,staff_id) do nothing;
 select * into s from kiosko_private.staff_profiles where org_id=p_org and app_id=p_app and site_id=p_site and staff_id=p_id;
 if s.actor<>auth.uid() or s.name<>trim(p_name) then raise exception 'event_conflict' using errcode='23505';end if;return to_jsonb(s);
end;
$body$;
-- Staff account association is not a grant of roles or access.
create table kiosko_private.staff_member_links(org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,staff_id uuid not null,member_id uuid not null,actor uuid not null references auth.users(id),created_at timestamptz not null default clock_timestamp(),active boolean not null default true,primary key(org_id,app_id,event_id),foreign key(org_id,app_id,site_id,staff_id) references kiosko_private.staff_profiles(org_id,app_id,site_id,staff_id),foreign key(member_id,app_id,org_id) references famille_core.memberships(id,app_id,organization_id));
create unique index staff_one_active_link on kiosko_private.staff_member_links(org_id,app_id,site_id,staff_id) where active;
create unique index member_one_active_staff on kiosko_private.staff_member_links(org_id,app_id,site_id,member_id) where active;
alter table kiosko_private.staff_member_links enable row level security;
revoke all on kiosko_private.staff_member_links from public,anon,authenticated;
create function kiosko_private.link_staff_member(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_staff uuid,p_member uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.staff_member_links%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_staff is null or p_member is null then raise exception 'invalid_link' using errcode='22023';end if;
 perform 1 from famille_core.memberships where id=p_member and organization_id=p_org and app_id=p_app and status='active' for update;
 if not found or not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 perform 1 from kiosko_private.staff_profiles where org_id=p_org and app_id=p_app and site_id=p_site and staff_id=p_staff for update;
 if not found or not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if not exists(select 1 from kiosko_private.staff_member_links where org_id=p_org and app_id=p_app and event_id=p_id) and exists(select 1 from kiosko_private.staff_profiles where org_id=p_org and app_id=p_app and site_id=p_site and staff_id=p_staff and present) then raise exception 'attendance_open' using errcode='22023';end if;
 insert into kiosko_private.staff_member_links(org_id,app_id,site_id,event_id,staff_id,member_id,actor) values(p_org,p_app,p_site,p_id,p_staff,p_member,auth.uid()) on conflict(org_id,app_id,event_id) do nothing;
 select * into r from kiosko_private.staff_member_links where org_id=p_org and app_id=p_app and event_id=p_id;
 if r.site_id<>p_site or r.staff_id<>p_staff or r.member_id<>p_member or r.actor<>auth.uid() then raise exception 'event_conflict' using errcode='23505';end if;
 return to_jsonb(r);
end $body$;

-- D: revocation is a durable event; historical attendance and original link are preserved.
create table kiosko_private.staff_link_revocations(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,link_id uuid not null,actor uuid not null references auth.users(id),created_at timestamptz not null default clock_timestamp(),
 primary key(org_id,app_id,event_id),unique(org_id,app_id,link_id),foreign key(org_id,app_id,link_id) references kiosko_private.staff_member_links(org_id,app_id,event_id));
alter table kiosko_private.staff_link_revocations enable row level security;
revoke all on kiosko_private.staff_link_revocations from public,anon,authenticated;
create function kiosko_private.revoke_staff_link(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_link uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare l kiosko_private.staff_member_links%rowtype;r kiosko_private.staff_link_revocations%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_link is null then raise exception 'invalid_link' using errcode='22023';end if;
 select * into l from kiosko_private.staff_member_links where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_link;
 if not found then raise exception 'scope_denied' using errcode='42501';end if;
 perform 1 from kiosko_private.staff_profiles where org_id=p_org and app_id=p_app and site_id=p_site and staff_id=l.staff_id for update;
 if not found or not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 insert into kiosko_private.staff_link_revocations(org_id,app_id,site_id,event_id,link_id,actor) values(p_org,p_app,p_site,p_id,p_link,auth.uid()) on conflict(org_id,app_id,event_id) do nothing;
 select * into r from kiosko_private.staff_link_revocations where org_id=p_org and app_id=p_app and event_id=p_id;
 if r.site_id<>p_site or r.link_id<>p_link or r.actor<>auth.uid() then raise exception 'event_conflict' using errcode='23505';end if;
 update kiosko_private.staff_member_links set active=false where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_link;
 return to_jsonb(r)||jsonb_build_object('status','revoked');
end $body$;
revoke all on function kiosko_private.revoke_staff_link(uuid,uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function kiosko_private.revoke_staff_link(uuid,uuid,uuid,uuid,uuid) to authenticated;
create function kiosko_private.self_attendance_scope(p_org uuid,p_app uuid,p_site uuid,p_staff uuid) returns boolean language sql stable security definer set search_path=pg_catalog as $body$
select kiosko_private.authorized(p_org,p_app,p_site,false) and exists(select 1 from kiosko_private.staff_member_links l join famille_core.memberships m on (m.id,m.app_id,m.organization_id)=(l.member_id,l.app_id,l.org_id) where l.org_id=p_org and l.app_id=p_app and l.site_id=p_site and l.staff_id=p_staff and l.active and m.user_id=auth.uid() and m.status='active' and not exists(select 1 from kiosko_private.staff_link_revocations r where r.org_id=l.org_id and r.app_id=l.app_id and r.site_id=l.site_id and r.link_id=l.event_id))
$body$;
revoke all on function kiosko_private.self_attendance_scope(uuid,uuid,uuid,uuid),kiosko_private.link_staff_member(uuid,uuid,uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function kiosko_private.link_staff_member(uuid,uuid,uuid,uuid,uuid,uuid) to authenticated;
create function kiosko_private.post_attendance(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_staff uuid,p_kind text,p_version bigint) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare s kiosko_private.staff_profiles%rowtype;e kiosko_private.attendance_events%rowtype;
begin
 if not (kiosko_private.owner_scope(p_org,p_app,p_site) or kiosko_private.self_attendance_scope(p_org,p_app,p_site,p_staff)) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_staff is null or p_kind is null or p_kind not in ('in','out') or p_version is null or p_version not between 0 and 9007199254740990 then raise exception 'invalid_attendance' using errcode='22023';end if;
 select * into s from kiosko_private.staff_profiles where org_id=p_org and app_id=p_app and site_id=p_site and staff_id=p_staff for update;
 if not found then raise exception 'staff_not_found' using errcode='P0002';end if;
 if not (kiosko_private.owner_scope(p_org,p_app,p_site) or kiosko_private.self_attendance_scope(p_org,p_app,p_site,p_staff)) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into e from kiosko_private.attendance_events where org_id=p_org and app_id=p_app and event_id=p_id;
 if found then if e.actor<>auth.uid() or e.site_id<>p_site or e.staff_id<>p_staff or e.kind<>p_kind or e.expected_version<>p_version then raise exception 'event_conflict' using errcode='23505';end if;return to_jsonb(e);end if;
 if s.version<>p_version then raise exception 'version_conflict' using errcode='40001';end if;
 if s.present=(p_kind='in') then raise exception 'attendance_sequence' using errcode='22023';end if;
 update kiosko_private.staff_profiles set present=(p_kind='in'),version=p_version+1 where org_id=p_org and app_id=p_app and site_id=p_site and staff_id=p_staff;
 insert into kiosko_private.attendance_events(org_id,app_id,site_id,event_id,staff_id,actor,kind,expected_version,result_version) values(p_org,p_app,p_site,p_id,p_staff,auth.uid(),p_kind,p_version,p_version+1) returning * into e;return to_jsonb(e);
end;
$body$;
create function kiosko_private.post_self_attendance(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_staff uuid,p_kind text,p_version bigint) returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
begin
 if not kiosko_private.self_attendance_scope(p_org,p_app,p_site,p_staff) then raise exception 'scope_denied' using errcode='42501';end if;
 return kiosko_private.post_attendance(p_org,p_app,p_site,p_id,p_staff,p_kind,p_version);
end $body$;
revoke all on function kiosko_private.post_self_attendance(uuid,uuid,uuid,uuid,uuid,text,bigint) from public,anon,authenticated;
grant execute on function kiosko_private.post_self_attendance(uuid,uuid,uuid,uuid,uuid,text,bigint) to authenticated;
create function kiosko_private.declare_expense(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_amount bigint,p_reference text,p_category text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare e kiosko_private.expenses%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_amount is null or p_amount not between 1 and 9007199254740991 or p_reference is null or length(trim(p_reference)) not between 1 and 100 or p_category is null or p_category not in ('rent','utilities','staff','transport','other') then raise exception 'invalid_expense' using errcode='22023';end if;
 insert into kiosko_private.expenses(org_id,app_id,site_id,event_id,actor,amount,reference,category) values(p_org,p_app,p_site,p_id,auth.uid(),p_amount,trim(p_reference),p_category) on conflict(org_id,app_id,event_id) do nothing;
 select * into e from kiosko_private.expenses where org_id=p_org and app_id=p_app and event_id=p_id;
 if e.actor<>auth.uid() or e.site_id<>p_site or e.amount<>p_amount or e.reference<>trim(p_reference) or e.category<>p_category then raise exception 'event_conflict' using errcode='23505';end if;return to_jsonb(e);
end;
$body$;
create function kiosko_private.management_summary(p_org uuid,p_app uuid,p_site uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $body$
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'commerce',kiosko_private.commercial_summary(p_org,p_app,p_site),
 'declared_commissions_xaf',(select coalesce(sum(amount),0)::text from kiosko_private.commissions where org_id=p_org and app_id=p_app and site_id=p_site),
 'declared_expenses_xaf',(select coalesce(sum(amount),0)::text from kiosko_private.expenses where org_id=p_org and app_id=p_app and site_id=p_site),
 'outstanding_credit_xaf',(select coalesce(sum(outstanding),0)::text from kiosko_private.customers where org_id=p_org and app_id=p_app and site_id=p_site),
 'status','partial_unverified','profit_xaf',null,'reason','COGS_AND_SETTLEMENT_NOT_QUALIFIED');
end;
$body$;
revoke all on function kiosko_private.create_customer(uuid,uuid,uuid,uuid,text,bigint),kiosko_private.post_credit(uuid,uuid,uuid,uuid,uuid,text,bigint,text,bigint),kiosko_private.create_staff_profile(uuid,uuid,uuid,uuid,text),kiosko_private.post_attendance(uuid,uuid,uuid,uuid,uuid,text,bigint),kiosko_private.declare_expense(uuid,uuid,uuid,uuid,bigint,text,text),kiosko_private.management_summary(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function kiosko_private.create_customer(uuid,uuid,uuid,uuid,text,bigint),kiosko_private.post_credit(uuid,uuid,uuid,uuid,uuid,text,bigint,text,bigint),kiosko_private.create_staff_profile(uuid,uuid,uuid,uuid,text),kiosko_private.post_attendance(uuid,uuid,uuid,uuid,uuid,text,bigint),kiosko_private.declare_expense(uuid,uuid,uuid,uuid,bigint,text,text),kiosko_private.management_summary(uuid,uuid,uuid) to authenticated;
commit;
