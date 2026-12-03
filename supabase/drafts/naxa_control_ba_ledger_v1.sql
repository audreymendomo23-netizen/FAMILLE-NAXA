-- B4/B6 candidate only. Owner-only staging; no Data API writer or production migration.
begin;
create table naxa_control_private.ba_plan_tiers(
 plan_id uuid primary key references famille_core.plans(id),
 tier text not null check(tier in ('access','premium')),
 mapping_reference text not null check(length(btrim(mapping_reference)) between 1 and 160)
);
create table naxa_control_private.ba_renewal_quotes(
 intent_id uuid primary key references famille_core.payment_intents(id),
 subscription_id uuid not null references famille_core.subscriptions(id),
 app_id uuid not null references famille_core.applications(id),
 plan_id uuid not null references famille_core.plans(id),
 ambassador_id uuid not null references naxa_control_private.operators(user_id),
 policy_version text not null check(policy_version='ba-renewal-caps-20261203-v2'),
 tier text not null check(tier in ('access','premium')),
 base_fcfa bigint not null check(base_fcfa>0),
 discount_fcfa bigint not null check(discount_fcfa>0 and discount_fcfa<=case tier when 'access' then 500 else 1000 end),
 payable_fcfa bigint not null check(payable_fcfa>0 and payable_fcfa=base_fcfa-discount_fcfa),
 commission_fcfa bigint not null check(commission_fcfa>=0 and commission_fcfa<=case tier when 'access' then 300 else 600 end),
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null check(expires_at>created_at)
);
-- Only an explicitly qualified canonical adapter may eventually insert this evidence.
-- Empty by default; no grant to clients or service_role in this candidate.
create table naxa_control_private.ba_renewal_evidence(
 intent_id uuid primary key references naxa_control_private.ba_renewal_quotes(intent_id),
 match_id uuid not null unique references famille_core.payment_matches(id),
 app_id uuid not null references famille_core.applications(id),
 subscription_id uuid not null references famille_core.subscriptions(id),
 plan_id uuid not null references famille_core.plans(id),
 ambassador_id uuid not null references naxa_control_private.operators(user_id),
 event_reference text not null check(length(btrim(event_reference)) between 1 and 160),
 prior_paid_at timestamptz not null,
 applied_at timestamptz not null check(applied_at>prior_paid_at),
 paid_until timestamptz not null check(paid_until>applied_at),
 eligibility_reference text not null check(length(btrim(eligibility_reference)) between 1 and 160),
 eligible_at_payment boolean not null,
 unique(app_id,event_reference)
);
create table naxa_control_private.ba_commission_ledger(
 intent_id uuid primary key references naxa_control_private.ba_renewal_quotes(intent_id),
 match_id uuid not null unique references famille_core.payment_matches(id),
 app_id uuid not null references famille_core.applications(id),
 event_reference text not null,
 ambassador_id uuid not null references naxa_control_private.operators(user_id),
 received_fcfa bigint not null check(received_fcfa>0),
 commission_fcfa bigint not null check(commission_fcfa>=0 and commission_fcfa<=received_fcfa),
 recorded_at timestamptz not null default clock_timestamp(),
 unique(app_id,event_reference)
);
alter table naxa_control_private.ba_plan_tiers enable row level security;
alter table naxa_control_private.ba_renewal_quotes enable row level security;
alter table naxa_control_private.ba_renewal_evidence enable row level security;
alter table naxa_control_private.ba_commission_ledger enable row level security;
revoke all on naxa_control_private.ba_plan_tiers,naxa_control_private.ba_renewal_quotes,naxa_control_private.ba_renewal_evidence,naxa_control_private.ba_commission_ledger from public,anon,authenticated,service_role;
create function naxa_control_private.ba_freeze_quote(p_intent uuid,p_ba uuid) returns uuid
language plpgsql set search_path=pg_catalog as $$
declare i famille_core.payment_intents%rowtype; s famille_core.subscriptions%rowtype;
 p famille_core.plans%rowtype; q naxa_control_private.ba_renewal_quotes%rowtype;
 t text; d numeric; c numeric; e bigint;
