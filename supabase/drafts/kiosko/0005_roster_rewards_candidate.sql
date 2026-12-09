-- Local candidate, after 0004. Reuses NAXA SERVICES roster and BOOTIK loyalty controls.
begin;
create table kiosko_private.planned_shifts(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,shift_id uuid not null,staff_id uuid not null,
 starts_at timestamptz not null,ends_at timestamptz not null,break_minutes integer not null check(break_minutes>=0),
 actor uuid not null references auth.users(id),status text not null default 'published' check(status in ('published','cancelled')),
 revision bigint not null default 1 check(revision>=1),cancelled_by uuid references auth.users(id),cancel_reason text,
 primary key(org_id,app_id,site_id,shift_id),
 foreign key(org_id,app_id,site_id,staff_id) references kiosko_private.staff_profiles(org_id,app_id,site_id,staff_id),
 check(ends_at>starts_at and ends_at-starts_at<=interval '24 hours' and break_minutes*interval '1 minute'<ends_at-starts_at),
 check((status='published' and cancelled_by is null and cancel_reason is null and revision=1) or (status='cancelled' and cancelled_by is not null and cancel_reason is not null and revision=2)));
create table kiosko_private.pay_preparations(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,staff_id uuid not null,
 kind text not null check(kind in ('advance','bonus','commercial_commission')),amount bigint not null check(amount between 1 and 9007199254740991),
 reference text not null check(length(reference) between 1 and 100),actor uuid not null references auth.users(id),
 reviewer uuid references auth.users(id),status text not null default 'prepared' check(status in ('prepared','approved')),
 created_at timestamptz not null default clock_timestamp(),reviewed_at timestamptz,
 primary key(org_id,app_id,event_id),unique(org_id,app_id,site_id,reference),
 foreign key(org_id,app_id,site_id,staff_id) references kiosko_private.staff_profiles(org_id,app_id,site_id,staff_id),
 check((status='prepared' and reviewer is null and reviewed_at is null) or (status='approved' and reviewer is not null and reviewer<>actor and reviewed_at is not null)));
create table kiosko_private.loyalty_rules(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,rule_id uuid not null,
 threshold_xaf bigint not null check(threshold_xaf between 1 and 9007199254740991),
 points_per_threshold integer not null check(points_per_threshold between 1 and 100000),
 expiry_days integer not null check(expiry_days between 1 and 3650),
 terms_version text not null check(length(terms_version) between 1 and 80),
 actor uuid not null references auth.users(id),
 primary key(org_id,app_id,site_id,rule_id),
 foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id));
create table kiosko_private.loyalty_consents(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,customer_id uuid not null,rule_id uuid not null,
 consent boolean not null,actor uuid not null references auth.users(id),recorded_at timestamptz not null default clock_timestamp(),
 primary key(org_id,app_id,event_id),
 foreign key(org_id,app_id,site_id,customer_id) references kiosko_private.customers(org_id,app_id,site_id,customer_id),
 foreign key(org_id,app_id,site_id,rule_id) references kiosko_private.loyalty_rules(org_id,app_id,site_id,rule_id));
alter table kiosko_private.planned_shifts enable row level security;
alter table kiosko_private.pay_preparations enable row level security;
alter table kiosko_private.loyalty_rules enable row level security;
alter table kiosko_private.loyalty_consents enable row level security;
revoke all on kiosko_private.planned_shifts,kiosko_private.pay_preparations,kiosko_private.loyalty_rules,kiosko_private.loyalty_consents from public,anon,authenticated;
create function kiosko_private.publish_shift(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_staff uuid,p_start timestamptz,p_end timestamptz,p_break integer) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.planned_shifts%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_staff is null or p_start is null or p_end is null or p_break is null or not isfinite(p_start) or not isfinite(p_end) or p_end<=p_start or p_end-p_start>interval '24 hours' or p_break not between 0 and 1439 or p_break*interval '1 minute'>=p_end-p_start then raise exception 'invalid_shift' using errcode='22023';end if;
 perform 1 from kiosko_private.staff_profiles where org_id=p_org and app_id=p_app and site_id=p_site and staff_id=p_staff for update;
 if not found then raise exception 'staff_not_found' using errcode='P0002';end if;
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into r from kiosko_private.planned_shifts where org_id=p_org and app_id=p_app and site_id=p_site and shift_id=p_id;
 if found then if r.actor<>auth.uid() or r.staff_id<>p_staff or r.starts_at<>p_start or r.ends_at<>p_end or r.break_minutes<>p_break then raise exception 'event_conflict' using errcode='23505';end if;return to_jsonb(r);end if;
 if exists(select 1 from kiosko_private.planned_shifts where org_id=p_org and app_id=p_app and site_id=p_site and staff_id=p_staff and status='published' and starts_at<p_end and ends_at>p_start) then raise exception 'shift_overlap' using errcode='22023';end if;
 insert into kiosko_private.planned_shifts(org_id,app_id,site_id,shift_id,staff_id,starts_at,ends_at,break_minutes,actor) values(p_org,p_app,p_site,p_id,p_staff,p_start,p_end,p_break,auth.uid()) returning * into r;
 return to_jsonb(r);
