-- Explicit commercial policy, opaque referral identifiers, verified sales and append-only reward reversal.
-- NAXA Services v5 referral principles adapted to ZIPPLE's confirmed receipts and optional CRM links.
begin;
create table public.zp_loyalty_policies(
 id uuid primary key default gen_random_uuid(),org_id uuid not null,site_id uuid not null,member_id uuid not null,version integer not null check(version>0),
 step_xaf int not null check(step_xaf>0),points_per_step int not null check(points_per_step between 0 and 10000),
 referrer_points int not null check(referrer_points between 0 and 1000000),new_customer_points int not null check(new_customer_points between 0 and 1000000),
 enabled boolean not null,reason text not null check(length(reason) between 5 and 500),created_at timestamptz not null default clock_timestamp(),
 unique(site_id,version),foreign key(site_id,org_id) references public.zp_sites(id,org_id),foreign key(member_id,org_id) references public.zp_members(id,org_id));
create table public.zp_loyalty_codes(
 id uuid primary key default gen_random_uuid(),org_id uuid not null,customer_id uuid not null,created_at timestamptz not null default now(),revoked_at timestamptz,
 foreign key(customer_id,org_id) references public.zp_customers(id,org_id));
create unique index zp_loyalty_one_active_code on public.zp_loyalty_codes(customer_id) where revoked_at is null;
create table public.zp_loyalty_referrals(
 org_id uuid not null,site_id uuid not null,referred_id uuid primary key,referrer_id uuid not null,code_id uuid not null references public.zp_loyalty_codes(id),member_id uuid not null,created_at timestamptz not null default clock_timestamp(),
 check(referred_id<>referrer_id),foreign key(site_id,org_id) references public.zp_sites(id,org_id),foreign key(referred_id,org_id) references public.zp_customers(id,org_id),foreign key(referrer_id,org_id) references public.zp_customers(id,org_id),foreign key(member_id,org_id) references public.zp_members(id,org_id));
create table public.zp_loyalty_awards(
 id uuid primary key default gen_random_uuid(),org_id uuid not null,site_id uuid not null,receipt_id uuid not null,beneficiary_id uuid not null,policy_id uuid not null references public.zp_loyalty_policies(id),
 kind text not null check(kind in ('purchase','referrer','referred')),points bigint not null check(points>0),created_at timestamptz not null default now(),
 unique(receipt_id,kind),foreign key(receipt_id,org_id,site_id) references public.zp_cash_receipts(id,org_id,site_id),foreign key(beneficiary_id,org_id) references public.zp_customers(id,org_id));
create table public.zp_loyalty_reversals(
 award_id uuid primary key references public.zp_loyalty_awards(id),reason text not null check(reason in ('refund','credit_note','return')),created_at timestamptz not null default now());
-- The customer card is a distinct, opaque identifier. It is never a login or a referral code.
alter table public.zp_customer_order_links alter column member_id drop not null;
alter table public.zp_customer_order_links add column guest_id uuid;
alter table public.zp_customer_order_links add foreign key(guest_id,org_id,site_id) references public.zp_guest_sessions(id,org_id,site_id);
alter table public.zp_customer_order_links add check((member_id is null)<>(guest_id is null));
alter table public.zp_loyalty_referrals alter column member_id drop not null;
alter table public.zp_loyalty_referrals add column guest_id uuid;
alter table public.zp_loyalty_referrals add foreign key(guest_id,org_id,site_id) references public.zp_guest_sessions(id,org_id,site_id);
alter table public.zp_loyalty_referrals add check((member_id is null)<>(guest_id is null));
create table public.zp_loyalty_cards(
 id uuid primary key default gen_random_uuid(),org_id uuid not null,customer_id uuid not null,member_id uuid not null,created_at timestamptz not null default clock_timestamp(),revoked_at timestamptz,
 foreign key(customer_id,org_id) references public.zp_customers(id,org_id),foreign key(member_id,org_id) references public.zp_members(id,org_id));
create unique index zp_loyalty_one_active_card on public.zp_loyalty_cards(customer_id) where revoked_at is null;
create table public.zp_loyalty_benefits(
 id uuid primary key default gen_random_uuid(),org_id uuid not null,site_id uuid not null,member_id uuid not null,label text not null check(length(label) between 1 and 120),
 points int not null check(points between 1 and 1000000),enabled boolean not null,reason text not null check(length(reason) between 5 and 500),created_at timestamptz not null default clock_timestamp(),
 foreign key(site_id,org_id) references public.zp_sites(id,org_id),foreign key(member_id,org_id) references public.zp_members(id,org_id));
create table public.zp_loyalty_redemptions(
 id uuid primary key default gen_random_uuid(),org_id uuid not null,site_id uuid not null,customer_id uuid not null,receipt_id uuid not null unique,benefit_id uuid not null references public.zp_loyalty_benefits(id),
 member_id uuid not null,points int not null check(points>0),proof text not null check(length(proof) between 5 and 500),created_at timestamptz not null default clock_timestamp(),
 foreign key(site_id,org_id) references public.zp_sites(id,org_id),foreign key(customer_id,org_id) references public.zp_customers(id,org_id),foreign key(receipt_id,org_id,site_id) references public.zp_cash_receipts(id,org_id,site_id),foreign key(member_id,org_id) references public.zp_members(id,org_id));
create table public.zp_loyalty_redemption_reviews(
 redemption_id uuid primary key references public.zp_loyalty_redemptions(id),reason text not null,created_at timestamptz not null default clock_timestamp());
create table public.zp_loyalty_redemption_restores(
 redemption_id uuid primary key references public.zp_loyalty_redemptions(id),member_id uuid not null references public.zp_members(id),reason text not null check(length(reason) between 5 and 500),created_at timestamptz not null default clock_timestamp());
do $g$ declare n text;begin foreach n in array array['zp_loyalty_cards','zp_loyalty_benefits','zp_loyalty_redemptions','zp_loyalty_redemption_reviews','zp_loyalty_redemption_restores','zp_loyalty_policies','zp_loyalty_codes','zp_loyalty_referrals','zp_loyalty_awards','zp_loyalty_reversals'] loop
 execute format('alter table public.%I enable row level security',n);execute format('revoke all on public.%I from public,anon,authenticated',n);execute format('grant select,insert on public.%I to service_role',n);end loop;end $g$;
grant update(revoked_at) on public.zp_loyalty_codes,public.zp_loyalty_cards to service_role;
create function public.zp_loyalty_eligible(p_receipt uuid) returns boolean language sql stable security invoker set search_path=pg_catalog,public as $f$
 select exists(select 1 from public.zp_cash_receipts r join public.zp_orders o on o.id=r.order_id where r.id=p_receipt and o.status='served' and r.amount_xaf>0
 and (r.method<>'credit' or exists(select 1 from public.zp_credit_sales s where s.receipt_id=r.id and s.balance_xaf=0 and s.paid_xaf=s.amount_xaf and s.credit_note_xaf=0 and s.refunded_xaf=0))
 and not exists(select 1 from public.zp_cash_outflows x where x.kind='refund' and x.source_id=r.id)
 and not exists(select 1 from public.zp_sale_returns x where x.receipt_id=r.id)
 and not exists(select 1 from public.zp_credit_notes n join public.zp_credit_sales s on s.id=n.sale_id where s.receipt_id=r.id));
$f$;
create function public.zp_loyalty_reverse() returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare receipt uuid;why text;begin
 if tg_table_name='zp_cash_outflows' then if new.kind<>'refund' then return new;end if;receipt:=new.source_id;why:='refund';
 elsif tg_table_name='zp_credit_notes' then select receipt_id into receipt from public.zp_credit_sales where id=new.sale_id;why:='credit_note';
 else receipt:=new.receipt_id;why:='return';end if;
 perform 1 from public.zp_organizations where id=new.org_id for update;
 insert into public.zp_loyalty_redemption_reviews(redemption_id,reason) select id,why from public.zp_loyalty_redemptions where receipt_id=receipt on conflict do nothing;
 insert into public.zp_loyalty_reversals(award_id,reason) select id,why from public.zp_loyalty_awards where receipt_id=receipt on conflict do nothing;return new;
end $f$;
create trigger zp_loyalty_refund_reverse after insert on public.zp_cash_outflows for each row execute function public.zp_loyalty_reverse();
create trigger zp_loyalty_credit_reverse after insert on public.zp_credit_notes for each row execute function public.zp_loyalty_reverse();
create trigger zp_loyalty_return_reverse after insert on public.zp_sale_returns for each row execute function public.zp_loyalty_reverse();
create function public.zp_loyalty_snapshot(p_access text,p_site uuid) returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;begin m:=public.zp_erp_actor(p_access,p_site);
 return jsonb_build_object('can_configure',m.role_code='promoteur',
 'policy',(select to_jsonb(p) from public.zp_loyalty_policies p where p.org_id=m.org_id and p.site_id=p_site order by p.version desc limit 1),
 'customers',coalesce((select jsonb_agg(to_jsonb(x) order by x.label) from (select c.id,c.display_name label,(select id from public.zp_loyalty_cards k where k.customer_id=c.id and k.revoked_at is null) card,(select id from public.zp_loyalty_codes k where k.customer_id=c.id and k.revoked_at is null) code,coalesce((select sum(a.points) from public.zp_loyalty_awards a where a.beneficiary_id=c.id and a.org_id=m.org_id and not exists(select 1 from public.zp_loyalty_reversals z where z.award_id=a.id)),0)::text earned_points,(coalesce((select sum(a.points) from public.zp_loyalty_awards a where a.beneficiary_id=c.id and a.org_id=m.org_id and not exists(select 1 from public.zp_loyalty_reversals z where z.award_id=a.id)),0)-coalesce((select sum(r.points) from public.zp_loyalty_redemptions r where r.customer_id=c.id and r.org_id=m.org_id and not exists(select 1 from public.zp_loyalty_redemption_restores z where z.redemption_id=r.id)),0))::text points from public.zp_customers c where c.org_id=m.org_id order by c.display_name limit 300)x),'[]'),
 'receipts',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select r.id,r.amount_xaf,r.created_at,c.display_name label from public.zp_cash_receipts r join public.zp_customer_order_links l on l.order_id=r.order_id join public.zp_customers c on c.id=l.customer_id where r.org_id=m.org_id and r.site_id=p_site and public.zp_loyalty_eligible(r.id) and not exists(select 1 from public.zp_loyalty_awards a where a.receipt_id=r.id) order by r.created_at desc limit 200)x),'[]'),
 'referrals',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select q.referred_id id,q.created_at,c.display_name label,p.display_name referrer,exists(select 1 from public.zp_loyalty_awards a join public.zp_customer_order_links l on l.order_id=(select order_id from public.zp_cash_receipts where id=a.receipt_id) where a.org_id=m.org_id and l.customer_id=q.referred_id and a.kind in ('referrer','referred') and not exists(select 1 from public.zp_loyalty_reversals z where z.award_id=a.id)) qualified from public.zp_loyalty_referrals q join public.zp_customers c on c.id=q.referred_id join public.zp_customers p on p.id=q.referrer_id where q.org_id=m.org_id order by q.created_at desc limit 200)x),'[]'),
 'benefits',coalesce((select jsonb_agg(to_jsonb(q) order by q.label) from (select distinct on (label) id,label,points,enabled from public.zp_loyalty_benefits where org_id=m.org_id and site_id=p_site order by label,created_at desc,id desc limit 200)q),'[]'),
 'redeemable_receipts',coalesce((select jsonb_agg(to_jsonb(q) order by q.created_at desc) from (select r.id,r.amount_xaf,r.created_at,l.customer_id,c.display_name label from public.zp_cash_receipts r join public.zp_customer_order_links l on l.order_id=r.order_id join public.zp_customers c on c.id=l.customer_id where r.org_id=m.org_id and r.site_id=p_site and public.zp_loyalty_eligible(r.id) and not exists(select 1 from public.zp_loyalty_redemptions z where z.receipt_id=r.id) order by r.created_at desc limit 200)q),'[]'),
 'redemptions',coalesce((select jsonb_agg(to_jsonb(q) order by q.created_at desc) from (select z.id,z.points,z.created_at,c.display_name label,b.label benefit,z.proof,v.reason review_reason,y.reason restore_reason from public.zp_loyalty_redemptions z join public.zp_customers c on c.id=z.customer_id join public.zp_loyalty_benefits b on b.id=z.benefit_id left join public.zp_loyalty_redemption_reviews v on v.redemption_id=z.id left join public.zp_loyalty_redemption_restores y on y.redemption_id=z.id where z.org_id=m.org_id and z.site_id=p_site order by z.created_at desc limit 200)q),'[]'),
 'awards',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select a.id,a.kind,a.points::text points,a.created_at,c.display_name label,z.reason reversal from public.zp_loyalty_awards a join public.zp_customers c on c.id=a.beneficiary_id left join public.zp_loyalty_reversals z on z.award_id=a.id where a.org_id=m.org_id and a.site_id=p_site order by a.created_at desc limit 200)x),'[]'));
