begin;
-- NAXA SERVICES v5 customer referral pattern. Points only; no financial value or automatic payment.
create table bootik.bk_loyalty_rules(
 id uuid primary key,organization_id uuid not null,app_id uuid not null,activity_id uuid not null,location_id uuid not null,actor uuid not null,
 enabled boolean not null,threshold_fcfa bigint not null check(threshold_fcfa between 1 and 1000000000),points_per_threshold integer not null check(points_per_threshold between 1 and 1000),
 referral_points integer not null check(referral_points between 0 and 100000),expiry_days integer not null check(expiry_days between 1 and 3650),
 terms_version text not null check(length(terms_version) between 1 and 80),terms_text text not null check(length(terms_text) between 30 and 2000),created_at timestamptz not null default clock_timestamp(),
 foreign key(activity_id,location_id,organization_id,app_id) references bootik.bk_activity_locations(activity_id,location_id,organization_id,app_id),
 foreign key(organization_id,app_id,actor) references bootik.bk_members(organization_id,app_id,user_id)
);
create table bootik.bk_loyalty_memberships(
 id uuid primary key,organization_id uuid not null,app_id uuid not null,activity_id uuid not null,location_id uuid not null,customer_id uuid not null,actor uuid not null,
 rule_id uuid not null references bootik.bk_loyalty_rules(id),terms_version text not null,consent_reference text not null check(length(consent_reference) between 3 and 500),referrer_customer_id uuid,created_at timestamptz not null default clock_timestamp(),
 unique(organization_id,app_id,activity_id,location_id,customer_id,terms_version),check(customer_id<>referrer_customer_id),
 foreign key(customer_id,organization_id,activity_id,app_id) references bootik.bk_customers(id,organization_id,activity_id,app_id),
 foreign key(referrer_customer_id,organization_id,activity_id,app_id) references bootik.bk_customers(id,organization_id,activity_id,app_id),
 foreign key(activity_id,location_id,organization_id,app_id) references bootik.bk_activity_locations(activity_id,location_id,organization_id,app_id)
);
create table bootik.bk_loyalty_awards(
 id uuid primary key,checkout_id uuid not null references bootik.bk_cash_checkouts(id),rule_id uuid not null references bootik.bk_loyalty_rules(id),
 membership_id uuid not null references bootik.bk_loyalty_memberships(id),beneficiary_id uuid not null,actor uuid not null,kind text not null check(kind in ('purchase','referral')),
 original_points numeric not null check(original_points>0 and original_points=trunc(original_points)),expires_at timestamptz not null,created_at timestamptz not null default clock_timestamp(),
 unique(checkout_id,kind),unique(membership_id,kind,checkout_id)
);
create table bootik.bk_loyalty_redemptions(
 id uuid primary key,award_id uuid not null references bootik.bk_loyalty_awards(id),actor uuid not null,points bigint not null check(points>0),
 reference text not null check(length(reference) between 3 and 500),created_at timestamptz not null default clock_timestamp()
);
do $$ declare t text;begin foreach t in array array['bk_loyalty_rules','bk_loyalty_memberships','bk_loyalty_awards','bk_loyalty_redemptions'] loop
 execute format('alter table bootik.%I enable row level security',t);execute format('alter table bootik.%I force row level security',t);
 execute format('revoke all on bootik.%I from public,anon,authenticated',t);execute format('create policy bk_loyalty_runtime on bootik.%I to bootik_runtime using(true) with check(true)',t);
 execute format('grant select,insert on bootik.%I to bootik_runtime',t);
end loop;end $$;

