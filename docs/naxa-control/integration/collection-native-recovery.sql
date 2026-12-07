-- Reconcile already-confirmed native payments, without generating credit proof,
-- creating a period or calling an endpoint with synthetic device credentials.
begin;
create function naxa_control_private.collection_recover_native_subscription(p_evidence uuid) returns text
language plpgsql set search_path=pg_catalog as $$
declare v_intent naxa_control_private.collection_native_intent%rowtype;
 v_credit naxa_control_private.collection_credit_evidence%rowtype;
 v_queue naxa_control_private.collection_application_queue%rowtype;
 v_destination naxa_control_private.collection_receiver_versions%rowtype;
 v_event text; v_count bigint;
begin
 select * into v_queue from naxa_control_private.collection_application_queue where evidence_id=p_evidence for update;
 if not found then raise exception 'NO_VERIFIED_CLAIM' using errcode='22023';end if;
 select n.* into strict v_intent from naxa_control_private.collection_credit_claim c join naxa_control_private.collection_native_intent n on n.id=c.intent_id where c.evidence_id=p_evidence;
 select * into strict v_credit from naxa_control_private.collection_credit_evidence where id=p_evidence;
 select * into strict v_destination from naxa_control_private.collection_receiver_versions where id=v_intent.destination_version;
 if v_intent.purpose<>'subscription' or v_intent.product not in ('grillad','naxa-services') then raise exception 'NATIVE_ADAPTER_UNAVAILABLE' using errcode='55000';end if;
 if v_queue.state='applied' then return v_queue.native_event_id;end if;
 if v_intent.product='naxa-services' then
  select min('naxa-services:'||p.id::text),count(*) into v_event,v_count
  from public.ns_subscription_intents n
  join public.ns_subscription_credit_proofs p on p.intent_id=n.id
  join public.ns_subscriptions s on s.org_id=n.org_id
  where n.id=v_intent.native_id and n.status='confirmed' and n.created_at=v_intent.created_at
    and n.channel=v_credit.provider and n.amount_xaf=v_credit.amount_fcfa
    and n.transaction_reference=v_credit.reference and n.payer_number=v_credit.payer_phone
    and n.destination_reference=v_destination.phone and n.merchant_code=v_destination.merchant_code
    and p.channel=n.channel and p.transaction_reference=n.transaction_reference and p.amount_xaf=n.amount_xaf
    and p.payer_number=n.payer_number and p.destination_reference=n.destination_reference
    and p.payload_sha256~'^[0-9a-f]{64}$' and p.payload_sha256<>n.payer_sha256
    and abs(extract(epoch from(p.occurred_at-v_credit.occurred_at)))<=300
    and n.confirmed_at is not null and n.receipt_number is not null
    and n.period_end_exclusive>n.period_start and s.period_end_exclusive>=n.period_end_exclusive;
 else
  select min('grillad:'||m.id::text),count(*) into v_event,v_count
  from famille_core.payment_intents i
  join grillad_private.renewal_payment_links link on link.intent_id=i.id
  join grillad_private.central_requests q on q.id=link.request_id
  join grillad_private.subscription_intent_destinations d on d.intent=i.id
  join grillad_private.subscription_proofs debit on debit.intent=i.id and debit.level=1
  join grillad_private.subscription_proofs credit on credit.intent=i.id and credit.level=2
  join famille_core.payment_matches m on m.payment_intent_id=i.id and m.id::text=q.resolution
  join famille_core.subscriptions s on s.id=i.subscription_id and s.organization_id=q.org
  join famille_core.applications a on a.id=s.app_id and a.code='grillad'
  where i.id=v_intent.native_id and i.status='matched' and q.status='processed' and q.kind='renewal'
    and i.created_at=v_intent.created_at and i.channel=v_credit.provider and i.expected_amount_fcfa=v_credit.amount_fcfa and i.currency='FCFA'
    and d.channel=i.channel and d.reference=v_destination.phone
    and debit.actor=q.actor and credit.actor<>debit.actor
    and debit.channel=i.channel and credit.channel=i.channel and debit.destination=d.reference and credit.destination=d.reference
    and debit.normalized_reference=v_credit.reference and credit.normalized_reference=v_credit.reference
    and debit.amount=v_credit.amount_fcfa and credit.amount=v_credit.amount_fcfa
    and debit.payer_tail=v_credit.payer_phone and credit.payer_tail=v_credit.payer_phone
    and debit.evidence_hash<>credit.evidence_hash and link.evidence_hash=credit.evidence_hash
    and abs(extract(epoch from(debit.occurred_at-credit.occurred_at)))<=300
    and abs(extract(epoch from(credit.occurred_at-v_credit.occurred_at)))<=300
    and m.status='confirmed' and m.provider=i.channel and m.transaction_reference=credit.reference
    and m.amount_fcfa=credit.amount and m.verified_by=credit.actor and m.occurred_at=credit.occurred_at
    and s.ends_at>s.starts_at;
 end if;
 if v_event is null or v_count<>1 then raise exception 'NATIVE_CONFIRMATION_PENDING' using errcode='55000';end if;
 update naxa_control_private.collection_application_queue set state='applied',native_event_id=v_event,applied_at=clock_timestamp() where evidence_id=p_evidence;
 return v_event;
end $$;
revoke all on function naxa_control_private.collection_recover_native_subscription(uuid) from public,anon,authenticated,service_role;
commit;
