-- Local candidate: review exact commercial collection. No external payment or reward execution.
begin;
create table kiosko_private.sale_settlements(
 org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,sale_id uuid not null,customer_id uuid not null,amount bigint not null check(amount>0 and amount<=9007199254740991),reference text not null check(length(reference) between 3 and 100),actor uuid not null references auth.users(id),reviewer uuid references auth.users(id),status text not null default 'declared' check(status in ('declared','reviewed_internal')),reviewed_at timestamptz,
 primary key(org_id,app_id,event_id),unique(org_id,app_id,sale_id),unique(org_id,app_id,site_id,reference),
 foreign key(org_id,app_id,sale_id) references kiosko_private.stock_movements(org_id,app_id,event_id),
 foreign key(org_id,app_id,site_id,customer_id) references kiosko_private.customers(org_id,app_id,site_id,customer_id),
 check((status='declared' and reviewer is null and reviewed_at is null) or (status='reviewed_internal' and reviewer is not null and reviewer<>actor and reviewed_at is not null)));
alter table kiosko_private.sale_settlements enable row level security;
revoke all on kiosko_private.sale_settlements from public,anon,authenticated;
create function kiosko_private.declare_sale_settlement(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_sale uuid,p_customer uuid,p_amount bigint,p_reference text) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare r kiosko_private.sale_settlements%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_sale is null or p_customer is null or p_amount is null or p_amount<=0 or p_reference is null or length(trim(p_reference)) not between 3 and 100 or not exists(select 1 from kiosko_private.stock_movements where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_sale and kind='sale' and total=p_amount) then raise exception 'invalid_settlement' using errcode='22023';end if;
 insert into kiosko_private.sale_settlements(org_id,app_id,site_id,event_id,sale_id,customer_id,amount,reference,actor) values(p_org,p_app,p_site,p_id,p_sale,p_customer,p_amount,trim(p_reference),auth.uid()) on conflict(org_id,app_id,event_id) do nothing;
 select * into r from kiosko_private.sale_settlements where org_id=p_org and app_id=p_app and event_id=p_id;
 if r.site_id<>p_site or r.actor<>auth.uid() or r.sale_id<>p_sale or r.customer_id<>p_customer or r.amount<>p_amount or r.reference<>trim(p_reference) then raise exception 'event_conflict' using errcode='23505';end if;
 return to_jsonb(r)||jsonb_build_object('external_payment_verified',false);
end $$;
create function kiosko_private.review_sale_settlement(p_org uuid,p_app uuid,p_site uuid,p_id uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare r kiosko_private.sale_settlements%rowtype;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into r from kiosko_private.sale_settlements where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_id for update;
 if not found then raise exception 'settlement_missing' using errcode='P0002';end if;
 if not kiosko_private.owner_scope(p_org,p_app,p_site) or r.actor=auth.uid() then raise exception 'scope_denied' using errcode='42501';end if;
 if r.status='reviewed_internal' then if r.reviewer<>auth.uid() then raise exception 'event_conflict' using errcode='23505';end if;else
 update kiosko_private.sale_settlements set reviewer=auth.uid(),status='reviewed_internal',reviewed_at=clock_timestamp() where org_id=p_org and app_id=p_app and event_id=p_id returning * into r;end if;
 return to_jsonb(r)||jsonb_build_object('external_payment_verified',false);
end $$;
create function kiosko_private.reward_candidate(p_org uuid,p_app uuid,p_site uuid,p_settlement uuid,p_rule uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare s kiosko_private.sale_settlements%rowtype;r kiosko_private.loyalty_rules%rowtype;allowed boolean;points numeric:=0;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into s from kiosko_private.sale_settlements where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_settlement;if not found then raise exception 'settlement_missing' using errcode='P0002';end if;
 select * into r from kiosko_private.loyalty_rules where org_id=p_org and app_id=p_app and site_id=p_site and rule_id=p_rule;if not found then raise exception 'rule_missing' using errcode='P0002';end if;
 select consent into allowed from kiosko_private.loyalty_consents where org_id=p_org and app_id=p_app and site_id=p_site and customer_id=s.customer_id and rule_id=p_rule order by recorded_at desc,event_id desc limit 1;
 if s.status='reviewed_internal' and coalesce(allowed,false) then points:=floor(s.amount::numeric/r.threshold_xaf)*r.points_per_threshold;end if;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'settlement_id',p_settlement,'rule_id',p_rule,'candidate_points',points::text,'consent_current',coalesce(allowed,false),'status','candidate_only','awarded',false,'external_payment_verified',false);
end $$;
create table kiosko_private.referral_links(app_id uuid not null,referrer_org uuid not null,referred_org uuid not null,registered_at timestamptz not null default clock_timestamp(),primary key(app_id,referred_org),check(referrer_org<>referred_org),foreign key(referrer_org,app_id) references famille_core.organization_apps(organization_id,app_id),foreign key(referred_org,app_id) references famille_core.organization_apps(organization_id,app_id));
alter table kiosko_private.referral_links enable row level security;
revoke all on kiosko_private.referral_links from public,anon,authenticated;
create function kiosko_private.referral_snapshot(p_org uuid,p_app uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 perform kiosko_private.billing_snapshot(p_org,p_app);
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'registered_count',(select count(*) from kiosko_private.referral_links where app_id=p_app and referrer_org=p_org),'eligible_review_count',(select count(*) from kiosko_private.referral_links r where r.app_id=p_app and r.referrer_org=p_org and exists(select 1 from famille_core.subscriptions s join famille_core.payment_intents i on i.subscription_id=s.id join famille_core.payment_matches m on m.payment_intent_id=i.id where s.organization_id=r.referred_org and s.app_id=p_app and i.status='matched' and m.status='confirmed' and m.verified_by is not null and m.verified_at>=r.registered_at and m.amount_fcfa=i.expected_amount_fcfa and not exists(select 1 from famille_core.subscriptions old join famille_core.payment_intents oi on oi.subscription_id=old.id join famille_core.payment_matches om on om.payment_intent_id=oi.id where old.organization_id=r.referred_org and old.app_id=p_app and oi.status='matched' and om.status='confirmed' and om.verified_at<r.registered_at))),'reward_issued',false,'status','review_only');
end $$;
revoke all on function kiosko_private.declare_sale_settlement(uuid,uuid,uuid,uuid,uuid,uuid,bigint,text),kiosko_private.review_sale_settlement(uuid,uuid,uuid,uuid),kiosko_private.reward_candidate(uuid,uuid,uuid,uuid,uuid),kiosko_private.referral_snapshot(uuid,uuid) from public,anon,authenticated;
grant execute on function kiosko_private.declare_sale_settlement(uuid,uuid,uuid,uuid,uuid,uuid,bigint,text),kiosko_private.review_sale_settlement(uuid,uuid,uuid,uuid),kiosko_private.reward_candidate(uuid,uuid,uuid,uuid,uuid),kiosko_private.referral_snapshot(uuid,uuid) to authenticated;
commit;