create function bootik.bk_loyalty_amounts(p_org uuid,p_app uuid,p_site uuid,p_activity uuid)
returns table(award_id uuid,beneficiary_id uuid,checkout_id uuid,kind text,original_points numeric,adjusted_points numeric,redeemed_points numeric,available_points numeric,overused_points numeric,expires_at timestamptz)
language sql stable security invoker set search_path=pg_catalog,bootik as $$
 with calc as (
 select a.id,a.beneficiary_id,a.checkout_id,a.kind,a.original_points,a.expires_at,
 least(a.original_points,case when a.kind='purchase' then floor(greatest(0,c.total_fcfa-coalesce(ret.amount,0))/r.threshold_fcfa)*r.points_per_threshold
 when c.total_fcfa-coalesce(ret.amount,0)>=r.threshold_fcfa then r.referral_points else 0 end) as adjusted,
 coalesce(red.points,0) as redeemed
 from bootik.bk_loyalty_awards a join bootik.bk_loyalty_rules r on r.id=a.rule_id join bootik.bk_cash_checkouts c on c.id=a.checkout_id
 left join lateral(select sum(amount_fcfa) as amount from bootik.bk_customer_returns where checkout_id=c.id) ret on true
 left join lateral(select sum(points) as points from bootik.bk_loyalty_redemptions where award_id=a.id) red on true
 where (r.organization_id,r.app_id,r.location_id,r.activity_id)=(p_org,p_app,p_site,p_activity)
 )
 select id,beneficiary_id,checkout_id,kind,original_points,adjusted,redeemed,case when expires_at>now() then greatest(0,adjusted-redeemed) else 0 end,greatest(0,redeemed-adjusted),expires_at from calc;
$$;
create function bootik.bk_loyalty_action(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid,p_id uuid,p_data jsonb)
returns uuid language plpgsql security invoker set search_path=pg_catalog,bootik as $$
declare k text;rule bootik.bk_loyalty_rules%rowtype;prior_rule bootik.bk_loyalty_rules%rowtype;m bootik.bk_loyalty_memberships%rowtype;ref_m bootik.bk_loyalty_memberships%rowtype;prior_m bootik.bk_loyalty_memberships%rowtype;
 c bootik.bk_cash_checkouts%rowtype;aw bootik.bk_loyalty_awards%rowtype;red bootik.bk_loyalty_redemptions%rowtype;
 cid uuid;refid uuid;chk uuid;aid uuid;why text;tv text;tt text;threshold bigint;pts integer;rp integer;expiry integer;enabled boolean;net numeric;original numeric;available numeric;aggregate_available numeric;amount bigint;kind_award text;beneficiary uuid;expires timestamptz;phone1 text;phone2 text;