end $f$;
create function public.zp_loyalty_write(p_access text,p_site uuid,p_action text,p_request uuid,p_payload jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;old public.zp_workspace_requests;pol public.zp_loyalty_policies;code public.zp_loyalty_codes;ref public.zp_loyalty_referrals;r public.zp_cash_receipts;cid uuid;rid uuid;first_receipt uuid;v int;step int;pts int;bonus int;newpts int;why text;enabled boolean;outcome jsonb;earned bigint;benefit public.zp_loyalty_benefits;redemption public.zp_loyalty_redemptions;label_text text;available bigint;historical bigint;spent bigint;begin
 m:=public.zp_erp_actor(p_access,p_site);
 if p_request is null or p_payload is null or jsonb_typeof(p_payload)<>'object' or length(p_payload::text)>4000 then raise exception 'INVALID_INPUT';end if;
 perform 1 from public.zp_site_modes where site_id=p_site and org_id=m.org_id for update;
 perform 1 from public.zp_organizations where id=m.org_id for update;
 select * into old from public.zp_workspace_requests where member_id=m.id and request_id=p_request;
 if old.request_id is not null then if (old.site_id,old.action,old.payload) is distinct from (p_site,'loyalty:'||p_action,p_payload) then raise exception 'IDEMPOTENCY_CONFLICT';end if;return old.outcome;end if;
 select * into pol from public.zp_loyalty_policies where org_id=m.org_id and site_id=p_site order by version desc limit 1;
 if p_action='configure' then
 if m.role_code<>'promoteur' then raise exception 'DENIED';end if;
 v:=(p_payload->>'expected_version')::int;step:=(p_payload->>'step_xaf')::int;pts:=(p_payload->>'points_per_step')::int;bonus:=(p_payload->>'referrer_points')::int;newpts:=(p_payload->>'new_customer_points')::int;why:=trim(coalesce(p_payload->>'reason',''));enabled:=(p_payload->>'enabled')::boolean;
 if v is distinct from coalesce(pol.version,0) then raise exception 'STALE_LOYALTY_POLICY';end if;
 if step is null or step<1 or pts is null or pts not between 0 and 10000 or bonus is null or bonus not between 0 and 1000000 or newpts is null or newpts not between 0 and 1000000 or enabled is null or length(why) not between 5 and 500 then raise exception 'INVALID_INPUT';end if;
 insert into public.zp_loyalty_policies(org_id,site_id,member_id,version,step_xaf,points_per_step,referrer_points,new_customer_points,enabled,reason) values(m.org_id,p_site,m.id,v+1,step,pts,bonus,newpts,enabled,why) returning id into rid;
 elsif p_action='benefit_configure' then
 if m.role_code<>'promoteur' then raise exception 'DENIED';end if;
 label_text:=trim(coalesce(p_payload->>'label',''));pts:=(p_payload->>'points')::int;enabled:=(p_payload->>'enabled')::boolean;why:=trim(coalesce(p_payload->>'reason',''));
 if length(label_text) not between 1 and 120 or pts is null or pts not between 1 and 1000000 or enabled is null or length(why) not between 5 and 500 then raise exception 'INVALID_INPUT';end if;
 insert into public.zp_loyalty_benefits(org_id,site_id,member_id,label,points,enabled,reason) values(m.org_id,p_site,m.id,label_text,pts,enabled,why) returning id into rid;
 elsif p_action='redeem' then
 if pol.enabled is distinct from true then raise exception 'LOYALTY_DISABLED';end if;
 select * into benefit from public.zp_loyalty_benefits where id=(p_payload->>'benefit_id')::uuid and org_id=m.org_id and site_id=p_site;
 if benefit.id is null or not benefit.enabled or benefit.id is distinct from (select id from public.zp_loyalty_benefits z where z.org_id=m.org_id and z.site_id=p_site and z.label=benefit.label order by z.created_at desc,z.id desc limit 1) then raise exception 'STALE_LOYALTY_BENEFIT';end if;
 select * into r from public.zp_cash_receipts where id=(p_payload->>'receipt_id')::uuid and org_id=m.org_id and site_id=p_site;
 if r.id is null or not public.zp_loyalty_eligible(r.id) then raise exception 'DENIED';end if;
 select customer_id into cid from public.zp_customer_order_links where order_id=r.order_id and org_id=m.org_id and site_id=p_site;
 if cid is null then raise exception 'DENIED';end if;
 if exists(select 1 from public.zp_loyalty_redemptions z where z.receipt_id=r.id) then raise exception 'REWARD_ALREADY_USED';end if;
 why:=trim(coalesce(p_payload->>'proof',''));if length(why) not between 5 and 500 then raise exception 'INVALID_INPUT';end if;
 select coalesce(sum(a.points),0),coalesce(sum(a.points) filter(where a.created_at<r.created_at),0) into available,historical from public.zp_loyalty_awards a where a.org_id=m.org_id and a.beneficiary_id=cid and not exists(select 1 from public.zp_loyalty_reversals z where z.award_id=a.id);
 select coalesce(sum(z.points),0) into spent from public.zp_loyalty_redemptions z where z.org_id=m.org_id and z.customer_id=cid and not exists(select 1 from public.zp_loyalty_redemption_restores v where v.redemption_id=z.id);
 if least(available,historical)-spent<benefit.points then raise exception 'INSUFFICIENT_LOYALTY_POINTS';end if;
 insert into public.zp_loyalty_redemptions(org_id,site_id,customer_id,receipt_id,benefit_id,member_id,points,proof) values(m.org_id,p_site,cid,r.id,benefit.id,m.id,benefit.points,why) returning id into rid;
 elsif p_action='restore' then
 if m.role_code<>'promoteur' then raise exception 'DENIED';end if;
 select * into redemption from public.zp_loyalty_redemptions where id=(p_payload->>'redemption_id')::uuid and org_id=m.org_id and site_id=p_site;
 why:=trim(coalesce(p_payload->>'reason',''));
 if redemption.id is null or length(why) not between 5 and 500 or not exists(select 1 from public.zp_loyalty_redemption_reviews v where v.redemption_id=redemption.id) then raise exception 'DENIED';end if;
 if exists(select 1 from public.zp_loyalty_redemption_restores v where v.redemption_id=redemption.id) then raise exception 'INVALID_TRANSITION';end if;
 insert into public.zp_loyalty_redemption_restores(redemption_id,member_id,reason) values(redemption.id,m.id,why);rid:=redemption.id;
 elsif p_action in ('issue_card','revoke_card') then
 cid:=(p_payload->>'customer_id')::uuid;
 if not exists(select 1 from public.zp_customers where id=cid and org_id=m.org_id) then raise exception 'DENIED';end if;
 if p_action='issue_card' then
 select id into rid from public.zp_loyalty_cards where customer_id=cid and revoked_at is null;
 if rid is null then insert into public.zp_loyalty_cards(org_id,customer_id,member_id) values(m.org_id,cid,m.id) returning id into rid;end if;
 else
 if m.role_code<>'promoteur' then raise exception 'DENIED';end if;
 update public.zp_loyalty_cards set revoked_at=clock_timestamp() where customer_id=cid and revoked_at is null returning id into rid;
 end if;
 elsif p_action in ('issue_code','revoke_code','apply_code') then
 cid:=(p_payload->>'customer_id')::uuid;if not exists(select 1 from public.zp_customers where id=cid and org_id=m.org_id) then raise exception 'DENIED';end if;
 if p_action='issue_code' then
 select id into rid from public.zp_loyalty_codes where customer_id=cid and revoked_at is null;
 if rid is null then insert into public.zp_loyalty_codes(org_id,customer_id) values(m.org_id,cid) returning id into rid;end if;
 elsif p_action='revoke_code' then
 if m.role_code<>'promoteur' then raise exception 'DENIED';end if;
 update public.zp_loyalty_codes set revoked_at=now() where customer_id=cid and revoked_at is null returning id into rid;
 else
 if pol.enabled is distinct from true then raise exception 'LOYALTY_DISABLED';end if;
 select * into code from public.zp_loyalty_codes where id=(p_payload->>'code')::uuid and org_id=m.org_id and revoked_at is null;
 if code.id is null or code.customer_id=cid then raise exception 'INVALID_REFERRAL';end if;
 if exists(select 1 from public.zp_loyalty_referrals where referred_id=cid) or exists(select 1 from public.zp_customer_order_links l join public.zp_cash_receipts r0 on r0.order_id=l.order_id where l.customer_id=cid and public.zp_loyalty_eligible(r0.id)) then raise exception 'INVALID_REFERRAL';end if;
 if exists(with recursive ancestors(id) as (select code.customer_id union select x.referrer_id from public.zp_loyalty_referrals x join ancestors a on a.id=x.referred_id where x.org_id=m.org_id) select 1 from ancestors where id=cid) then raise exception 'INVALID_REFERRAL';end if;
 insert into public.zp_loyalty_referrals(org_id,site_id,referred_id,referrer_id,code_id,member_id) values(m.org_id,p_site,cid,code.customer_id,code.id,m.id);rid:=cid;
 end if;
 elsif p_action='claim_receipt' then
 select * into r from public.zp_cash_receipts where id=(p_payload->>'receipt_id')::uuid and org_id=m.org_id and site_id=p_site;if r.id is null then raise exception 'DENIED';end if;
 select customer_id into cid from public.zp_customer_order_links where order_id=r.order_id and org_id=m.org_id and site_id=p_site;
 if cid is null or not public.zp_loyalty_eligible(r.id) then raise exception 'INVALID_REFERRAL';end if;
 select * into pol from public.zp_loyalty_policies where org_id=m.org_id and site_id=p_site and created_at<=r.created_at order by version desc limit 1;
 if pol.enabled is distinct from true then raise exception 'LOYALTY_DISABLED';end if;
 earned:=(r.amount_xaf::bigint/pol.step_xaf::bigint)*pol.points_per_step::bigint;
 if earned>0 then insert into public.zp_loyalty_awards(org_id,site_id,receipt_id,beneficiary_id,policy_id,kind,points) values(m.org_id,p_site,r.id,cid,pol.id,'purchase',earned) on conflict(receipt_id,kind) do nothing;end if;
 select r0.id into first_receipt from public.zp_cash_receipts r0 join public.zp_customer_order_links l on l.order_id=r0.order_id where l.org_id=m.org_id and l.customer_id=cid and public.zp_loyalty_eligible(r0.id) order by r0.created_at,r0.id limit 1;
 select * into ref from public.zp_loyalty_referrals where referred_id=cid and org_id=m.org_id and created_at<=r.created_at;
 if ref.referred_id is not null and first_receipt=r.id and not exists(select 1 from public.zp_loyalty_awards a join public.zp_customer_order_links l on l.order_id=(select order_id from public.zp_cash_receipts where id=a.receipt_id) where l.customer_id=cid and a.org_id=m.org_id and a.kind in ('referrer','referred') and a.receipt_id<>r.id) then
 if pol.referrer_points>0 then insert into public.zp_loyalty_awards(org_id,site_id,receipt_id,beneficiary_id,policy_id,kind,points) values(m.org_id,p_site,r.id,ref.referrer_id,pol.id,'referrer',pol.referrer_points) on conflict(receipt_id,kind) do nothing;end if;
 if pol.new_customer_points>0 then insert into public.zp_loyalty_awards(org_id,site_id,receipt_id,beneficiary_id,policy_id,kind,points) values(m.org_id,p_site,r.id,cid,pol.id,'referred',pol.new_customer_points) on conflict(receipt_id,kind) do nothing;end if;
 end if;rid:=r.id;
 else raise exception 'INVALID_INPUT';end if;
 outcome:=jsonb_build_object('id',rid,'confirmed',true);
 insert into public.zp_workspace_requests(member_id,org_id,site_id,request_id,action,payload,outcome) values(m.id,m.org_id,p_site,p_request,'loyalty:'||p_action,p_payload,outcome);return outcome;
end $f$;
create function public.zp_guest_loyalty_guard(p_guest_hash text) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare g public.zp_guest_sessions;begin
 select x.* into g from public.zp_guest_sessions x join public.zp_table_sessions t on t.id=x.table_session_id join public.zp_sites s on s.id=x.site_id join public.zp_organizations o on o.id=x.org_id where x.token_hash=p_guest_hash and x.expires_at>now() and t.closed_at is null and s.active and o.active;
 if g.id is null or public.zp_operational_plan(g.org_id) is null then return false;end if;
 return public.zp_rate_limit('zipple:guest-loyalty:'||g.id::text);
end $f$;
create function public.zp_guest_loyalty_attach(p_guest_hash text,p_order uuid,p_card uuid,p_referral uuid) returns boolean language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare g public.zp_guest_sessions;o public.zp_orders;card public.zp_loyalty_cards;code public.zp_loyalty_codes;old uuid;existing public.zp_loyalty_referrals;begin
 select x.* into g from public.zp_guest_sessions x join public.zp_table_sessions t on t.id=x.table_session_id join public.zp_sites s on s.id=x.site_id join public.zp_organizations z on z.id=x.org_id where x.token_hash=p_guest_hash and x.expires_at>now() and t.closed_at is null and s.active and z.active;
 if g.id is null or public.zp_operational_plan(g.org_id) is null then raise exception 'DENIED';end if;
 perform 1 from public.zp_site_modes where site_id=g.site_id and org_id=g.org_id for update;
 perform 1 from public.zp_organizations where id=g.org_id for update;
 select * into o from public.zp_orders where id=p_order and guest_id=g.id and org_id=g.org_id and site_id=g.site_id and table_session_id=g.table_session_id and status<>'cancelled' for update;
 if o.id is null or not exists(select 1 from public.zp_table_sessions where id=g.table_session_id and closed_at is null) then raise exception 'DENIED';end if;
 select * into card from public.zp_loyalty_cards where id=p_card and org_id=g.org_id and revoked_at is null;
 if card.id is null or not coalesce((select enabled from public.zp_loyalty_policies where org_id=g.org_id and site_id=g.site_id order by version desc limit 1),false) then raise exception 'DENIED';end if;
 select customer_id into old from public.zp_customer_order_links where order_id=o.id;
 if old is not null and old<>card.customer_id then raise exception 'DENIED';end if;
 if exists(select 1 from public.zp_cash_receipts where order_id=o.id) then
 if old=card.customer_id and p_referral is null then return true;end if;raise exception 'DENIED';end if;
 if p_referral is not null then
 select * into code from public.zp_loyalty_codes where id=p_referral and org_id=g.org_id and revoked_at is null;
 if code.id is null or code.customer_id=card.customer_id then raise exception 'DENIED';end if;
 select * into existing from public.zp_loyalty_referrals where referred_id=card.customer_id and org_id=g.org_id;
 if existing.referred_id is not null and existing.code_id<>code.id then raise exception 'DENIED';end if;
 if existing.referred_id is null then
 if exists(select 1 from public.zp_customer_order_links l join public.zp_cash_receipts r on r.order_id=l.order_id where l.customer_id=card.customer_id and public.zp_loyalty_eligible(r.id)) then raise exception 'DENIED';end if;
 if exists(with recursive ancestors(id) as (select code.customer_id union select x.referrer_id from public.zp_loyalty_referrals x join ancestors a on a.id=x.referred_id where x.org_id=g.org_id) select 1 from ancestors where id=card.customer_id) then raise exception 'DENIED';end if;
 insert into public.zp_loyalty_referrals(org_id,site_id,referred_id,referrer_id,code_id,guest_id) values(g.org_id,g.site_id,card.customer_id,code.customer_id,code.id,g.id);
 end if;end if;
 if old is null then insert into public.zp_customer_order_links(order_id,org_id,site_id,customer_id,guest_id) values(o.id,g.org_id,g.site_id,card.customer_id,g.id);end if;
 return true;
end $f$;
revoke all on function public.zp_guest_loyalty_guard(text),public.zp_guest_loyalty_attach(text,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.zp_guest_loyalty_guard(text),public.zp_guest_loyalty_attach(text,uuid,uuid,uuid) to service_role;
-- Operational delivery preparation. No channel activation before a verified payment and fee contract.
create table public.zp_delivery_zones(
 id uuid primary key default gen_random_uuid(),org_id uuid not null,site_id uuid not null,member_id uuid not null,label text not null check(length(label) between 1 and 120),
 instructions text not null check(length(instructions) between 1 and 500),fee_xaf int not null check(fee_xaf>=0),active boolean not null default true,created_at timestamptz not null default now(),
 unique(site_id,label),foreign key(site_id,org_id) references public.zp_sites(id,org_id),foreign key(member_id,org_id) references public.zp_members(id,org_id));
create table public.zp_delivery_couriers(
 org_id uuid not null,site_id uuid not null,member_id uuid not null,configured_by uuid not null,active boolean not null default true,updated_at timestamptz not null default now(),
 primary key(site_id,member_id),foreign key(site_id,org_id) references public.zp_sites(id,org_id),foreign key(member_id,org_id) references public.zp_members(id,org_id),foreign key(configured_by,org_id) references public.zp_members(id,org_id));
create table public.zp_partner_link_requests(
 id uuid primary key default gen_random_uuid(),org_id uuid not null,site_id uuid not null,member_id uuid not null,
 partner text not null check(partner in ('naxa_security','naxa_hotel','grillad')),external_reference text not null check(length(external_reference) between 4 and 160),reason text not null check(length(reason) between 5 and 500),
 state text not null default 'requested' check(state in ('requested','cancelled')),created_at timestamptz not null default now(),
 foreign key(site_id,org_id) references public.zp_sites(id,org_id),foreign key(member_id,org_id) references public.zp_members(id,org_id));
create unique index zp_partner_one_pending on public.zp_partner_link_requests(site_id,partner) where state='requested';
do $g$ declare n text;begin foreach n in array array['zp_delivery_zones','zp_delivery_couriers','zp_partner_link_requests'] loop execute format('alter table public.%I enable row level security',n);execute format('revoke all on public.%I from public,anon,authenticated',n);execute format('grant select,insert,update on public.%I to service_role',n);end loop;end $g$;
-- Internal delivery rehearsal only: no public ordering, customer location, actual dispatch or payment.
create table public.zp_delivery_missions(
 id uuid primary key default gen_random_uuid(),org_id uuid not null,site_id uuid not null,zone_id uuid not null references public.zp_delivery_zones(id),created_by uuid not null,courier_id uuid,
 location_lat numeric(6,3),location_lng numeric(6,3),location_at timestamptz,check((location_lat is null)=(location_lng is null) and (location_lat is null)=(location_at is null)),check(location_lat between -90 and 90),check(location_lng between -180 and 180),
 incident_code text check(incident_code in ('client_absent','client_injoignable','adresse_introuvable','incident_route','commande_endommagee','autre')),incident_at timestamptz,incident_resolved_at timestamptz,
 check((incident_code is null)=(incident_at is null)),check(incident_resolved_at is null or incident_at is not null),
 order_id uuid unique,foreign key(order_id,org_id,site_id) references public.zp_orders(id,org_id,site_id),cash_declared_at timestamptz,cash_declared_xaf bigint,check((cash_declared_at is null)=(cash_declared_xaf is null)),check(cash_declared_xaf is null or (order_id is not null and cash_declared_xaf=subtotal_xaf)),check(order_id is null or fee_xaf=0),
 reference text not null check(reference~'^[A-Za-z0-9_-]{4,80}$'),zone_label text not null,subtotal_xaf bigint not null check(subtotal_xaf between 1 and 2147483647),fee_xaf int not null check(fee_xaf>=0),total_xaf bigint generated always as (subtotal_xaf+fee_xaf) stored check(total_xaf<=2147483647),
 state text not null default 'draft' check(state in ('draft','preparing','ready','assigned','accepted','picked_up','en_route','handed_over','closed','cancelled')),created_at timestamptz not null default clock_timestamp(),updated_at timestamptz not null default clock_timestamp(),
 unique(site_id,reference),unique(id,org_id,site_id),foreign key(site_id,org_id) references public.zp_sites(id,org_id),foreign key(created_by,org_id) references public.zp_members(id,org_id),foreign key(courier_id,org_id) references public.zp_members(id,org_id));
create table public.zp_delivery_mission_events(
 id uuid primary key default gen_random_uuid(),mission_id uuid not null,org_id uuid not null,site_id uuid not null,actor_id uuid not null,
 event text not null,from_state text,to_state text not null,courier_id uuid,reason text not null default '',created_at timestamptz not null default clock_timestamp(),
 foreign key(mission_id,org_id,site_id) references public.zp_delivery_missions(id,org_id,site_id),foreign key(actor_id,org_id) references public.zp_members(id,org_id));
-- NAXA 20261106170000_livreur_stock_preparation_gate: publish offers only when ready.
-- ZIPPLE rehearsal boundary remains explicit until actual order/stock preparation is wired.
create table public.zp_delivery_mission_offers(
 mission_id uuid not null,org_id uuid not null,site_id uuid not null,courier_id uuid not null,
 state text not null default 'offered' check(state in ('offered','accepted','withdrawn')),
 created_at timestamptz not null default clock_timestamp(),decided_at timestamptz,
 primary key(mission_id,courier_id),
 foreign key(mission_id,org_id,site_id) references public.zp_delivery_missions(id,org_id,site_id),
 foreign key(courier_id,org_id) references public.zp_members(id,org_id),
 check((state='offered')=(decided_at is null)));
create unique index zp_delivery_mission_offer_winner on public.zp_delivery_mission_offers(mission_id) where state='accepted';
alter table public.zp_delivery_mission_offers enable row level security;
revoke all on public.zp_delivery_mission_offers from public,anon,authenticated;
grant select,insert,update on public.zp_delivery_mission_offers to service_role;
alter table public.zp_delivery_missions enable row level security;alter table public.zp_delivery_mission_events enable row level security;
revoke all on public.zp_delivery_missions,public.zp_delivery_mission_events from public,anon,authenticated;
grant select,insert,update on public.zp_delivery_missions to service_role;
grant select,insert on public.zp_delivery_mission_events to service_role;
-- Isolated public delivery request pilot. No confirmed commercial order, stock reservation or payment.
alter table public.zp_delivery_zones add column centre_lat double precision check(centre_lat between -90 and 90),add column centre_lng double precision check(centre_lng between -180 and 180),add column radius_m int check(radius_m between 100 and 20000),add column public_qr_hash text unique check(public_qr_hash~'^[0-9a-f]{64}$'),add check(public_qr_hash is null or (centre_lat is not null and centre_lng is not null and radius_m is not null));
create table public.zp_delivery_public_sessions(
 id uuid primary key default gen_random_uuid(),zone_id uuid not null references public.zp_delivery_zones(id),org_id uuid not null,site_id uuid not null,token_hash text not null unique check(token_hash~'^[0-9a-f]{64}$'),qr_hash text not null,created_at timestamptz not null default clock_timestamp(),expires_at timestamptz not null,foreign key(site_id,org_id) references public.zp_sites(id,org_id));
create index zp_delivery_public_sessions_zone_time on public.zp_delivery_public_sessions(zone_id,created_at);
create table public.zp_delivery_public_requests(
 id uuid primary key default gen_random_uuid(),session_id uuid not null references public.zp_delivery_public_sessions(id),org_id uuid not null,site_id uuid not null,zone_id uuid not null references public.zp_delivery_zones(id),request_id uuid not null,body jsonb not null,requested_lines jsonb not null check(jsonb_typeof(requested_lines)='array'),commercial_lines jsonb not null,subtotal_xaf bigint not null check(subtotal_xaf>0),fee_xaf int not null check(fee_xaf>=0),total_xaf bigint generated always as (subtotal_xaf+fee_xaf) stored check(total_xaf<=2147483647),location_method text not null check(location_method in ('gps','manual')),created_at timestamptz not null default clock_timestamp(),expires_at timestamptz not null,mission_id uuid unique,received_at timestamptz,signature_sha256 text check(signature_sha256~'^[0-9a-f]{64}$'),signature_strokes jsonb,check((signature_sha256 is null)=(signature_strokes is null)),check(signature_sha256 is null or received_at is not null),declined_at timestamptz,declined_by uuid,decline_reason text check(decline_reason in ('unavailable','capacity','other')),check((declined_at is null)=(declined_by is null) and (declined_at is null)=(decline_reason is null)),check(declined_at is null or mission_id is null),foreign key(declined_by,org_id) references public.zp_members(id,org_id),
 unique(session_id,request_id),foreign key(site_id,org_id) references public.zp_sites(id,org_id),foreign key(mission_id,org_id,site_id) references public.zp_delivery_missions(id,org_id,site_id));
alter table public.zp_delivery_public_sessions enable row level security;
alter table public.zp_delivery_public_requests enable row level security;
revoke all on public.zp_delivery_public_sessions,public.zp_delivery_public_requests from public,anon,authenticated;
grant select,insert,update on public.zp_delivery_public_sessions,public.zp_delivery_public_requests to service_role;
-- Delivery service fiscal policy, independent of article stock and article VAT.
create table public.zp_delivery_fee_tax_rules(
 id uuid primary key default gen_random_uuid(),org_id uuid not null,site_id uuid not null,member_id uuid not null,
 version int not null check(version>0),category text not null check(length(category) between 1 and 80),
 rate_bps int not null check(rate_bps between 0 and 10000),valid_from date not null,
 validation_reference text not null check(length(validation_reference) between 5 and 200),
 created_at timestamptz not null default clock_timestamp(),unique(site_id,version),
 foreign key(site_id,org_id) references public.zp_sites(id,org_id),foreign key(member_id,org_id) references public.zp_members(id,org_id));
alter table public.zp_delivery_fee_tax_rules enable row level security;
revoke all on public.zp_delivery_fee_tax_rules from public,anon,authenticated;
grant select,insert on public.zp_delivery_fee_tax_rules to service_role;
create function public.zp_delivery_fee_preview(p_org uuid,p_site uuid,p_subtotal bigint,p_fee bigint) returns jsonb
 language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare rule public.zp_delivery_fee_tax_rules;fee_tax bigint;begin
 if p_subtotal is null or p_subtotal<=0 or p_fee is null or p_fee<0 or p_fee>2147483647 or p_subtotal>2147483647-p_fee then raise exception 'INVALID_INPUT';end if;
 select * into rule from public.zp_delivery_fee_tax_rules where org_id=p_org and site_id=p_site and valid_from<=(now() at time zone 'Africa/Douala')::date order by valid_from desc,version desc limit 1;
 if p_fee=0 then fee_tax:=0;elsif rule.id is not null then fee_tax:=round(p_fee::numeric*rule.rate_bps/(10000+rule.rate_bps))::bigint;end if;
 return jsonb_build_object('articles_xaf',p_subtotal,'fee_gross_xaf',p_fee,'total_xaf',p_subtotal+p_fee,'fee_tax_xaf',fee_tax,'fee_net_xaf',p_fee-fee_tax,'rule_id',rule.id,'rule_version',rule.version,'category',rule.category,'rate_bps',rule.rate_bps,'classified',p_fee=0 or rule.id is not null,'commercial_enabled',p_fee=0);
end $f$;
revoke all on function public.zp_delivery_fee_preview(uuid,uuid,bigint,bigint) from public,anon,authenticated;
grant execute on function public.zp_delivery_fee_preview(uuid,uuid,bigint,bigint) to service_role;
-- NAXA 20261113190429 / 20261113191614: immutable payment intent, dual SMS, global anti-replay.
-- Candidate internal contract ONLY: no gateway action, no untrusted payer/merchant ingestion, no cash receipt.
create table public.zp_delivery_payment_intents(
 id uuid primary key default gen_random_uuid(),mission_id uuid not null unique,org_id uuid not null,site_id uuid not null,
 channel text not null check(channel in ('mtn_momo','orange_money')),expected_xaf bigint not null check(expected_xaf between 1 and 2147483647),
 merchant_phone text not null check(merchant_phone~'^[0-9]{8,15}$'),merchant_code text not null check(merchant_code~'^[0-9]{6}$'),
 created_at timestamptz not null default clock_timestamp(),expires_at timestamptz not null,
 check(expires_at>created_at),foreign key(mission_id,org_id,site_id) references public.zp_delivery_missions(id,org_id,site_id));
create table public.zp_delivery_payment_evidence(
 id uuid primary key default gen_random_uuid(),intent_id uuid not null references public.zp_delivery_payment_intents(id),
 source text not null check(source in ('shared_sms','sms_receiver')),channel text not null check(channel in ('mtn_momo','orange_money')),
 reference text not null check(reference~'^[A-Z0-9]{5,120}$'),amount_xaf bigint not null check(amount_xaf between 1 and 2147483647),
 sms_sha256 text not null unique check(sms_sha256~'^[0-9a-f]{64}$'),payer_tail text check(payer_tail~'^[0-9]{9}$'),
 merchant_tail text check(merchant_tail~'^[0-9]{9}$'),check((source='shared_sms' and (payer_tail is not null or merchant_tail is not null)) or (source='sms_receiver' and payer_tail is not null and merchant_tail is not null)),occurred_at timestamptz not null,received_at timestamptz not null default clock_timestamp(),
 unique(intent_id,source));
create table public.zp_delivery_payment_confirmations(
 id uuid primary key default gen_random_uuid(),intent_id uuid not null unique references public.zp_delivery_payment_intents(id),
 channel text not null,reference text not null,amount_xaf bigint not null,payer_evidence uuid not null unique references public.zp_delivery_payment_evidence(id),
 merchant_evidence uuid not null unique references public.zp_delivery_payment_evidence(id),confirmed_at timestamptz not null default clock_timestamp(),
 unique(channel,reference),check(payer_evidence<>merchant_evidence));
alter table public.zp_delivery_payment_intents enable row level security;
alter table public.zp_delivery_payment_evidence enable row level security;
alter table public.zp_delivery_payment_confirmations enable row level security;
revoke all on public.zp_delivery_payment_intents,public.zp_delivery_payment_evidence,public.zp_delivery_payment_confirmations from public,anon,authenticated;
grant select,insert on public.zp_delivery_payment_intents,public.zp_delivery_payment_evidence,public.zp_delivery_payment_confirmations to service_role;
create function public.zp_delivery_match_sms_candidate(p_intent uuid) returns jsonb
 language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare i public.zp_delivery_payment_intents;q public.zp_delivery_missions;p public.zp_delivery_payment_evidence;v public.zp_delivery_payment_evidence;c public.zp_delivery_payment_confirmations;begin
 perform pg_advisory_xact_lock(hashtextextended(p_intent::text,0));
 select * into i from public.zp_delivery_payment_intents where id=p_intent;if i.id is null then raise exception 'DENIED';end if;
 select * into c from public.zp_delivery_payment_confirmations where intent_id=i.id;
 if c.id is not null then return jsonb_build_object('status','financially_confirmed_waiting_pos','confirmation_id',c.id,'amount_xaf',c.amount_xaf);end if;
 select * into q from public.zp_delivery_missions where id=i.mission_id and org_id=i.org_id and site_id=i.site_id for update;
 if q.id is null or q.order_id is null or q.state not in ('draft','preparing','ready','assigned','accepted','picked_up','en_route','handed_over') or q.cash_declared_at is not null or q.total_xaf<>i.expected_xaf or i.expires_at<=clock_timestamp() or exists(select 1 from public.zp_cash_receipts where order_id=q.order_id) then return jsonb_build_object('status','manual_review','reason','intent_not_eligible');end if;
 select * into p from public.zp_delivery_payment_evidence where intent_id=i.id and source='shared_sms';
 select * into v from public.zp_delivery_payment_evidence where intent_id=i.id and source='sms_receiver';
 if p.id is null then return jsonb_build_object('status','waiting_for_payer_declaration');end if;
 if v.id is null then return jsonb_build_object('status','waiting_for_merchant_sms');end if;
 if p.channel<>i.channel or v.channel<>i.channel or p.reference<>v.reference or p.amount_xaf<>i.expected_xaf or v.amount_xaf<>i.expected_xaf or p.sms_sha256=v.sms_sha256 or (p.payer_tail is not null and p.payer_tail is distinct from v.payer_tail) or (p.merchant_tail is not null and p.merchant_tail is distinct from right(i.merchant_phone,9)) or v.merchant_tail is distinct from right(i.merchant_phone,9) or length(i.merchant_phone)<9 or abs(extract(epoch from (p.occurred_at-v.occurred_at)))>86400 or p.occurred_at<i.created_at-interval '5 minutes' or v.occurred_at<i.created_at-interval '5 minutes' or p.occurred_at>i.expires_at or v.occurred_at>i.expires_at or p.occurred_at>clock_timestamp()+interval '5 minutes' or v.occurred_at>clock_timestamp()+interval '5 minutes' then return jsonb_build_object('status','manual_review','reason','proof_mismatch');end if;
 -- Unique global operator/reference and evidence constraints also resolve concurrent duplicate attempts.
 insert into public.zp_delivery_payment_confirmations(intent_id,channel,reference,amount_xaf,payer_evidence,merchant_evidence) values(i.id,i.channel,p.reference,i.expected_xaf,p.id,v.id) on conflict(channel,reference) do nothing returning * into c;
 if c.id is null then return jsonb_build_object('status','manual_review','reason','reference_already_confirmed');end if;
 return jsonb_build_object('status','financially_confirmed_waiting_pos','confirmation_id',c.id,'amount_xaf',c.amount_xaf);
end $f$;
revoke all on function public.zp_delivery_match_sms_candidate(uuid) from public,anon,authenticated;
grant execute on function public.zp_delivery_match_sms_candidate(uuid) to service_role;
-- NAXA receiver transport: device registration is internal, never granted to a cashier/client.
create table public.zp_delivery_sms_devices(
 id uuid primary key default gen_random_uuid(),org_id uuid not null,site_id uuid not null,
 channel text not null check(channel in ('mtn_momo','orange_money')),merchant_phone text not null check(merchant_phone~'^[0-9]{9,15}$'),
 merchant_code text not null check(merchant_code~'^[0-9]{6}$'),token_hash text not null unique check(token_hash~'^[0-9a-f]{64}$'),
 created_at timestamptz not null default clock_timestamp(),expires_at timestamptz not null,revoked_at timestamptz,
 check(expires_at>created_at),foreign key(site_id,org_id) references public.zp_sites(id,org_id));
create table public.zp_delivery_sms_inbox(
 id uuid primary key default gen_random_uuid(),device_id uuid not null references public.zp_delivery_sms_devices(id),
 org_id uuid not null,site_id uuid not null,channel text not null check(channel in ('mtn_momo','orange_money')),
 reference text not null check(reference~'^[A-Z0-9]{5,120}$'),amount_xaf bigint not null check(amount_xaf between 1 and 2147483647),
 sms_sha256 text not null unique check(sms_sha256~'^[0-9a-f]{64}$'),payer_tail text not null check(payer_tail~'^[0-9]{9}$'),
 merchant_tail text not null check(merchant_tail~'^[0-9]{9}$'),provider_occurred_at timestamptz,received_at timestamptz not null default clock_timestamp(),
 foreign key(site_id,org_id) references public.zp_sites(id,org_id));
create index zp_delivery_sms_inbox_match on public.zp_delivery_sms_inbox(org_id,site_id,channel,reference);
alter table public.zp_delivery_sms_devices enable row level security;
alter table public.zp_delivery_sms_inbox enable row level security;
revoke all on public.zp_delivery_sms_devices,public.zp_delivery_sms_inbox from public,anon,authenticated;
grant select,insert,update on public.zp_delivery_sms_devices to service_role;
grant select,insert on public.zp_delivery_sms_inbox to service_role;
alter table public.zp_delivery_payment_evidence add column inbox_id uuid unique references public.zp_delivery_sms_inbox(id),add column guest_declared boolean not null default false,add check(inbox_id is null or source='sms_receiver'),add check(not guest_declared or source='shared_sms');
-- One eligible payer declaration and one eligible credit event; ambiguous matches never auto-confirm.
create function public.zp_delivery_attach_received_sms(p_intent uuid) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare i public.zp_delivery_payment_intents;p public.zp_delivery_payment_evidence;v public.zp_delivery_sms_inbox;existing public.zp_delivery_payment_evidence;n int;begin
 perform pg_advisory_xact_lock(hashtextextended(p_intent::text,0));
 select * into i from public.zp_delivery_payment_intents where id=p_intent;if i.id is null then raise exception 'DENIED';end if;
 select * into p from public.zp_delivery_payment_evidence where intent_id=i.id and source='shared_sms';
 if p.id is null then return jsonb_build_object('status','waiting_for_payer_declaration');end if;
 if exists(select 1 from public.zp_delivery_payment_intents j join public.zp_delivery_payment_evidence ep on ep.intent_id=j.id and ep.source='shared_sms' where j.id<>i.id and j.org_id=i.org_id and j.site_id=i.site_id and j.channel=i.channel and j.merchant_phone=i.merchant_phone and j.merchant_code=i.merchant_code and j.expires_at>clock_timestamp() and ep.reference=p.reference) then return jsonb_build_object('status','manual_review','reason','ambiguous_payer_declaration');end if;
 select * into existing from public.zp_delivery_payment_evidence where intent_id=i.id and source='sms_receiver';
 if existing.id is not null then return public.zp_delivery_match_sms_candidate(i.id);end if;
 select count(*) into n from public.zp_delivery_sms_inbox x where x.org_id=i.org_id and x.site_id=i.site_id and x.channel=i.channel and x.reference=p.reference and x.merchant_tail=right(i.merchant_phone,9) and x.received_at between i.created_at-interval '5 minutes' and i.expires_at and exists(select 1 from public.zp_delivery_sms_devices d where d.id=x.device_id and d.org_id=i.org_id and d.site_id=i.site_id and d.channel=i.channel and d.merchant_phone=i.merchant_phone and d.merchant_code=i.merchant_code);
 if n=0 then return jsonb_build_object('status','waiting_for_merchant_sms');elsif n<>1 then return jsonb_build_object('status','manual_review','reason','ambiguous_merchant_sms');end if;
 select * into v from public.zp_delivery_sms_inbox x where x.org_id=i.org_id and x.site_id=i.site_id and x.channel=i.channel and x.reference=p.reference and x.merchant_tail=right(i.merchant_phone,9) and x.received_at between i.created_at-interval '5 minutes' and i.expires_at and exists(select 1 from public.zp_delivery_sms_devices d where d.id=x.device_id and d.org_id=i.org_id and d.site_id=i.site_id and d.channel=i.channel and d.merchant_phone=i.merchant_phone and d.merchant_code=i.merchant_code);
 if v.amount_xaf<>i.expected_xaf or (p.payer_tail is not null and v.payer_tail is distinct from p.payer_tail) or v.sms_sha256=p.sms_sha256 then return jsonb_build_object('status','manual_review','reason','proof_mismatch');end if;
 insert into public.zp_delivery_payment_evidence(intent_id,source,channel,reference,amount_xaf,sms_sha256,payer_tail,merchant_tail,occurred_at,inbox_id) values(i.id,'sms_receiver',v.channel,v.reference,v.amount_xaf,v.sms_sha256,v.payer_tail,v.merchant_tail,coalesce(v.provider_occurred_at,v.received_at),v.id) on conflict do nothing;
 if not found then return jsonb_build_object('status','manual_review','reason','evidence_already_used');end if;
 return public.zp_delivery_match_sms_candidate(i.id);
end $f$;
create function public.zp_delivery_receive_sms(p_device_hash text,p_channel text,p_reference text,p_amount bigint,p_sms_hash text,p_payer_tail text,p_merchant_tail text,p_provider_at timestamptz) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare d public.zp_delivery_sms_devices;v public.zp_delivery_sms_inbox;candidate uuid;n int;begin
 select * into d from public.zp_delivery_sms_devices where token_hash=p_device_hash and channel=p_channel and revoked_at is null and expires_at>clock_timestamp() for update;
 if d.id is null or not exists(select 1 from public.zp_sites s join public.zp_organizations o on o.id=s.org_id where s.id=d.site_id and s.org_id=d.org_id and s.active and o.active) then raise exception 'DENIED';end if;
 if p_reference is null or p_reference!~'^[A-Z0-9]{5,120}$' or p_amount is null or p_amount not between 1 and 2147483647 or p_sms_hash is null or p_sms_hash!~'^[0-9a-f]{64}$' or p_payer_tail is null or p_payer_tail!~'^[0-9]{9}$' or (p_merchant_tail is not null and p_merchant_tail is distinct from right(d.merchant_phone,9)) or p_provider_at>clock_timestamp()+interval '5 minutes' or p_provider_at<clock_timestamp()-interval '48 hours' then raise exception 'INVALID_INPUT';end if;
 select * into v from public.zp_delivery_sms_inbox where sms_sha256=p_sms_hash;
 if v.id is not null then if (v.device_id,v.channel,v.reference,v.amount_xaf,v.payer_tail,v.provider_occurred_at) is distinct from (d.id,p_channel,p_reference,p_amount,p_payer_tail,p_provider_at) then raise exception 'IDEMPOTENCY_CONFLICT';end if;
 else
 if (select count(*) from public.zp_delivery_sms_inbox x where x.device_id=d.id and x.received_at>clock_timestamp()-interval '1 minute')>=60 then raise exception 'DENIED';end if;
 insert into public.zp_delivery_sms_inbox(device_id,org_id,site_id,channel,reference,amount_xaf,sms_sha256,payer_tail,merchant_tail,provider_occurred_at) values(d.id,d.org_id,d.site_id,d.channel,p_reference,p_amount,p_sms_hash,p_payer_tail,right(d.merchant_phone,9),p_provider_at) returning * into v;
 end if;
 -- Merchant can arrive before the payer: keep the normalized proof for the internal attach operation.
 select count(*),(array_agg(i.id))[1] into n,candidate from public.zp_delivery_payment_intents i join public.zp_delivery_payment_evidence p on p.intent_id=i.id and p.source='shared_sms' where i.org_id=d.org_id and i.site_id=d.site_id and i.channel=d.channel and i.merchant_phone=d.merchant_phone and i.merchant_code=d.merchant_code and i.expires_at>clock_timestamp() and p.reference=p_reference;
 if n=1 then perform public.zp_delivery_attach_received_sms(candidate);end if;
 -- Never return the customer, order, transaction details or matching status to the receiving device.
 return jsonb_build_object('status','received','evidence_id',v.id);
end $f$;
revoke all on function public.zp_delivery_attach_received_sms(uuid),public.zp_delivery_receive_sms(text,text,text,bigint,text,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.zp_delivery_attach_received_sms(uuid),public.zp_delivery_receive_sms(text,text,text,bigint,text,text,text,timestamptz) to service_role;
-- Guest payment intent and payer declaration: scope from opaque QR session, destination from enrolled device.
create function public.zp_delivery_guest_payment(p_guest_hash text,p_public_request uuid,p_action text,p_payload jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare g public.zp_delivery_public_sessions;r public.zp_delivery_public_requests;q public.zp_delivery_missions;d public.zp_delivery_sms_devices;i public.zp_delivery_payment_intents;p public.zp_delivery_payment_evidence;channel_code text;provider_at timestamptz;ref text;amt bigint;payer text;merchant text;proof_hash text;outcome jsonb;n int;begin
 select s.* into g from public.zp_delivery_public_sessions s join public.zp_sites si on si.id=s.site_id and si.org_id=s.org_id join public.zp_organizations o on o.id=s.org_id where s.token_hash=p_guest_hash and s.expires_at>clock_timestamp() and si.active and o.active;
 if g.id is null then raise exception 'DENIED';end if;
 select * into r from public.zp_delivery_public_requests where id=p_public_request and session_id=g.id and org_id=g.org_id and site_id=g.site_id;
 if r.id is null or r.mission_id is null then raise exception 'DENIED';end if;
 -- Serialize all settlement changes for this site before looking at the mission.
 perform 1 from public.zp_site_modes where org_id=g.org_id and site_id=g.site_id and space='restaurant' for update;if not found then raise exception 'DENIED';end if;
 select * into q from public.zp_delivery_missions where id=r.mission_id and org_id=g.org_id and site_id=g.site_id for update;
 if q.id is null or q.order_id is null or q.state in ('cancelled','closed') or q.cash_declared_at is not null or public.zp_operational_plan(g.org_id) is null or exists(select 1 from public.zp_cash_receipts where order_id=q.order_id) then raise exception 'SALE_NOT_SETTLEABLE';end if;
 select * into i from public.zp_delivery_payment_intents where mission_id=q.id;
 if p_action='options' then
 return jsonb_build_object('channels',coalesce((select jsonb_agg(x.channel) from (select channel from public.zp_delivery_sms_devices where org_id=g.org_id and site_id=g.site_id and revoked_at is null and expires_at>clock_timestamp() group by channel having count(distinct (merchant_phone,merchant_code))=1)x),'[]'::jsonb),'intent',case when i.id is null then null else jsonb_build_object('id',i.id,'channel',i.channel,'amount_xaf',i.expected_xaf,'merchant_code',i.merchant_code,'expires_at',i.expires_at) end);
 elsif p_action='intent' then
 channel_code:=p_payload->>'channel';if channel_code is null or channel_code not in ('mtn_momo','orange_money') then raise exception 'INVALID_INPUT';end if;
 if i.id is null then
 select count(distinct (merchant_phone,merchant_code)) into n from public.zp_delivery_sms_devices where org_id=g.org_id and site_id=g.site_id and channel=channel_code and revoked_at is null and expires_at>clock_timestamp();
 if n<>1 then raise exception 'DENIED';end if;
 select * into d from public.zp_delivery_sms_devices where org_id=g.org_id and site_id=g.site_id and channel=channel_code and revoked_at is null and expires_at>clock_timestamp() order by expires_at desc limit 1;
 insert into public.zp_delivery_payment_intents(mission_id,org_id,site_id,channel,expected_xaf,merchant_phone,merchant_code,expires_at) values(q.id,g.org_id,g.site_id,channel_code,q.total_xaf,d.merchant_phone,d.merchant_code,least(g.expires_at,d.expires_at,clock_timestamp()+interval '24 hours')) returning * into i;
 elsif i.channel<>channel_code or i.expires_at<=clock_timestamp() then raise exception 'INVALID_TRANSITION';end if;
 return jsonb_build_object('id',i.id,'channel',i.channel,'amount_xaf',i.expected_xaf,'merchant_code',i.merchant_code,'expires_at',i.expires_at);
 elsif p_action='declare' then
 if i.id is null or i.id is distinct from (p_payload->>'intent_id')::uuid or i.expires_at<=clock_timestamp() or i.channel is distinct from p_payload->>'channel' then raise exception 'DENIED';end if;
 if not exists(select 1 from public.zp_delivery_sms_devices d0 where d0.org_id=i.org_id and d0.site_id=i.site_id and d0.channel=i.channel and d0.merchant_phone=i.merchant_phone and d0.merchant_code=i.merchant_code and d0.revoked_at is null and d0.expires_at>clock_timestamp()) then raise exception 'DENIED';end if;
 ref:=p_payload->>'reference';amt:=(p_payload->>'amount')::bigint;payer:=p_payload->>'payer_tail';merchant:=p_payload->>'merchant_tail';proof_hash:=p_payload->>'sms_hash';provider_at:=(p_payload->>'occurred_at')::timestamptz;
 if ref is null or ref!~'^[A-Z0-9]{5,120}$' or amt is distinct from i.expected_xaf or proof_hash is null or proof_hash!~'^[0-9a-f]{64}$' or (i.channel='orange_money' and (payer is null or payer!~'^[0-9]{9}$')) or (i.channel='mtn_momo' and (merchant is distinct from right(i.merchant_phone,9) or provider_at is null)) or (merchant is not null and merchant is distinct from right(i.merchant_phone,9)) or provider_at>clock_timestamp()+interval '5 minutes' or provider_at<i.created_at-interval '5 minutes' then raise exception 'INVALID_INPUT';end if;
 select * into p from public.zp_delivery_payment_evidence where intent_id=i.id and source='shared_sms';
 if p.id is not null then if (p.reference,p.amount_xaf,p.sms_sha256,p.payer_tail,p.merchant_tail) is distinct from (ref,amt,proof_hash,payer,merchant) then raise exception 'IDEMPOTENCY_CONFLICT';end if;
 else insert into public.zp_delivery_payment_evidence(intent_id,source,channel,reference,amount_xaf,sms_sha256,payer_tail,merchant_tail,occurred_at,guest_declared) values(i.id,'shared_sms',i.channel,ref,amt,proof_hash,payer,merchant,coalesce(provider_at,clock_timestamp()),true) on conflict do nothing;if not found then raise exception 'IDEMPOTENCY_CONFLICT';end if;end if;
 -- Do not wait for another SMS: caller can poll read/status, receiver can also attach.
 return jsonb_build_object('status','declaration_received','intent_id',i.id);
 elsif p_action='status' then
 if i.id is null then return jsonb_build_object('status','not_paid');end if;
 return jsonb_build_object('status',case when exists(select 1 from public.zp_delivery_payment_confirmations c where c.intent_id=i.id) then 'financially_confirmed_waiting_pos' when exists(select 1 from public.zp_delivery_payment_evidence p0 where p0.intent_id=i.id and p0.source='shared_sms') then 'waiting_for_merchant_sms' else 'waiting_for_payer_declaration' end);
 end if;
 raise exception 'INVALID_INPUT';
end $f$;
revoke all on function public.zp_delivery_guest_payment(text,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.zp_delivery_guest_payment(text,uuid,text,jsonb) to service_role;
-- Guest declaration is committed before calling the matcher (avoids site/mission vs intent lock inversion).
create function public.zp_delivery_guest_reconcile(p_guest_hash text,p_request uuid) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare i uuid;begin
 select pi.id into i from public.zp_delivery_public_sessions g join public.zp_delivery_public_requests r on r.session_id=g.id and r.org_id=g.org_id and r.site_id=g.site_id join public.zp_delivery_payment_intents pi on pi.mission_id=r.mission_id and pi.org_id=g.org_id and pi.site_id=g.site_id join public.zp_sites s on s.id=g.site_id and s.org_id=g.org_id join public.zp_organizations o on o.id=g.org_id where g.token_hash=p_guest_hash and g.expires_at>clock_timestamp() and r.id=p_request and s.active and o.active;
 if i is null then raise exception 'DENIED';end if;
 return public.zp_delivery_attach_received_sms(i);
end $f$;
revoke all on function public.zp_delivery_guest_reconcile(text,uuid) from public,anon,authenticated;
grant execute on function public.zp_delivery_guest_reconcile(text,uuid) to service_role;
-- Candidate commercial bridge: reuse existing sale/stock engine. No new settlement rail.
create function public.zp_delivery_order_guard() returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $f$
begin
 if new.status='served' and old.status is distinct from new.status and exists(select 1 from public.zp_delivery_missions q where q.order_id=new.id and q.org_id=new.org_id and q.site_id=new.site_id and (q.state<>'handed_over' or (q.incident_at is not null and q.incident_resolved_at is null) or not exists(select 1 from public.zp_delivery_public_requests r where r.mission_id=q.id and r.org_id=q.org_id and r.site_id=q.site_id and r.received_at is not null))) then raise exception 'INVALID_TRANSITION';end if;
 return new;
end $f$;
create trigger zp_delivery_order_guard before update of status on public.zp_orders for each row execute function public.zp_delivery_order_guard();
create function public.zp_delivery_line_guard() returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $f$
begin
 if new.state='served' and old.state is distinct from new.state and exists(select 1 from public.zp_delivery_missions q where q.order_id=new.order_id and q.org_id=new.org_id and q.site_id=new.site_id and (q.state<>'handed_over' or (q.incident_at is not null and q.incident_resolved_at is null) or not exists(select 1 from public.zp_delivery_public_requests r where r.mission_id=q.id and r.org_id=q.org_id and r.site_id=q.site_id and r.received_at is not null))) then raise exception 'INVALID_TRANSITION';end if;
 return new;
end $f$;
create trigger zp_delivery_line_guard before update of state on public.zp_order_lines for each row execute function public.zp_delivery_line_guard();
revoke all on function public.zp_delivery_line_guard() from public,anon,authenticated;
grant execute on function public.zp_delivery_line_guard() to service_role;
create function public.zp_delivery_cash_guard() returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare q public.zp_delivery_missions;c public.zp_delivery_payment_confirmations;trusted boolean;begin
 select * into q from public.zp_delivery_missions where order_id=new.order_id and org_id=new.org_id and site_id=new.site_id;
 if q.id is null then return new;end if;
 if q.state<>'handed_over' or (q.incident_at is not null and q.incident_resolved_at is null) or not exists(select 1 from public.zp_delivery_public_requests r where r.mission_id=q.id and r.org_id=q.org_id and r.site_id=q.site_id and r.received_at is not null) or new.amount_xaf is distinct from q.total_xaf then raise exception 'SALE_NOT_SETTLEABLE';end if;
 select pc.* into c from public.zp_delivery_payment_intents i join public.zp_delivery_payment_confirmations pc on pc.intent_id=i.id where i.mission_id=q.id and i.org_id=q.org_id and i.site_id=q.site_id;
 if c.id is not null then
 select exists(select 1 from public.zp_delivery_payment_evidence e join public.zp_delivery_sms_inbox x on x.id=e.inbox_id where e.id=c.merchant_evidence and e.source='sms_receiver' and x.org_id=q.org_id and x.site_id=q.site_id) into trusted;
 if not trusted or q.cash_declared_at is not null or new.method is distinct from c.channel or new.reference is distinct from c.reference or new.amount_xaf is distinct from c.amount_xaf then raise exception 'SALE_NOT_SETTLEABLE';end if;
 elsif exists(select 1 from public.zp_delivery_payment_intents pi join public.zp_delivery_payment_evidence pe on pe.intent_id=pi.id where pi.mission_id=q.id and pe.guest_declared) or q.cash_declared_at is null or new.method is distinct from 'cash' or new.amount_xaf is distinct from q.cash_declared_xaf then raise exception 'SALE_NOT_SETTLEABLE';end if;
 return new;
end $f$;
create trigger zp_delivery_cash_guard before insert on public.zp_cash_receipts for each row execute function public.zp_delivery_cash_guard();
revoke all on function public.zp_delivery_order_guard(),public.zp_delivery_cash_guard() from public,anon,authenticated;
grant execute on function public.zp_delivery_order_guard(),public.zp_delivery_cash_guard() to service_role;

-- Haversine geofence from NAXA, conservative GPS uncertainty. Manual position is declared, not verified GPS.
create function public.zp_delivery_distance_m(a double precision,b double precision,c double precision,d double precision) returns double precision language sql immutable set search_path=pg_catalog as $f$
 select 12742000*asin(sqrt(least(1.0,greatest(0.0,power(sin(radians(c-a)/2),2)+cos(radians(a))*cos(radians(c))*power(sin(radians(d-b)/2),2)))));
$f$;
create function public.zp_delivery_public(p_action text,p_qr_hash text,p_guest_hash text,p_payload jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare z public.zp_delivery_zones;g public.zp_delivery_public_sessions;r public.zp_delivery_public_requests;req record;i public.zp_menu_items;sel jsonb;ln jsonb:='[]';components jsonb:='[]';total bigint:=0;latitude double precision;longitude double precision;accuracy double precision;method text;v_request_id uuid;body jsonb;outcome jsonb;ms text;linked_id uuid;payment_state text;last_position jsonb;begin
 if p_guest_hash is null or p_guest_hash!~'^[0-9a-f]{64}$' or jsonb_typeof(p_payload) is distinct from 'object' then raise exception 'INVALID_INPUT';end if;
 if p_action='open' then
 select dz.* into z from public.zp_delivery_zones dz join public.zp_site_modes sm on sm.site_id=dz.site_id and sm.org_id=dz.org_id join public.zp_sites si on si.id=dz.site_id and si.org_id=dz.org_id join public.zp_organizations o on o.id=dz.org_id where dz.public_qr_hash=p_qr_hash and dz.active and sm.space='restaurant' and si.active and o.active and public.zp_operational_plan(dz.org_id) is not null for update of dz;
 if z.id is null then raise exception 'DENIED';end if;
 if (select count(*) from public.zp_delivery_public_sessions ds where ds.zone_id=z.id and ds.created_at>now()-interval '1 minute')>=60 then raise exception 'DENIED';end if;
 insert into public.zp_delivery_public_sessions(zone_id,org_id,site_id,token_hash,qr_hash,expires_at) values(z.id,z.org_id,z.site_id,p_guest_hash,p_qr_hash,now()+interval '24 hours');
 return jsonb_build_object('zone_id',z.id,'zone_label',z.label,'site_name',(select name from public.zp_sites where id=z.site_id),'fee_xaf',z.fee_xaf,'menu',coalesce((select jsonb_agg(jsonb_build_object('id',mi.id,'name',mi.name,'price_xaf',public.zp_current_price(mi.id,'takeaway'),'groups',public.zp_formula_groups_view(mi.id,'takeaway'),'available',public.zp_sellable_channel_qty(mi.id,'takeaway')>0) order by mi.name) from public.zp_menu_items mi where mi.org_id=z.org_id and mi.site_id=z.site_id and public.zp_item_open(mi.id,'takeaway')),'[]'::jsonb));
 end if;
 select ds.* into g from public.zp_delivery_public_sessions ds join public.zp_sites si on si.id=ds.site_id and si.org_id=ds.org_id join public.zp_organizations o on o.id=ds.org_id where ds.token_hash=p_guest_hash and ds.expires_at>now() and si.active and o.active for update of ds;
 if g.id is null then raise exception 'DENIED';end if;
 select dz.* into z from public.zp_delivery_zones dz where dz.id=g.zone_id and dz.org_id=g.org_id and dz.site_id=g.site_id for share;
 if p_action='create' then
 if not z.active or z.public_qr_hash is distinct from g.qr_hash or not exists(select 1 from public.zp_site_modes sm where sm.site_id=g.site_id and sm.org_id=g.org_id and sm.space='restaurant') or public.zp_operational_plan(g.org_id) is null then raise exception 'DENIED';end if;
 v_request_id:=(p_payload->>'request_id')::uuid;method:=p_payload->>'location_method';latitude:=(p_payload->>'lat')::double precision;longitude:=(p_payload->>'lng')::double precision;accuracy:=(p_payload->>'accuracy_m')::double precision;
 if v_request_id is null or method is null or method not in ('gps','manual') or latitude is null or longitude is null or latitude not between -90 and 90 or longitude not between -180 and 180 or (method='gps' and (accuracy is null or accuracy not between 0 and 100)) or (method='manual' and accuracy is not null) then raise exception 'INVALID_INPUT';end if;
 -- Do not persist precise coordinates or raw contact information. Replay binds a digest of the exact submitted payload.
 body:=jsonb_build_object('digest',encode(sha256(convert_to(p_payload::text,'UTF8')),'hex'));
 select dr.* into r from public.zp_delivery_public_requests dr where dr.session_id=g.id and dr.request_id=v_request_id;
 if r.id is not null then if r.body<>body then raise exception 'IDEMPOTENCY_CONFLICT';end if;select case when dm.incident_at is not null and dm.incident_resolved_at is null then 'incident_review' else dm.state end,dm.order_id into ms,linked_id from public.zp_delivery_missions dm where dm.id=r.mission_id and dm.org_id=g.org_id and dm.site_id=g.site_id;select jsonb_build_object('lat',dm.location_lat,'lng',dm.location_lng,'at',dm.location_at) into last_position from public.zp_delivery_missions dm where dm.id=r.mission_id and dm.org_id=g.org_id and dm.site_id=g.site_id and dm.state in ('picked_up','en_route') and dm.location_at>clock_timestamp()-interval '15 minutes' and (dm.incident_at is null or dm.incident_resolved_at is not null);payment_state:=case when linked_id is not null and exists(select 1 from public.zp_cash_receipts cr where cr.order_id=linked_id and cr.org_id=g.org_id and cr.site_id=g.site_id and cr.method='cash' and cr.amount_xaf=r.total_xaf) then 'cash_confirmed' when linked_id is not null and exists(select 1 from public.zp_cash_receipts cr where cr.order_id=linked_id and cr.org_id=g.org_id and cr.site_id=g.site_id and cr.method in ('mtn_momo','orange_money') and cr.amount_xaf=r.total_xaf) then 'mobile_money_confirmed' when exists(select 1 from public.zp_delivery_payment_intents pi join public.zp_delivery_payment_confirmations pc on pc.intent_id=pi.id where pi.mission_id=r.mission_id and pi.org_id=g.org_id and pi.site_id=g.site_id) then 'financially_confirmed_waiting_pos' else 'not_paid' end;return jsonb_build_object('id',r.id,'subtotal_xaf',r.subtotal_xaf,'fee_xaf',r.fee_xaf,'total_xaf',r.total_xaf,'status',coalesce(ms,case when r.declined_at is not null then 'declined' when r.expires_at<now() then 'expired' else 'request_received' end),'received_at',r.received_at,'payment_status',payment_state,'commercial_order',linked_id is not null);end if;
 if public.zp_delivery_distance_m(latitude,longitude,z.centre_lat,z.centre_lng)+coalesce(accuracy,0)>z.radius_m then raise exception 'DELIVERY_OUTSIDE_ZONE';end if;
 if jsonb_typeof(p_payload->'lines') is distinct from 'array' or jsonb_array_length(p_payload->'lines') not between 1 and 50 then raise exception 'INVALID_LINES';end if;
 if (select count(*) from public.zp_delivery_public_requests dr where dr.session_id=g.id)>=10 then raise exception 'DENIED';end if;
 for req in select * from jsonb_to_recordset(p_payload->'lines') as x(item_id uuid,qty int,choices jsonb) loop
 select mi.* into i from public.zp_menu_items mi where mi.id=req.item_id and mi.org_id=g.org_id and mi.site_id=g.site_id;
 if i.id is null or req.qty is null or req.qty not between 1 and 1000 or public.zp_sellable_channel_qty(i.id,'takeaway')<req.qty then raise exception 'ITEM_UNAVAILABLE';end if;
 sel:=public.zp_resolve_selection(i.id,'takeaway',req.choices);total:=total+req.qty*(sel->>'price_xaf')::bigint;
 ln:=ln||jsonb_build_array(jsonb_build_object('item_id',i.id,'name',i.name,'qty',req.qty,'price_xaf',(sel->>'price_xaf')::bigint,'choices',sel->'choices'));
 components:=components||(select jsonb_agg(jsonb_build_object('item_id',c.item_id,'qty',c.qty::bigint*req.qty)) from jsonb_to_recordset(sel->'components') as c(item_id uuid,qty int));
 end loop;
 if exists(select 1 from (select c.item_id,sum(c.qty) qty from jsonb_to_recordset(components) as c(item_id uuid,qty bigint) group by c.item_id) x where public.zp_sellable_channel_qty(x.item_id,'takeaway')<x.qty) then raise exception 'ITEM_UNAVAILABLE';end if;
 if total<=0 or total+z.fee_xaf>2147483647 or total is distinct from (p_payload->>'expected_subtotal_xaf')::bigint or z.fee_xaf is distinct from (p_payload->>'expected_fee_xaf')::int then raise exception 'INVALID_PRICE_RULE';end if;
 insert into public.zp_delivery_public_requests(session_id,org_id,site_id,zone_id,request_id,body,requested_lines,commercial_lines,subtotal_xaf,fee_xaf,location_method,expires_at) values(g.id,g.org_id,g.site_id,z.id,v_request_id,body,p_payload->'lines',ln,total,z.fee_xaf,method,now()+interval '30 minutes') returning * into r;
 return jsonb_build_object('id',r.id,'subtotal_xaf',r.subtotal_xaf,'fee_xaf',r.fee_xaf,'total_xaf',r.total_xaf,'status','request_received','payment_status','not_paid');
 elsif p_action in ('read','confirm') then
 select dr.* into r from public.zp_delivery_public_requests dr where dr.id=(p_payload->>'order_id')::uuid and dr.session_id=g.id and dr.org_id=g.org_id and dr.site_id=g.site_id for update;
 if r.id is null then raise exception 'DENIED';end if;
 select case when dm.incident_at is not null and dm.incident_resolved_at is null then 'incident_review' else dm.state end,dm.order_id into ms,linked_id from public.zp_delivery_missions dm where dm.id=r.mission_id and dm.org_id=g.org_id and dm.site_id=g.site_id;select jsonb_build_object('lat',dm.location_lat,'lng',dm.location_lng,'at',dm.location_at) into last_position from public.zp_delivery_missions dm where dm.id=r.mission_id and dm.org_id=g.org_id and dm.site_id=g.site_id and dm.state in ('picked_up','en_route') and dm.location_at>clock_timestamp()-interval '15 minutes' and (dm.incident_at is null or dm.incident_resolved_at is not null);payment_state:=case when linked_id is not null and exists(select 1 from public.zp_cash_receipts cr where cr.order_id=linked_id and cr.org_id=g.org_id and cr.site_id=g.site_id and cr.method='cash' and cr.amount_xaf=r.total_xaf) then 'cash_confirmed' when linked_id is not null and exists(select 1 from public.zp_cash_receipts cr where cr.order_id=linked_id and cr.org_id=g.org_id and cr.site_id=g.site_id and cr.method in ('mtn_momo','orange_money') and cr.amount_xaf=r.total_xaf) then 'mobile_money_confirmed' when exists(select 1 from public.zp_delivery_payment_intents pi join public.zp_delivery_payment_confirmations pc on pc.intent_id=pi.id where pi.mission_id=r.mission_id and pi.org_id=g.org_id and pi.site_id=g.site_id) then 'financially_confirmed_waiting_pos' else 'not_paid' end;
 if p_action='confirm' then
 if r.received_at is null and ms is distinct from 'handed_over' then raise exception 'INVALID_TRANSITION';end if;
 if linked_id is not null and r.received_at is null then
 -- NAXA normalized stroke evidence, limited to the authenticated guest session.
 if p_payload->>'signature_consent' is distinct from 'true' or jsonb_typeof(p_payload->'signature') is distinct from 'array' then raise exception 'INVALID_INPUT';end if;
 if jsonb_array_length(p_payload->'signature') not between 1 and 12 or length((p_payload->'signature')::text)>12000 then raise exception 'INVALID_INPUT';end if;
 if exists(select 1 from jsonb_array_elements(p_payload->'signature') a(s) where jsonb_typeof(a.s) is distinct from 'array') then raise exception 'INVALID_INPUT';end if;
 if exists(select 1 from jsonb_array_elements(p_payload->'signature') a(s) where jsonb_array_length(a.s) not between 2 and 120) then raise exception 'INVALID_INPUT';end if;
 if exists(select 1 from jsonb_array_elements(p_payload->'signature') a(s) cross join lateral jsonb_array_elements(a.s) p(v) where jsonb_typeof(p.v) is distinct from 'object' or jsonb_typeof(p.v->'x') is distinct from 'number' or jsonb_typeof(p.v->'y') is distinct from 'number' or (p.v->>'x')::numeric not between 0 and 1 or (p.v->>'y')::numeric not between 0 and 1 or (p.v-'x'-'y')<>'{}'::jsonb) then raise exception 'INVALID_INPUT';end if;
 if not exists(select 1 from jsonb_array_elements(p_payload->'signature') a(s) cross join lateral jsonb_array_elements(a.s) p(v) where p.v is distinct from a.s->0) then raise exception 'INVALID_INPUT';end if;
 update public.zp_delivery_public_requests dr set received_at=clock_timestamp(),signature_strokes=p_payload->'signature',signature_sha256=encode(sha256(convert_to((p_payload->'signature')::text,'UTF8')),'hex') where dr.id=r.id returning * into r;
 elsif linked_id is not null and p_payload ? 'signature' and r.signature_sha256 is distinct from encode(sha256(convert_to((p_payload->'signature')::text,'UTF8')),'hex') then raise exception 'IDEMPOTENCY_CONFLICT';
 else update public.zp_delivery_public_requests dr set received_at=coalesce(dr.received_at,clock_timestamp()) where dr.id=r.id returning * into r;
 end if;
 end if;
 return jsonb_build_object('id',r.id,'commercial_lines',r.commercial_lines,'subtotal_xaf',r.subtotal_xaf,'fee_xaf',r.fee_xaf,'total_xaf',r.total_xaf,'status',coalesce(ms,case when r.declined_at is not null then 'declined' when r.expires_at<now() then 'expired' else 'request_received' end),'received_at',r.received_at,'payment_status',payment_state,'commercial_order',linked_id is not null,'signature_confirmed',r.signature_sha256 is not null,'last_position',last_position,'simulation',true);
 end if;raise exception 'INVALID_INPUT';
end $f$;
revoke all on function public.zp_delivery_public(text,text,text,jsonb),public.zp_delivery_distance_m(double precision,double precision,double precision,double precision) from public,anon,authenticated;
grant execute on function public.zp_delivery_public(text,text,text,jsonb),public.zp_delivery_distance_m(double precision,double precision,double precision,double precision) to service_role;
create function public.zp_connection_snapshot(p_access text,p_site uuid,p_page text) returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;restaurant boolean;begin m:=public.zp_business_actor(p_access,p_site);
 if p_page='missions' then
 select space='restaurant' into restaurant from public.zp_site_modes where site_id=p_site and org_id=m.org_id;
 return jsonb_build_object('restaurant',coalesce(restaurant,false),'service_active',false,'can_configure',m.role_code='promoteur','can_courier',exists(select 1 from public.zp_delivery_couriers c where c.org_id=m.org_id and c.site_id=p_site and c.member_id=m.id and c.active),
 'zones',case when m.role_code='promoteur' and restaurant then coalesce((select jsonb_agg(jsonb_build_object('id',z.id,'label',z.label,'fee_xaf',z.fee_xaf) order by z.label) from public.zp_delivery_zones z where z.org_id=m.org_id and z.site_id=p_site and z.active),'[]') else '[]'::jsonb end,
 'couriers',case when m.role_code='promoteur' and restaurant then coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'label',coalesce(p.display_name,u.login_id)) order by u.login_id) from public.zp_delivery_couriers c join public.zp_members u on u.id=c.member_id and u.org_id=c.org_id join public.zp_site_scopes sc on sc.member_id=u.id and sc.org_id=c.org_id and sc.site_id=c.site_id left join public.zp_profile_details p on p.member_id=u.id where c.org_id=m.org_id and c.site_id=p_site and c.active and u.active and not u.reset_pending),'[]') else '[]'::jsonb end,
 'offers',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
 select q.id,q.reference,q.zone_label,q.total_xaf,q.created_at from public.zp_delivery_mission_offers o
 join public.zp_delivery_missions q on q.id=o.mission_id and q.org_id=o.org_id and q.site_id=o.site_id
 join public.zp_delivery_couriers c on c.member_id=o.courier_id and c.org_id=o.org_id and c.site_id=o.site_id and c.active
 where o.org_id=m.org_id and o.site_id=p_site and o.courier_id=m.id and o.state='offered' and q.state='ready' and q.courier_id is null and restaurant
 order by q.created_at desc limit 200)x),'[]'),
 'missions',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select q.id,q.reference,q.zone_label,q.subtotal_xaf,q.fee_xaf,q.total_xaf,q.state,q.incident_code,q.incident_at,q.incident_resolved_at,q.order_id,(select o.status from public.zp_orders o where o.id=q.order_id and o.org_id=q.org_id and o.site_id=q.site_id) order_status,q.cash_declared_at,q.cash_declared_xaf,(select jsonb_build_object('channel',pc.channel,'reference',case when m.role_code in ('promoteur','manager') then pc.reference else null end,'amount_xaf',pc.amount_xaf,'pos_confirmed',exists(select 1 from public.zp_cash_receipts cr where cr.order_id=q.order_id and cr.method=pc.channel and cr.reference=pc.reference and cr.amount_xaf=pc.amount_xaf)) from public.zp_delivery_payment_intents pi join public.zp_delivery_payment_confirmations pc on pc.intent_id=pi.id join public.zp_delivery_payment_evidence pe on pe.id=pc.merchant_evidence and pe.inbox_id is not null where pi.mission_id=q.id and pi.org_id=q.org_id and pi.site_id=q.site_id) mobile_payment,(select exists(select 1 from public.zp_cash_receipts cr where cr.order_id=q.order_id and cr.org_id=q.org_id and cr.site_id=q.site_id and cr.method='cash')) cash_confirmed,q.courier_id,(q.courier_id=m.id) mine,q.created_at,q.updated_at,coalesce((select jsonb_agg(jsonb_build_object('event',e.event,'from_state',e.from_state,'to_state',e.to_state,'reason',e.reason,'created_at',e.created_at) order by e.created_at,e.id) from public.zp_delivery_mission_events e where e.mission_id=q.id and e.org_id=m.org_id and e.site_id=p_site),'[]') events from public.zp_delivery_missions q where q.org_id=m.org_id and q.site_id=p_site and restaurant and (m.role_code in ('promoteur','manager') or (q.courier_id=m.id and exists(select 1 from public.zp_delivery_couriers c where c.org_id=m.org_id and c.site_id=p_site and c.member_id=m.id and c.active))) order by q.created_at desc limit 200)x),'[]'));
 end if;
 if m.role_code not in ('promoteur','manager') then raise exception 'DENIED';end if;
 if p_page='delivery' then
 select space='restaurant' into restaurant from public.zp_site_modes where site_id=p_site and org_id=m.org_id;
 return jsonb_build_object('can_configure',m.role_code='promoteur','restaurant',coalesce(restaurant,false),'service_active',false,'fee_tax_rules',coalesce((select jsonb_agg(to_jsonb(fr) order by fr.version desc) from (select version,category,rate_bps,valid_from,validation_reference from public.zp_delivery_fee_tax_rules where org_id=m.org_id and site_id=p_site order by version desc limit 50)fr),'[]'),'fee_tax_version',(select coalesce(max(version),0) from public.zp_delivery_fee_tax_rules where org_id=m.org_id and site_id=p_site),'public_requests',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select dr.id,dr.commercial_lines,dr.subtotal_xaf,dr.fee_xaf,dr.total_xaf,dr.created_at,dr.expires_at,dr.mission_id,dr.received_at,dr.declined_at,dr.decline_reason,dm.order_id,public.zp_delivery_fee_preview(dr.org_id,dr.site_id,dr.subtotal_xaf,dr.fee_xaf) fee_breakdown,coalesce(dm.state,case when dr.declined_at is not null then 'declined' when dr.expires_at<now() then 'expired' else 'request_received' end) status from public.zp_delivery_public_requests dr left join public.zp_delivery_missions dm on dm.id=dr.mission_id and dm.org_id=dr.org_id and dm.site_id=dr.site_id where dr.org_id=m.org_id and dr.site_id=p_site order by dr.created_at desc limit 100)x),'[]'),
 'zones',coalesce((select jsonb_agg(to_jsonb(x) order by x.label) from (select id,label,instructions,fee_xaf,active,centre_lat,centre_lng,radius_m,(public_qr_hash is not null) public_enabled from public.zp_delivery_zones where org_id=m.org_id and site_id=p_site limit 200)x),'[]'),
 'members',coalesce((select jsonb_agg(to_jsonb(x) order by x.label) from (select u.id,coalesce(d.display_name,u.login_id) label,coalesce(c.active,false) enabled from public.zp_site_scopes s join public.zp_members u on u.id=s.member_id and u.org_id=s.org_id left join public.zp_profile_details d on d.member_id=u.id left join public.zp_delivery_couriers c on c.member_id=u.id and c.site_id=p_site where s.org_id=m.org_id and s.site_id=p_site and u.active and not u.reset_pending limit 200)x),'[]'));
 elsif p_page='connections' then return jsonb_build_object('can_configure',m.role_code='promoteur','rows',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (select id,partner,external_reference,reason,state,created_at from public.zp_partner_link_requests where org_id=m.org_id and site_id=p_site order by created_at desc limit 200)x),'[]'));
 else raise exception 'INVALID_INPUT';end if;
