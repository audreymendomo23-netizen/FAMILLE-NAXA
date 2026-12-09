-- Local internal points only; no LOYABLE redemption, cash reward or subscription credit.
begin;
create table kiosko_private.loyalty_awards(org_id uuid not null,app_id uuid not null,site_id uuid not null,event_id uuid not null,settlement_id uuid not null,rule_id uuid not null,customer_id uuid not null,points bigint not null check(points between 1 and 9007199254740991),actor uuid not null references auth.users(id),created_at timestamptz not null default clock_timestamp(),expires_at timestamptz not null,primary key(org_id,app_id,event_id),unique(org_id,app_id,settlement_id),foreign key(org_id,app_id,settlement_id) references kiosko_private.sale_settlements(org_id,app_id,event_id),foreign key(org_id,app_id,site_id,rule_id) references kiosko_private.loyalty_rules(org_id,app_id,site_id,rule_id),foreign key(org_id,app_id,site_id,customer_id) references kiosko_private.customers(org_id,app_id,site_id,customer_id),check(expires_at>created_at));
alter table kiosko_private.loyalty_awards enable row level security;
revoke all on kiosko_private.loyalty_awards from public,anon,authenticated;
create function kiosko_private.award_loyalty(p_org uuid,p_app uuid,p_site uuid,p_id uuid,p_settlement uuid,p_rule uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog as $body$
declare s kiosko_private.sale_settlements%rowtype;r kiosko_private.loyalty_rules%rowtype;w kiosko_private.loyalty_awards%rowtype;eligible jsonb;n numeric;
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 if p_id is null or p_rule is null or p_settlement is null then raise exception 'invalid_award' using errcode='22023';end if;
 select * into s from kiosko_private.sale_settlements where org_id=p_org and app_id=p_app and site_id=p_site and event_id=p_settlement for update;
 if not found or s.status<>'reviewed_internal' or s.reviewer<>auth.uid() then raise exception 'review_required' using errcode='42501';end if;
 perform 1 from kiosko_private.customers where org_id=p_org and app_id=p_app and site_id=p_site and customer_id=s.customer_id for update;
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 select * into w from kiosko_private.loyalty_awards where org_id=p_org and app_id=p_app and (event_id=p_id or settlement_id=p_settlement);
 if found then if w.event_id<>p_id or w.settlement_id<>p_settlement or w.rule_id<>p_rule or w.actor<>auth.uid() or w.site_id<>p_site then raise exception 'event_conflict' using errcode='23505';end if;
 else
  eligible:=kiosko_private.reward_candidate(p_org,p_app,p_site,p_settlement,p_rule);n:=(eligible->>'candidate_points')::numeric;
  if n not between 1 and 9007199254740991 or eligible->>'consent_current'<>'true' then raise exception 'reward_ineligible' using errcode='22023';end if;
  select * into r from kiosko_private.loyalty_rules where org_id=p_org and app_id=p_app and site_id=p_site and rule_id=p_rule;
  insert into kiosko_private.loyalty_awards(org_id,app_id,site_id,event_id,settlement_id,rule_id,customer_id,points,actor,expires_at) values(p_org,p_app,p_site,p_id,p_settlement,p_rule,s.customer_id,n::bigint,auth.uid(),clock_timestamp()+make_interval(days=>r.expiry_days)) returning * into w;
 end if;
 return to_jsonb(w)||jsonb_build_object('status','awarded_internal','cash_value_xaf','0','external_reward_issued',false);
end $body$;
create function kiosko_private.loyalty_award_snapshot(p_org uuid,p_app uuid,p_site uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $body$
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'rows',coalesce((select jsonb_agg(to_jsonb(q)) from (select event_id,customer_id,settlement_id,rule_id,points::text as points,expires_at,expires_at>now() as unexpired from kiosko_private.loyalty_awards where org_id=p_org and app_id=p_app and site_id=p_site order by created_at desc,event_id limit 100)q),'[]'::jsonb),'redemption_available',false);
end $body$;
-- Canonical connector proof is supplied by a trusted integration worker, never a client. Empty registry means unavailable.
create table kiosko_private.connector_registry(org_id uuid not null,app_id uuid not null,site_id uuid not null,kind text not null check(kind in ('loyable','naxa_security')),remote_app uuid not null,verified_at timestamptz not null,valid_until timestamptz not null,enabled boolean not null default false,primary key(org_id,app_id,site_id,kind),foreign key(org_id,app_id,site_id) references kiosko_private.treasury(org_id,app_id,site_id),foreign key(org_id,remote_app) references famille_core.organization_apps(organization_id,app_id),check(valid_until>verified_at and remote_app<>app_id));
alter table kiosko_private.connector_registry enable row level security;
revoke all on kiosko_private.connector_registry from public,anon,authenticated;
create function kiosko_private.connector_snapshot(p_org uuid,p_app uuid,p_site uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $body$
begin
 if not kiosko_private.owner_scope(p_org,p_app,p_site) then raise exception 'scope_denied' using errcode='42501';end if;
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'site_id',p_site,'rows',(select jsonb_agg(jsonb_build_object('kind',k.kind,'authorization',case when exists(select 1 from kiosko_private.connector_registry r join famille_core.applications a on a.id=r.remote_app join famille_core.organization_apps oa on oa.organization_id=r.org_id and oa.app_id=r.remote_app where r.org_id=p_org and r.app_id=p_app and r.site_id=p_site and r.kind=k.kind and r.enabled and r.verified_at<=now() and r.valid_until>now() and a.code=k.kind and a.status='active' and oa.status='active') then 'verified_configuration' else 'unavailable' end,'transport_available',false)) from (values('loyable'),('naxa_security'))k(kind)));
end $body$;
create function kiosko_private.billing_history(p_org uuid,p_app uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $body$
begin
 perform kiosko_private.billing_snapshot(p_org,p_app);
 return jsonb_build_object('org_id',p_org,'app_id',p_app,'source','famille_core','rows',coalesce((select jsonb_agg(to_jsonb(q)) from(select i.id,i.expected_amount_fcfa::text as amount_xaf,i.channel,i.status,i.created_at,i.expires_at,(i.status='matched' and (select count(*) from famille_core.payment_matches m where m.payment_intent_id=i.id and m.status='confirmed')=1 and exists(select 1 from famille_core.payment_matches m where m.payment_intent_id=i.id and m.status='confirmed' and m.verified_by is not null and m.verified_at is not null and m.amount_fcfa=i.expected_amount_fcfa)) as verified from famille_core.payment_intents i join famille_core.subscriptions s on s.id=i.subscription_id where s.organization_id=p_org and s.app_id=p_app order by i.created_at desc,i.id limit 100)q),'[]'::jsonb),'submission_available',false);
end $body$;
revoke all on function kiosko_private.award_loyalty(uuid,uuid,uuid,uuid,uuid,uuid),kiosko_private.loyalty_award_snapshot(uuid,uuid,uuid),kiosko_private.connector_snapshot(uuid,uuid,uuid),kiosko_private.billing_history(uuid,uuid) from public,anon,authenticated;
grant execute on function kiosko_private.award_loyalty(uuid,uuid,uuid,uuid,uuid,uuid),kiosko_private.loyalty_award_snapshot(uuid,uuid,uuid),kiosko_private.connector_snapshot(uuid,uuid,uuid),kiosko_private.billing_history(uuid,uuid) to authenticated;
commit;