begin
 perform bootik.bk_assert_business_scope(p_org,p_app,p_actor,p_site,p_activity,'partners');
 if not exists(select 1 from bootik.bk_members where organization_id=p_org and app_id=p_app and user_id=p_actor and role='promoteur') then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
 k:=p_data->>'kind';if p_id is null or k is null or k not in ('rule','enroll','award','redeem') then raise exception 'BOOTIK_LOYALTY_INVALID';end if;
 -- Serialize site program operations; returns remain linked dynamically to the original checkout.
 perform pg_advisory_xact_lock(hashtextextended(p_org::text||':loyalty:'||p_site::text||p_activity::text,0));
 select * into rule from bootik.bk_loyalty_rules where (organization_id,app_id,location_id,activity_id)=(p_org,p_app,p_site,p_activity) order by created_at desc,id desc limit 1;
 if k='rule' then
  threshold:=(p_data->>'threshold_fcfa')::bigint;pts:=(p_data->>'points_per_threshold')::integer;rp:=(p_data->>'referral_points')::integer;expiry:=(p_data->>'expiry_days')::integer;enabled:=(p_data->>'enabled')::boolean;tv:=btrim(p_data->>'terms_version');tt:=btrim(p_data->>'terms_text');
  if tv is null or tt is null or length(tv) not between 1 and 80 or length(tt) not between 30 and 2000 then raise exception 'BOOTIK_LOYALTY_TERMS';end if;
  select * into prior_rule from bootik.bk_loyalty_rules where id=p_id and (organization_id,app_id)=(p_org,p_app);
  if found then if (prior_rule.actor,prior_rule.activity_id,prior_rule.location_id,prior_rule.enabled,prior_rule.threshold_fcfa,prior_rule.points_per_threshold,prior_rule.referral_points,prior_rule.expiry_days,prior_rule.terms_version,prior_rule.terms_text) is distinct from (p_actor,p_activity,p_site,enabled,threshold,pts,rp,expiry,tv,tt) then raise exception 'BOOTIK_IDEMPOTENCY_CONFLICT';end if;return prior_rule.id;end if;
  if exists(select 1 from bootik.bk_loyalty_rules where (organization_id,app_id,location_id,activity_id,terms_version)=(p_org,p_app,p_site,p_activity,tv) and terms_text<>tt) then raise exception 'BOOTIK_LOYALTY_TERMS_CONFLICT';end if;
  insert into bootik.bk_loyalty_rules(id,organization_id,app_id,activity_id,location_id,actor,enabled,threshold_fcfa,points_per_threshold,referral_points,expiry_days,terms_version,terms_text)
  values(p_id,p_org,p_app,p_activity,p_site,p_actor,enabled,threshold,pts,rp,expiry,tv,tt);return p_id;
 elsif k='enroll' then
  cid:=(p_data->>'customer_id')::uuid;why:=btrim(coalesce(p_data->>'consent_reference',''));refid:=nullif(p_data->>'referral_code','')::uuid;
  if cid is null or length(why) not between 3 and 500 then raise exception 'BOOTIK_LOYALTY_INVALID';end if;
  select * into prior_m from bootik.bk_loyalty_memberships where id=p_id and (organization_id,app_id)=(p_org,p_app);
  if found then
   if refid is not null then select customer_id into beneficiary from bootik.bk_loyalty_memberships where id=refid and (organization_id,app_id,location_id,activity_id)=(p_org,p_app,p_site,p_activity);if not found then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;end if;
   if (prior_m.actor,prior_m.activity_id,prior_m.location_id,prior_m.customer_id,prior_m.consent_reference,prior_m.referrer_customer_id,prior_m.terms_version) is distinct from (p_actor,p_activity,p_site,cid,why,beneficiary,p_data->>'terms_version') then raise exception 'BOOTIK_IDEMPOTENCY_CONFLICT';end if;return prior_m.id;
  end if;
  if rule.id is null or not rule.enabled or rule.terms_version is distinct from p_data->>'terms_version' then raise exception 'BOOTIK_LOYALTY_TERMS';end if;
  select regexp_replace(coalesce(phone,''),'[^0-9]','','g') into phone1 from bootik.bk_customers where id=cid and (organization_id,app_id,activity_id)=(p_org,p_app,p_activity) and status='active';
  if not found then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
  if refid is not null then
   select * into ref_m from bootik.bk_loyalty_memberships where id=refid and (organization_id,app_id,location_id,activity_id,terms_version)=(p_org,p_app,p_site,p_activity,rule.terms_version);
   if not found or ref_m.customer_id=cid or rule.referral_points=0 then raise exception 'BOOTIK_LOYALTY_REFERRAL_INVALID';end if;
   select regexp_replace(coalesce(phone,''),'[^0-9]','','g') into phone2 from bootik.bk_customers where id=ref_m.customer_id and (organization_id,app_id,activity_id)=(p_org,p_app,p_activity) and status='active';
   if not found or length(phone1)<9 or length(phone2)<9 or right(phone1,9)=right(phone2,9) or exists(select 1 from bootik.bk_loyalty_memberships where (organization_id,app_id,location_id,activity_id,customer_id)=(p_org,p_app,p_site,p_activity,cid)) or exists(select 1 from bootik.bk_cash_checkouts prior_checkout join bootik.bk_cash_sessions cs on cs.id=prior_checkout.session_id join bootik.bk_registers r on r.id=cs.register_id where prior_checkout.customer_id=cid and (r.organization_id,r.app_id,r.activity_id,r.location_id)=(p_org,p_app,p_activity,p_site)) then raise exception 'BOOTIK_LOYALTY_REFERRAL_INVALID';end if;
   beneficiary:=ref_m.customer_id;
  end if;
  insert into bootik.bk_loyalty_memberships(id,organization_id,app_id,activity_id,location_id,customer_id,actor,rule_id,terms_version,consent_reference,referrer_customer_id)
  values(p_id,p_org,p_app,p_activity,p_site,cid,p_actor,rule.id,rule.terms_version,why,beneficiary);return p_id;
 elsif k='award' then
  chk:=(p_data->>'checkout_id')::uuid;kind_award:=p_data->>'award_kind';
  if kind_award is null or kind_award not in ('purchase','referral') or chk is null then raise exception 'BOOTIK_LOYALTY_INVALID';end if;
  select c0.* into c from bootik.bk_cash_checkouts c0 join bootik.bk_cash_sessions cs on cs.id=c0.session_id join bootik.bk_registers r on r.id=cs.register_id where c0.id=chk and (r.organization_id,r.app_id,r.activity_id,r.location_id)=(p_org,p_app,p_activity,p_site) and c0.noncash_fcfa=0 and c0.credit_fcfa=0 and c0.cash_fcfa=c0.total_fcfa and c0.customer_id is not null;
  if not found then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
  select a.* into aw from bootik.bk_loyalty_awards a join bootik.bk_loyalty_rules rr on rr.id=a.rule_id where a.id=p_id and (rr.organization_id,rr.app_id,rr.location_id,rr.activity_id)=(p_org,p_app,p_site,p_activity);
  if found then if (aw.actor,aw.checkout_id,aw.kind) is distinct from (p_actor,chk,kind_award) then raise exception 'BOOTIK_IDEMPOTENCY_CONFLICT';end if;return aw.id;end if;
  if rule.id is null or not rule.enabled then raise exception 'BOOTIK_LOYALTY_DISABLED';end if;
  select * into rule from bootik.bk_loyalty_rules where (organization_id,app_id,location_id,activity_id)=(p_org,p_app,p_site,p_activity) and created_at<=c.created_at order by created_at desc,id desc limit 1;
  if not found or not rule.enabled then raise exception 'BOOTIK_LOYALTY_DISABLED';end if;
  select * into m from bootik.bk_loyalty_memberships where (organization_id,app_id,location_id,activity_id,customer_id,terms_version)=(p_org,p_app,p_site,p_activity,c.customer_id,rule.terms_version) and created_at<=c.created_at;
  if not found then raise exception 'BOOTIK_LOYALTY_NOT_ENROLLED';end if;
  select c.total_fcfa-coalesce(sum(amount_fcfa),0) into net from bootik.bk_customer_returns where checkout_id=chk;
  if net<rule.threshold_fcfa then raise exception 'BOOTIK_LOYALTY_INELIGIBLE';end if;
  expires:=c.created_at+make_interval(days=>rule.expiry_days);
  if expires<=now() then raise exception 'BOOTIK_LOYALTY_EXPIRED';end if;
  if kind_award='purchase' then beneficiary:=c.customer_id;original:=floor(c.total_fcfa::numeric/rule.threshold_fcfa)*rule.points_per_threshold;
  else
   beneficiary:=m.referrer_customer_id;original:=rule.referral_points;
   if beneficiary is null or original<=0 or exists(select 1 from bootik.bk_cash_checkouts c0 join bootik.bk_cash_sessions cs on cs.id=c0.session_id join bootik.bk_registers r on r.id=cs.register_id where c0.customer_id=c.customer_id and (r.organization_id,r.app_id,r.activity_id,r.location_id)=(p_org,p_app,p_activity,p_site) and (c0.created_at,c0.id)<(c.created_at,c.id)) then raise exception 'BOOTIK_LOYALTY_REFERRAL_INVALID';end if;
  end if;
  insert into bootik.bk_loyalty_awards(id,checkout_id,rule_id,membership_id,beneficiary_id,actor,kind,original_points,expires_at)
  values(p_id,chk,rule.id,m.id,beneficiary,p_actor,kind_award,original,expires);return p_id;
 else
  aid:=(p_data->>'award_id')::uuid;amount:=(p_data->>'points')::bigint;why:=btrim(coalesce(p_data->>'reference',''));
  if aid is null or amount is null or amount<=0 or length(why) not between 3 and 500 then raise exception 'BOOTIK_LOYALTY_INVALID';end if;
  select a.* into aw from bootik.bk_loyalty_awards a join bootik.bk_loyalty_rules rr on rr.id=a.rule_id where a.id=aid and (rr.organization_id,rr.app_id,rr.location_id,rr.activity_id)=(p_org,p_app,p_site,p_activity);
  if not found then raise exception 'BOOTIK_SCOPE_DENIED' using errcode='42501';end if;
  select * into red from bootik.bk_loyalty_redemptions where id=p_id and award_id=aid;
  if found then if (red.actor,red.points,red.reference) is distinct from (p_actor,amount,why) then raise exception 'BOOTIK_IDEMPOTENCY_CONFLICT';end if;return red.id;end if;
  select available_points into available from bootik.bk_loyalty_amounts(p_org,p_app,p_site,p_activity) where award_id=aid;
  select coalesce(sum(available_points-overused_points),0) into aggregate_available from bootik.bk_loyalty_amounts(p_org,p_app,p_site,p_activity) where beneficiary_id=aw.beneficiary_id;
  if amount>available or amount>aggregate_available then raise exception 'BOOTIK_LOYALTY_BALANCE';end if;
  insert into bootik.bk_loyalty_redemptions(id,award_id,actor,points,reference) values(p_id,aid,p_actor,amount,why);return p_id;
 end if;