end $f$;
create function public.zp_connection_write(p_access text,p_site uuid,p_action text,p_request uuid,p_payload jsonb) returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $f$
declare m public.zp_members;old public.zp_workspace_requests;rid uuid;target uuid;name text;why text;partner_code text;fee int;enabled boolean;outcome jsonb;z public.zp_delivery_zones;q public.zp_delivery_missions;subtotal bigint;next_state text;public_request public.zp_delivery_public_requests;req record;item public.zp_menu_items;selection jsonb;current_lines jsonb:='[]';components jsonb:='[]';current_total bigint:=0;commercial_order jsonb;linked_order public.zp_orders;request_audit jsonb;lat numeric;lng numeric;tax_version int;tax_rate int;tax_date date;tax_category text;begin
 m:=public.zp_business_actor(p_access,p_site);if p_action in ('mission_step','mission_claim','mission_cash_declare','mission_report_issue','mission_location') then if not exists(select 1 from public.zp_delivery_couriers c where c.org_id=m.org_id and c.site_id=p_site and c.member_id=m.id and c.active) then raise exception 'DENIED';end if;elsif m.role_code<>'promoteur' then raise exception 'DENIED';end if;
 if p_request is null or p_payload is null or jsonb_typeof(p_payload)<>'object' or length(p_payload::text)>4000 then raise exception 'INVALID_INPUT';end if;
 perform 1 from public.zp_site_modes where site_id=p_site and org_id=m.org_id for update;
 request_audit:=case when p_action='mission_location' then jsonb_build_object('digest',encode(sha256(convert_to(p_payload::text,'UTF8')),'hex')) else p_payload end;
 select * into old from public.zp_workspace_requests where member_id=m.id and request_id=p_request;
 if old.request_id is not null then if (old.site_id,old.action,old.payload) is distinct from (p_site,'connection:'||p_action,request_audit) then raise exception 'IDEMPOTENCY_CONFLICT';end if;return old.outcome;end if;
 if p_action='fee_tax_rule_set' then
 if not exists(select 1 from public.zp_site_modes sm where sm.site_id=p_site and sm.org_id=m.org_id and sm.space='restaurant') then raise exception 'CHANNEL_DENIED';end if;
 tax_version:=(p_payload->>'expected_version')::int;tax_rate:=(p_payload->>'rate_bps')::int;tax_date:=(p_payload->>'valid_from')::date;tax_category:=trim(coalesce(p_payload->>'category',''));why:=trim(coalesce(p_payload->>'validation_reference',''));
 if tax_version is null or tax_version<0 or tax_rate is null or tax_rate not between 0 and 10000 or tax_date is null or tax_date<(now() at time zone 'Africa/Douala')::date or length(tax_category) not between 1 and 80 or length(why) not between 5 and 200 then raise exception 'INVALID_INPUT';end if;
 if tax_version is distinct from (select coalesce(max(version),0) from public.zp_delivery_fee_tax_rules where org_id=m.org_id and site_id=p_site) then raise exception 'STALE_TAX_RULE';end if;
 insert into public.zp_delivery_fee_tax_rules(org_id,site_id,member_id,version,category,rate_bps,valid_from,validation_reference) values(m.org_id,p_site,m.id,tax_version+1,tax_category,tax_rate,tax_date,why) returning id into rid;
 elsif p_action in ('zone_public','zone_public_off','mission_from_request','request_decline','mission_accept_order') then
 if not exists(select 1 from public.zp_site_modes sm where sm.site_id=p_site and sm.org_id=m.org_id and sm.space='restaurant') then raise exception 'CHANNEL_DENIED';end if;
 if p_action in ('mission_from_request','request_decline','mission_accept_order') then
 select dr.* into public_request from public.zp_delivery_public_requests dr where dr.id=(p_payload->>'public_request_id')::uuid and dr.site_id=p_site and dr.org_id=m.org_id for update;if public_request.id is null then raise exception 'DENIED';end if;if public_request.expires_at<now() or public_request.mission_id is not null or public_request.declined_at is not null then raise exception 'INVALID_INPUT';end if;
 if p_action='request_decline' then
 why:=p_payload->>'reason';if why is null or why not in ('unavailable','capacity','other') then raise exception 'INVALID_INPUT';end if;
 update public.zp_delivery_public_requests set declined_at=clock_timestamp(),declined_by=m.id,decline_reason=why where id=public_request.id returning id into rid;
 else
 select dz.* into z from public.zp_delivery_zones dz where dz.id=public_request.zone_id and dz.org_id=m.org_id and dz.site_id=p_site and dz.active;if z.id is null or z.fee_xaf<>public_request.fee_xaf then raise exception 'INVALID_PRICE_RULE';end if;
 -- Never prepare a stale or revoked quote; this is still an unpaid rehearsal, not a stock reservation.
 if not exists(select 1 from public.zp_delivery_public_sessions ds where ds.id=public_request.session_id and ds.org_id=m.org_id and ds.site_id=p_site and ds.zone_id=z.id and ds.qr_hash=z.public_qr_hash and ds.expires_at>now()) then raise exception 'DENIED';end if;
 for req in select * from jsonb_to_recordset(public_request.requested_lines) as x(item_id uuid,qty int,choices jsonb) loop
 select mi.* into item from public.zp_menu_items mi where mi.id=req.item_id and mi.org_id=m.org_id and mi.site_id=p_site;
 if item.id is null or req.qty is null or req.qty not between 1 and 1000 or public.zp_sellable_channel_qty(item.id,'takeaway')<req.qty then raise exception 'ITEM_UNAVAILABLE';end if;
 selection:=public.zp_resolve_selection(item.id,'takeaway',req.choices);
 current_total:=current_total+req.qty*(selection->>'price_xaf')::bigint;
 current_lines:=current_lines||jsonb_build_array(jsonb_build_object('item_id',item.id,'name',item.name,'qty',req.qty,'price_xaf',(selection->>'price_xaf')::bigint,'choices',selection->'choices'));
 components:=components||(select jsonb_agg(jsonb_build_object('item_id',c.item_id,'qty',c.qty::bigint*req.qty)) from jsonb_to_recordset(selection->'components') as c(item_id uuid,qty int));
 end loop;
 if exists(select 1 from (select c.item_id,sum(c.qty) qty from jsonb_to_recordset(components) as c(item_id uuid,qty bigint) group by c.item_id) x where public.zp_sellable_channel_qty(x.item_id,'takeaway')<x.qty) then raise exception 'ITEM_UNAVAILABLE';end if;
 if current_total is distinct from public_request.subtotal_xaf or current_lines is distinct from public_request.commercial_lines then raise exception 'INVALID_PRICE_RULE';end if;
 if p_action='mission_accept_order' then
 -- Only zero-fee candidate: fee revenue and real Mobile Money remain fenced.
 if public_request.fee_xaf<>0 then raise exception 'INVALID_PRICE_RULE';end if;
 commercial_order:=public.zp_create_order(p_access,null,p_site,'takeaway',null,gen_random_uuid(),public_request.requested_lines);
 if (commercial_order->>'total_xaf')::bigint is distinct from public_request.subtotal_xaf then raise exception 'INVALID_PRICE_RULE';end if;
 end if;
 insert into public.zp_delivery_missions(org_id,site_id,zone_id,created_by,reference,zone_label,subtotal_xaf,fee_xaf,order_id) values(m.org_id,p_site,z.id,m.id,'REQ-'||public_request.id::text,z.label,public_request.subtotal_xaf,public_request.fee_xaf,(commercial_order->>'id')::uuid) returning id into rid;
 update public.zp_delivery_public_requests dr set mission_id=rid where dr.id=public_request.id;
 insert into public.zp_delivery_mission_events(mission_id,org_id,site_id,actor_id,event,to_state) values(rid,m.org_id,p_site,m.id,p_action,'draft');
 end if;
 else
 select dz.* into z from public.zp_delivery_zones dz where dz.id=(p_payload->>'zone_id')::uuid and dz.org_id=m.org_id and dz.site_id=p_site for update;if z.id is null then raise exception 'DENIED';end if;rid:=z.id;
 if p_action='zone_public_off' then update public.zp_delivery_zones set public_qr_hash=null where id=z.id;
 else if not z.active or (p_payload->>'qr_hash') is null or (p_payload->>'qr_hash')!~'^[0-9a-f]{64}$' or (p_payload->>'centre_lat')::double precision not between -90 and 90 or (p_payload->>'centre_lng')::double precision not between -180 and 180 or (p_payload->>'radius_m')::int not between 100 and 20000 or p_payload->>'centre_lat' is null or p_payload->>'centre_lng' is null or p_payload->>'radius_m' is null then raise exception 'INVALID_INPUT';end if;
 update public.zp_delivery_zones set centre_lat=(p_payload->>'centre_lat')::double precision,centre_lng=(p_payload->>'centre_lng')::double precision,radius_m=(p_payload->>'radius_m')::int,public_qr_hash=p_payload->>'qr_hash' where id=z.id;end if;
 end if;
 elsif p_action in ('mission_create','mission_prepare','mission_assign','mission_step','mission_cancel','mission_close','mission_claim','mission_cash_declare','mission_report_issue','mission_resolve_issue','mission_location') then
 if not exists(select 1 from public.zp_site_modes where site_id=p_site and org_id=m.org_id and space='restaurant') then raise exception 'CHANNEL_DENIED';end if;
 if p_action='mission_create' then
 name:=trim(coalesce(p_payload->>'reference',''));subtotal:=(p_payload->>'subtotal_xaf')::bigint;
 select * into z from public.zp_delivery_zones where id=(p_payload->>'zone_id')::uuid and org_id=m.org_id and site_id=p_site and active;
 if z.id is null then raise exception 'DENIED';end if;
 if name!~'^[A-Za-z0-9_-]{4,80}$' or subtotal is null or subtotal not between 1 and 2147483647 or subtotal+z.fee_xaf>2147483647 then raise exception 'INVALID_INPUT';end if;
 if (p_payload->>'fee_xaf')::bigint is distinct from z.fee_xaf::bigint then raise exception 'INVALID_INPUT';end if;
 if exists(select 1 from public.zp_delivery_missions where org_id=m.org_id and site_id=p_site and reference=name) then raise exception 'INVALID_INPUT';end if;
 insert into public.zp_delivery_missions(org_id,site_id,zone_id,created_by,reference,zone_label,subtotal_xaf,fee_xaf) values(m.org_id,p_site,z.id,m.id,name,z.label,subtotal,z.fee_xaf) returning id into rid;
 insert into public.zp_delivery_mission_events(mission_id,org_id,site_id,actor_id,event,to_state) values(rid,m.org_id,p_site,m.id,p_action,'draft');
 else
 select * into q from public.zp_delivery_missions where id=(p_payload->>'mission_id')::uuid and org_id=m.org_id and site_id=p_site for update;if q.id is null then raise exception 'DENIED';end if;
 target:=q.courier_id;why:='';
 if q.order_id is not null then select * into linked_order from public.zp_orders where id=q.order_id and org_id=m.org_id and site_id=p_site for update;if linked_order.id is null or (linked_order.status='cancelled' and p_action<>'mission_cancel') then raise exception 'INVALID_TRANSITION';end if;end if;
 if q.incident_at is not null and q.incident_resolved_at is null and p_action not in ('mission_resolve_issue') then raise exception 'INVALID_TRANSITION';end if;
 if p_action='mission_location' then
 if q.courier_id is distinct from m.id or q.order_id is null or q.state not in ('picked_up','en_route') or p_payload->>'consent' is distinct from 'true' or jsonb_typeof(p_payload->'lat') is distinct from 'number' or jsonb_typeof(p_payload->'lng') is distinct from 'number' or jsonb_typeof(p_payload->'accuracy_m') is distinct from 'number' then raise exception 'DENIED';end if;
 lat:=(p_payload->>'lat')::numeric;lng:=(p_payload->>'lng')::numeric;
 if lat not between -90 and 90 or lng not between -180 and 180 or (p_payload->>'accuracy_m')::numeric not between 0 and 100 then raise exception 'INVALID_INPUT';end if;
 if q.location_at>clock_timestamp()-interval '10 seconds' then raise exception 'INVALID_TRANSITION';end if;
 update public.zp_delivery_missions set location_lat=round(lat,3),location_lng=round(lng,3),location_at=clock_timestamp() where id=q.id;next_state:=q.state;
 elsif p_action='mission_report_issue' then
 if q.courier_id is distinct from m.id or q.state not in ('accepted','picked_up','en_route','handed_over') then raise exception 'DENIED';end if;
 why:=p_payload->>'code';if why is null or why not in ('client_absent','client_injoignable','adresse_introuvable','incident_route','commande_endommagee','autre') then raise exception 'INVALID_INPUT';end if;
 update public.zp_delivery_missions set incident_code=why,incident_at=clock_timestamp(),incident_resolved_at=null where id=q.id;next_state:=q.state;
 elsif p_action='mission_resolve_issue' then
 if q.incident_at is null or q.incident_resolved_at is not null or q.courier_id=m.id then raise exception 'INVALID_TRANSITION';end if;
 why:=trim(coalesce(p_payload->>'reason',''));if length(why) not between 5 and 200 then raise exception 'INVALID_INPUT';end if;
 update public.zp_delivery_missions set incident_resolved_at=clock_timestamp() where id=q.id;next_state:=q.state;
 elsif p_action='mission_cash_declare' then
 if exists(select 1 from public.zp_delivery_payment_intents i join public.zp_delivery_payment_confirmations c on c.intent_id=i.id where i.mission_id=q.id) or exists(select 1 from public.zp_delivery_payment_intents i join public.zp_delivery_payment_evidence e on e.intent_id=i.id where i.mission_id=q.id and e.guest_declared) then raise exception 'SALE_NOT_SETTLEABLE';end if;
 if q.order_id is null or q.courier_id is distinct from m.id or q.state<>'handed_over' or (p_payload->>'amount_xaf')::bigint is distinct from q.total_xaf or q.cash_declared_at is not null then raise exception 'INVALID_TRANSITION';end if;
 update public.zp_delivery_missions set cash_declared_at=clock_timestamp(),cash_declared_xaf=q.total_xaf where id=q.id;
 next_state:=q.state;
 elsif p_action='mission_prepare' then
 if q.order_id is not null and ((q.state='draft' and linked_order.status not in ('preparing','ready')) or (q.state='preparing' and linked_order.status<>'ready')) then raise exception 'INVALID_TRANSITION';end if;
 next_state:=case q.state when 'draft' then 'preparing' when 'preparing' then 'ready' else null end;
 if next_state is null or next_state is distinct from (p_payload->>'next') then raise exception 'INVALID_INPUT';end if;
 elsif p_action='mission_claim' then
 if q.state<>'ready' or q.courier_id is not null or not exists(select 1 from public.zp_delivery_mission_offers o where o.mission_id=q.id and o.org_id=m.org_id and o.site_id=p_site and o.courier_id=m.id and o.state='offered') then raise exception 'INVALID_TRANSITION';end if;
 target:=m.id;next_state:='accepted';
 update public.zp_delivery_mission_offers set state=case when courier_id=m.id then 'accepted' else 'withdrawn' end,decided_at=clock_timestamp() where mission_id=q.id and org_id=m.org_id and site_id=p_site and state='offered';
 elsif p_action='mission_assign' then
 if q.state not in ('ready','assigned','accepted') then raise exception 'INVALID_INPUT';end if;
 target:=(p_payload->>'courier_id')::uuid;
 if not exists(select 1 from public.zp_delivery_couriers c join public.zp_members u on u.id=c.member_id and u.org_id=c.org_id join public.zp_site_scopes sc on sc.member_id=u.id and sc.org_id=c.org_id and sc.site_id=c.site_id where c.org_id=m.org_id and c.site_id=p_site and c.member_id=target and c.active and u.active and not u.reset_pending) then raise exception 'DENIED';end if;
 if q.state='accepted' and target=q.courier_id then raise exception 'INVALID_INPUT';end if;
 if q.state in ('assigned','accepted') then why:=trim(coalesce(p_payload->>'reason',''));if length(why) not between 5 and 200 then raise exception 'INVALID_INPUT';end if;end if;
 next_state:='assigned';
 elsif p_action='mission_step' then
 if q.courier_id is distinct from m.id then raise exception 'DENIED';end if;
 if q.order_id is not null and linked_order.status<>'ready' then raise exception 'INVALID_TRANSITION';end if;
 next_state:=case q.state when 'assigned' then 'accepted' when 'accepted' then 'picked_up' when 'picked_up' then 'en_route' when 'en_route' then 'handed_over' else null end;
 if next_state is null or next_state is distinct from p_payload->>'next' then raise exception 'INVALID_INPUT';end if;
 elsif p_action='mission_cancel' then
 if q.state not in ('draft','preparing','ready','assigned','accepted') then raise exception 'INVALID_INPUT';end if;
 why:=trim(coalesce(p_payload->>'reason',''));if length(why) not between 5 and 200 then raise exception 'INVALID_INPUT';end if;if q.order_id is not null and exists(select 1 from public.zp_delivery_payment_intents i join public.zp_delivery_payment_evidence e on e.intent_id=i.id where i.mission_id=q.id) then raise exception 'CANCELLATION_REQUIRES_REVIEW';end if;if q.order_id is not null and linked_order.status<>'cancelled' then perform public.zp_cancel_unprepared_order(p_access,p_site,q.order_id,why);end if;next_state:='cancelled';
 elsif p_action='mission_close' then
 if q.state<>'handed_over' then raise exception 'INVALID_INPUT';end if;
 if q.courier_id=m.id then raise exception 'DENIED';end if;
 if q.order_id is not null and not exists(select 1 from public.zp_cash_receipts cr where cr.order_id=q.order_id and cr.org_id=q.org_id and cr.site_id=q.site_id and cr.method in ('cash','mtn_momo','orange_money') and cr.amount_xaf=q.total_xaf) then raise exception 'SALE_NOT_SETTLEABLE';end if;
 if exists(select 1 from public.zp_delivery_public_requests dr where dr.mission_id=q.id and dr.received_at is null) then raise exception 'INVALID_TRANSITION';end if;
 why:=trim(coalesce(p_payload->>'reason',''));if length(why) not between 5 and 200 then raise exception 'INVALID_INPUT';end if;next_state:='closed';
 end if;
 update public.zp_delivery_missions set courier_id=target,state=next_state,updated_at=clock_timestamp(),location_lat=case when next_state in ('picked_up','en_route') and p_action<>'mission_report_issue' then location_lat else null end,location_lng=case when next_state in ('picked_up','en_route') and p_action<>'mission_report_issue' then location_lng else null end,location_at=case when next_state in ('picked_up','en_route') and p_action<>'mission_report_issue' then location_at else null end where id=q.id returning id into rid;
 if p_action='mission_prepare' and next_state='ready' then
 insert into public.zp_delivery_mission_offers(mission_id,org_id,site_id,courier_id)
 select q.id,m.org_id,p_site,c.member_id from public.zp_delivery_couriers c
 join public.zp_members u on u.id=c.member_id and u.org_id=c.org_id and u.active and not u.reset_pending
 join public.zp_site_scopes sc on sc.member_id=c.member_id and sc.org_id=c.org_id and sc.site_id=c.site_id
 where c.org_id=m.org_id and c.site_id=p_site and c.active
 on conflict(mission_id,courier_id) do nothing;
 elsif p_action in ('mission_assign','mission_cancel') then
 update public.zp_delivery_mission_offers set state='withdrawn',decided_at=clock_timestamp() where mission_id=q.id and org_id=m.org_id and site_id=p_site and state in ('offered','accepted');
 end if;
 insert into public.zp_delivery_mission_events(mission_id,org_id,site_id,actor_id,event,from_state,to_state,courier_id,reason) values(rid,m.org_id,p_site,m.id,p_action,q.state,next_state,target,why);
 end if;
 elsif p_action in ('zone_save','courier_set') then
 if not exists(select 1 from public.zp_site_modes where site_id=p_site and org_id=m.org_id and space='restaurant') then raise exception 'CHANNEL_DENIED';end if;
 enabled:=(p_payload->>'enabled')::boolean;if enabled is null then raise exception 'INVALID_INPUT';end if;
 if p_action='zone_save' then
 name:=trim(coalesce(p_payload->>'label',''));why:=trim(coalesce(p_payload->>'instructions',''));fee:=(p_payload->>'fee_xaf')::int;
 if length(name) not between 1 and 120 or length(why) not between 1 and 500 or fee is null or fee<0 then raise exception 'INVALID_INPUT';end if;
 insert into public.zp_delivery_zones(org_id,site_id,member_id,label,instructions,fee_xaf,active) values(m.org_id,p_site,m.id,name,why,fee,enabled) on conflict(site_id,label) do update set instructions=excluded.instructions,fee_xaf=excluded.fee_xaf,active=excluded.active returning id into rid;
 else target:=(p_payload->>'member_id')::uuid;
 if not exists(select 1 from public.zp_site_scopes s join public.zp_members u on u.id=s.member_id and u.org_id=s.org_id where s.org_id=m.org_id and s.site_id=p_site and s.member_id=target and u.active and not u.reset_pending) then raise exception 'DENIED';end if;
 if not enabled and exists(select 1 from public.zp_delivery_missions open_mission where open_mission.org_id=m.org_id and open_mission.site_id=p_site and open_mission.courier_id=target and open_mission.state in ('assigned','accepted','picked_up','en_route','handed_over')) then raise exception 'INVALID_INPUT';end if;
 insert into public.zp_delivery_couriers(org_id,site_id,member_id,configured_by,active) values(m.org_id,p_site,target,m.id,enabled) on conflict(site_id,member_id) do update set active=excluded.active,configured_by=excluded.configured_by,updated_at=now();rid:=target;
 if not enabled then update public.zp_delivery_mission_offers set state='withdrawn',decided_at=clock_timestamp() where org_id=m.org_id and site_id=p_site and courier_id=target and state='offered';end if;
 end if;
 elsif p_action='request_link' then
 partner_code:=p_payload->>'partner';name:=trim(coalesce(p_payload->>'external_reference',''));why:=trim(coalesce(p_payload->>'reason',''));
 if partner_code is null or partner_code not in ('naxa_security','naxa_hotel','grillad') or length(name) not between 4 and 160 or length(why) not between 5 and 500 then raise exception 'INVALID_INPUT';end if;
 if exists(select 1 from public.zp_partner_link_requests x where x.site_id=p_site and x.org_id=m.org_id and x.partner=partner_code and x.state='requested') then raise exception 'LINK_ALREADY_REQUESTED';end if;
 insert into public.zp_partner_link_requests(org_id,site_id,member_id,partner,external_reference,reason) values(m.org_id,p_site,m.id,partner_code,name,why) returning id into rid;
 elsif p_action='cancel_link' then
 update public.zp_partner_link_requests set state='cancelled' where id=(p_payload->>'link_id')::uuid and org_id=m.org_id and site_id=p_site and state='requested' returning id into rid;if rid is null then raise exception 'DENIED';end if;
 else raise exception 'INVALID_INPUT';end if;
 outcome:=jsonb_build_object('id',rid,'confirmed',true);
 insert into public.zp_workspace_requests(member_id,org_id,site_id,request_id,action,payload,outcome) values(m.id,m.org_id,p_site,p_request,'connection:'||p_action,request_audit,outcome);return outcome;
end $f$;
do $g$ declare f record;begin for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('zp_loyalty_eligible','zp_loyalty_reverse','zp_loyalty_snapshot','zp_loyalty_write','zp_connection_snapshot','zp_connection_write') loop execute format('revoke all on function %s from public,anon,authenticated',f.sig);execute format('grant execute on function %s to service_role',f.sig);end loop;end $g$;
commit;