begin
 select * into i from famille_core.payment_intents where id=p_intent for update;
 if not found then raise exception 'BA_UNKNOWN_INTENT';end if;
 select * into q from naxa_control_private.ba_renewal_quotes where intent_id=p_intent;
 if found then
  if q.ambassador_id is distinct from p_ba then raise exception 'BA_QUOTE_CONFLICT';end if;
  return q.intent_id;
 end if;
 if i.status<>'pending' or i.expires_at is null or i.expires_at<=clock_timestamp() or exists(select 1 from famille_core.payment_matches where payment_intent_id=i.id) then raise exception 'BA_QUOTE_NOT_OPEN';end if;
 select * into strict s from famille_core.subscriptions where id=i.subscription_id;
 select * into strict p from famille_core.plans where id=s.plan_id and app_id=s.app_id and status='active';
 select tier into t from naxa_control_private.ba_plan_tiers where plan_id=p.id;
 if t is null then raise exception 'BA_TIER_UNAPPROVED';end if;
 if not exists(select 1 from famille_core.applications where id=s.app_id and status='active') or not exists(select 1 from naxa_control_private.operators o join naxa_control_private.operator_app_scopes g on g.user_id=o.user_id where o.user_id=p_ba and o.role_code='brand_ambassador' and o.active and g.app_id=s.app_id and g.revoked_at is null) then raise exception 'BA_SCOPE_DENIED';end if;
 d:=least(p.amount_fcfa::numeric*0.15,case t when 'access' then 500 else 1000 end);
 if d<>trunc(d) then raise exception 'ROUNDING_REQUIRED';end if;
 e:=p.amount_fcfa-d::bigint;
 c:=least(e::numeric*0.10,case t when 'access' then 300 else 600 end);
 if c<>trunc(c) then raise exception 'ROUNDING_REQUIRED';end if;
 if d<=0 or e<=0 or e<>i.expected_amount_fcfa then raise exception 'BA_PRICE_MISMATCH';end if;
 insert into naxa_control_private.ba_renewal_quotes(intent_id,subscription_id,app_id,plan_id,ambassador_id,policy_version,tier,base_fcfa,discount_fcfa,payable_fcfa,commission_fcfa,expires_at)
 values(i.id,s.id,s.app_id,p.id,p_ba,'ba-renewal-caps-20261203-v2',t,p.amount_fcfa,d::bigint,e,c::bigint,i.expires_at);
 return i.id;
end $$;
create function naxa_control_private.ba_record_commission(p_intent uuid) returns uuid
language plpgsql set search_path=pg_catalog as $$
declare i famille_core.payment_intents%rowtype; q naxa_control_private.ba_renewal_quotes%rowtype;
 e naxa_control_private.ba_renewal_evidence%rowtype; m famille_core.payment_matches%rowtype;
 l naxa_control_private.ba_commission_ledger%rowtype;
begin
 select * into i from famille_core.payment_intents where id=p_intent for update;
 if not found then raise exception 'BA_UNKNOWN_INTENT';end if;
 select * into q from naxa_control_private.ba_renewal_quotes where intent_id=p_intent;
 if not found then raise exception 'BA_MISSING_QUOTE';end if;
 select * into e from naxa_control_private.ba_renewal_evidence where intent_id=p_intent;
 if not found then raise exception 'BA_CANONICAL_EVIDENCE_REQUIRED';end if;
 select * into l from naxa_control_private.ba_commission_ledger where intent_id=p_intent;
 if found then
  if l.match_id<>e.match_id or l.event_reference<>e.event_reference then raise exception 'BA_LEDGER_CONFLICT';end if;
  return l.intent_id;
 end if;
 select * into m from famille_core.payment_matches where id=e.match_id for update;
 if not found or i.status<>'matched' or i.subscription_id<>q.subscription_id or i.expected_amount_fcfa<>q.payable_fcfa or m.payment_intent_id<>i.id or m.status<>'confirmed' or m.amount_fcfa<>q.payable_fcfa or m.verified_by is null or m.verified_at is null or m.occurred_at is null or m.occurred_at<q.created_at or m.occurred_at>q.expires_at or m.occurred_at>m.verified_at or m.verified_at>e.applied_at or e.applied_at>clock_timestamp() or (select count(*) from famille_core.payment_matches where payment_intent_id=i.id and status='confirmed')<>1 then raise exception 'BA_PAYMENT_UNVERIFIED';end if;
 if e.app_id<>q.app_id or e.subscription_id<>q.subscription_id or e.plan_id<>q.plan_id or e.ambassador_id<>q.ambassador_id or e.eligible_at_payment is not true or e.prior_paid_at>=m.occurred_at then raise exception 'BA_RENEWAL_UNVERIFIED';end if;
 insert into naxa_control_private.ba_commission_ledger(intent_id,match_id,app_id,event_reference,ambassador_id,received_fcfa,commission_fcfa)
 values(i.id,m.id,q.app_id,e.event_reference,q.ambassador_id,m.amount_fcfa,q.commission_fcfa);
 return i.id;
end $$;
revoke all on function naxa_control_private.ba_freeze_quote(uuid,uuid),naxa_control_private.ba_record_commission(uuid) from public,anon,authenticated,service_role;
commit;