end $$;
create function bootik.bk_loyalty_state(p_org uuid,p_app uuid,p_actor uuid,p_site uuid,p_activity uuid)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog,bootik as $$
declare answer jsonb;
begin
 perform bootik.bk_assert_business_scope(p_org,p_app,p_actor,p_site,p_activity,'partners');
 with current_rule as (select * from bootik.bk_loyalty_rules where (organization_id,app_id,location_id,activity_id)=(p_org,p_app,p_site,p_activity) order by created_at desc,id desc limit 1),
 amounts as (select * from bootik.bk_loyalty_amounts(p_org,p_app,p_site,p_activity)),
 customers as (
 select c.id,c.display_name,m.id as referral_code,m.terms_version,m.referrer_customer_id,coalesce(t.balance,0)::text as points_balance
 from bootik.bk_customers c left join lateral(select id,terms_version,referrer_customer_id from bootik.bk_loyalty_memberships where (organization_id,app_id,location_id,activity_id,customer_id)=(p_org,p_app,p_site,p_activity,c.id) order by created_at desc,id desc limit 1) m on true
 left join lateral(select sum(available_points-overused_points) as balance from amounts where beneficiary_id=c.id) t on true
 where (c.organization_id,c.app_id,c.activity_id)=(p_org,p_app,p_activity) and c.status='active' order by c.display_name,c.id limit 500
 ), awards as (
 select a.award_id,a.beneficiary_id,c.display_name,a.checkout_id,a.kind,a.original_points::text,a.adjusted_points::text,a.redeemed_points::text,a.available_points::text,a.overused_points::text,a.expires_at
 from amounts a join bootik.bk_customers c on c.id=a.beneficiary_id order by a.expires_at desc,a.award_id limit 200
 ), purchases as (
 select c.id,c.receipt_snapshot->>'number' as number,cu.display_name,c.total_fcfa::text as total_fcfa,c.created_at,
 exists(select 1 from bootik.bk_loyalty_awards where checkout_id=c.id and kind='purchase') as purchase_awarded,
 exists(select 1 from bootik.bk_loyalty_awards where checkout_id=c.id and kind='referral') as referral_awarded
 from bootik.bk_cash_checkouts c join bootik.bk_cash_sessions cs on cs.id=c.session_id join bootik.bk_registers r on r.id=cs.register_id join bootik.bk_customers cu on cu.id=c.customer_id
 where (r.organization_id,r.app_id,r.location_id,r.activity_id)=(p_org,p_app,p_site,p_activity) and c.noncash_fcfa=0 and c.credit_fcfa=0 and c.cash_fcfa=c.total_fcfa and c.total_fcfa>0
 order by c.created_at desc,c.id limit 100
 )
 select jsonb_build_object('rule',(select to_jsonb(current_rule)-'actor'-'organization_id'-'app_id' from current_rule),
 'customers',coalesce((select jsonb_agg(to_jsonb(customers) order by display_name,id) from customers),'[]'::jsonb),
 'awards',coalesce((select jsonb_agg(to_jsonb(awards) order by expires_at desc,award_id) from awards),'[]'::jsonb),
 'purchases',coalesce((select jsonb_agg(to_jsonb(purchases) order by created_at desc,id) from purchases),'[]'::jsonb)) into answer;
 return answer;
end $$;
revoke all on function bootik.bk_loyalty_amounts(uuid,uuid,uuid,uuid),bootik.bk_loyalty_action(uuid,uuid,uuid,uuid,uuid,uuid,jsonb),bootik.bk_loyalty_state(uuid,uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function bootik.bk_loyalty_amounts(uuid,uuid,uuid,uuid),bootik.bk_loyalty_action(uuid,uuid,uuid,uuid,uuid,uuid,jsonb),bootik.bk_loyalty_state(uuid,uuid,uuid,uuid,uuid) to bootik_runtime;
commit;