end;
$body$;
create function kiosko_private.cancel_shift(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_reason text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.planned_shifts%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_reason is null or length(trim(p_reason)) not between 3 and 500 then raise exception 'invalid_reason' using errcode='22023';end if;
 select * into r from kiosko_private.planned_shifts where org_id=p_org and app_id=p_app and site_id=p_site and shift_id=p_id for update;
 if not found then raise exception 'shift_not_found' using errcode='P0002';end if;
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if r.status='cancelled' then if r.cancelled_by<>auth.uid() or r.cancel_reason<>trim(p_reason) then raise exception 'event_conflict' using errcode='23505';end if;return to_jsonb(r);end if;
 update kiosko_private.planned_shifts set status='cancelled',revision=2,cancelled_by=auth.uid(),cancel_reason=trim(p_reason) where org_id=p_org and app_id=p_app and site_id=p_site and shift_id=p_id returning * into r;return to_jsonb(r);
end;
$body$;
create function kiosko_private.prepare_pay(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_staff uuid,p_kind text,p_amount bigint,p_ref text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.pay_preparations%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_staff is null or p_kind is null or p_kind not in ('advance','bonus','commercial_commission') or p_amount is null or p_amount not between 1 and 9007199254740991 or p_ref is null or length(trim(p_ref)) not between 1 and 100 then raise exception 'invalid_pay_preparation' using errcode='22023';end if;
 insert into kiosko_private.pay_preparations(org_id,app_id,site_id,event_id,staff_id,kind,amount,reference,actor) values(p_org,p_app,p_site,p_id,p_staff,p_kind,p_amount,trim(p_ref),auth.uid()) on conflict(org_id,app_id,event_id) do nothing;
 select * into r from kiosko_private.pay_preparations where org_id=p_org and app_id=p_app and event_id=p_id;
 if r.actor<>auth.uid() or r.site_id<>p_site or r.staff_id<>p_staff or r.kind<>p_kind or r.amount<>p_amount or r.reference<>trim(p_ref) then raise exception 'event_conflict' using errcode='23505';end if;return to_jsonb(r);
end;
$body$;
create function kiosko_private.approve_pay(p_org uuid,p_app uuid,p_site uuid,p_id uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.pay_preparations%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into r from kiosko_private.pay_preparations where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_id for update;
 if not found then raise exception 'pay_not_found' using errcode='P0002';end if;
 if not kiosko_private.owner_scope(p_org,p_app,p_site) or r.actor=auth.uid() then raise exception 'scope_denied' using errcode='42501';end if;
 if r.status='approved' then if r.reviewer<>auth.uid() then raise exception 'event_conflict' using errcode='23505';end if;return to_jsonb(r);end if;
 update kiosko_private.pay_preparations set status='approved',reviewer=auth.uid(),reviewed_at=clock_timestamp() where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_id returning * into r;return to_jsonb(r);
end;
$body$;
create function kiosko_private.define_loyalty(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_threshold bigint,p_points integer,p_expiry integer,p_terms text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.loyalty_rules%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_threshold is null or p_threshold not between 1 and 9007199254740991 or p_points is null or p_points not between 1 and 100000 or p_expiry is null or p_expiry not between 1 and 3650 or p_terms is null or length(trim(p_terms)) not between 1 and 80 then raise exception 'invalid_rule' using errcode='22023';end if;
 insert into kiosko_private.loyalty_rules(org_id,app_id,site_id,rule_id,threshold_xaf,points_per_threshold,expiry_days,terms_version,actor) values(p_org,p_app,p_site,p_id,p_threshold,p_points,p_expiry,trim(p_terms),auth.uid()) on conflict(org_id,app_id,site_id,rule_id) do nothing;
 select * into r from kiosko_private.loyalty_rules where org_id=p_org and app_id=p_app and site_id=p_site and rule_id=p_id;
 if r.actor<>auth.uid() or r.threshold_xaf<>p_threshold or r.points_per_threshold<>p_points or r.expiry_days<>p_expiry or r.terms_version<>trim(p_terms) then raise exception 'event_conflict' using errcode='23505';end if;
 return to_jsonb(r)||jsonb_build_object('status','candidate_no_award');
end;
$body$;
create function kiosko_private.record_loyalty_consent(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_customer uuid,p_rule uuid,p_consent boolean) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $body$
declare r kiosko_private.loyalty_consents%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_customer is null or p_rule is null or p_consent is null then raise exception 'invalid_consent' using errcode='22023';end if;
 perform 1 from kiosko_private.customers where org_id=p_org and app_id=p_app and site_id=p_site and customer_id=p_customer for update;
 if not found or not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 insert into kiosko_private.loyalty_consents(org_id,app_id,site_id,event_id,customer_id,rule_id,consent,actor) values(p_org,p_app,p_site,p_id,p_customer,p_rule,p_consent,auth.uid()) on conflict(org_id,app_id,event_id) do nothing;
 select * into r from kiosko_private.loyalty_consents where org_id=p_org and app_id=p_app and event_id=p_id;
 if r.actor<>auth.uid() or r.site_id<>p_site or r.customer_id<>p_customer or r.rule_id<>p_rule or r.consent<>p_consent then raise exception 'event_conflict' using errcode='23505';end if;
 return to_jsonb(r);
end;
$body$;
revoke all on function kiosko_private.publish_shift(uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,integer),kiosko_private.cancel_shift(uuid,uuid,uuid,uuid,text),kiosko_private.prepare_pay(uuid,uuid,uuid,uuid,uuid,text,bigint,text),kiosko_private.approve_pay(uuid,uuid,uuid,uuid),kiosko_private.define_loyalty(uuid,uuid,uuid,uuid,bigint,integer,integer,text),kiosko_private.record_loyalty_consent(uuid,uuid,uuid,uuid,uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function kiosko_private.publish_shift(uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,integer),kiosko_private.cancel_shift(uuid,uuid,uuid,uuid,text),kiosko_private.prepare_pay(uuid,uuid,uuid,uuid,uuid,text,bigint,text),kiosko_private.approve_pay(uuid,uuid,uuid,uuid),kiosko_private.define_loyalty(uuid,uuid,uuid,uuid,bigint,integer,integer,text),kiosko_private.record_loyalty_consent(uuid,uuid,uuid,uuid,uuid,uuid,boolean) to authenticated;
commit;
