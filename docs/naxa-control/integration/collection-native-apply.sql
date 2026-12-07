-- Closed integration candidate, invoked only inside a trusted transaction after
-- independent credit verification, native account eligibility and current KYC/hold checks.
-- No grant to browser, service_role or unauthenticated clients.
begin;
create function naxa_control_private.collection_apply_native_subscription(p_evidence uuid) returns text
language plpgsql set search_path=pg_catalog as $$
declare i naxa_control_private.collection_native_intent%rowtype;
 e naxa_control_private.collection_credit_evidence%rowtype;
 q naxa_control_private.collection_application_queue%rowtype;
 z public.zp_subscription_intents%rowtype;
 l public.ly_bill_intent%rowtype;
  bootik_intent bootik.bk_payment_intents%rowtype;
 receiver_version naxa_control_private.collection_receiver_versions%rowtype;
 pid uuid; event_key text; native_event text;
begin
 select * into q from naxa_control_private.collection_application_queue where evidence_id=p_evidence for update;
 if not found then raise exception 'NO_VERIFIED_CLAIM' using errcode='22023';end if;
 select n.* into strict i from naxa_control_private.collection_credit_claim c join naxa_control_private.collection_native_intent n on n.id=c.intent_id where c.evidence_id=p_evidence;
 select * into strict e from naxa_control_private.collection_credit_evidence where id=p_evidence;
 if q.state='applied' then return q.native_event_id;end if;
 if i.purpose<>'subscription' or i.product not in ('zipple','loyable','bootik') then raise exception 'NATIVE_ADAPTER_UNAVAILABLE' using errcode='55000';end if;
 if i.product='zipple' then
  select * into z from public.zp_subscription_intents where id=i.native_id for update;
  if not found or z.provider<>e.provider or z.amount_xaf<>e.amount_fcfa or z.created_at<>i.created_at or z.status not in ('pending','confirmed') then raise exception 'NATIVE_INTENT_MISMATCH' using errcode='22023';end if;
  if exists(select 1 from public.zp_subscription_intents x where x.id<>z.id and x.provider=e.provider and x.provider_reference=e.reference and x.status='confirmed') then raise exception 'NATIVE_REFERENCE_ALREADY_USED' using errcode='23505';end if;
  if e.amount_fcfa>2147483647 then raise exception 'NATIVE_AMOUNT_INVALID' using errcode='22023';end if;
  pid:=public.zp_confirm_subscription(z.id,e.provider,e.reference,e.amount_fcfa::integer,'XAF');
  if pid is null or not exists(select 1 from public.zp_subscription_intents x join public.zp_subscription_periods p on p.id=x.period_id and p.org_id=x.org_id where x.id=z.id and x.status='confirmed' and x.provider_reference=e.reference and p.id=pid and p.plan=x.plan and p.cadence=x.cadence and p.ends_at>p.starts_at) then raise exception 'NATIVE_CONFIRMATION_MISSING';end if;
  native_event:='zipple:'||pid::text;
 elsif i.product='bootik' then
  select * into bootik_intent from bootik.bk_payment_intents where id=i.native_id for update;
  select * into strict receiver_version from naxa_control_private.collection_receiver_versions where id=i.destination_version;
  if bootik_intent.id is null or bootik_intent.channel<>e.provider or bootik_intent.amount_fcfa<>e.amount_fcfa or bootik_intent.created_at<>i.created_at or bootik_intent.state not in ('awaiting_verification','confirmed') or bootik_intent.destination<>receiver_version.phone then raise exception 'NATIVE_INTENT_MISMATCH' using errcode='22023';end if;
  if not exists(select 1 from bootik.bk_payer_proofs p join bootik.bk_merchant_proofs m on m.channel=p.channel and m.reference=p.reference where p.intent_id=bootik_intent.id and p.channel=e.provider and p.reference=e.reference and p.amount_fcfa=e.amount_fcfa and p.destination=bootik_intent.destination and m.amount_fcfa=e.amount_fcfa and m.destination=bootik_intent.destination and m.evidence_sha<>p.evidence_sha and abs(extract(epoch from (m.provider_at-e.occurred_at)))<=1800) then raise exception 'NATIVE_PROOF_MISMATCH' using errcode='22023';end if;
  pid:=bootik.bk_reconcile_subscription(bootik_intent.id);
  if pid is null or not exists(select 1 from bootik.bk_payment_intents x join bootik.bk_paid_periods p on p.id=x.paid_period_id and p.organization_id=x.organization_id and p.app_id=x.app_id where x.id=bootik_intent.id and x.state='confirmed' and p.id=pid and p.provider_reference=e.provider||':'||e.reference and p.amount_fcfa=e.amount_fcfa and p.plan=x.plan and p.revoked_at is null and p.ends_at>p.starts_at) then raise exception 'NATIVE_CONFIRMATION_MISSING';end if;
  native_event:='bootik:'||pid::text;
 else
  select * into l from public.ly_bill_intent where id=i.native_id for update;
  if not found or l.channel<>e.provider or l.amount<>e.amount_fcfa or l.created_at<>i.created_at or l.status not in ('pending','confirmed') then raise exception 'NATIVE_INTENT_MISMATCH' using errcode='22023';end if;
  if not exists(select 1 from public.ly_bill_declaration d where d.intent_id=l.id and d.channel=e.provider and d.reference=e.reference and d.payer=e.payer_phone and abs(extract(epoch from (d.occurred_at-e.occurred_at)))<=1800) then raise exception 'NATIVE_DECLARATION_MISMATCH' using errcode='22023';end if;
  event_key:='my-naxa:'||p_evidence::text;
  if not public.ly_bill_confirm(l.id,event_key,e.provider,e.reference,e.amount_fcfa) then raise exception 'NATIVE_CONFIRMATION_REFUSED';end if;
  if not exists(select 1 from public.ly_bill_intent x join public.ly_bill_payment p on p.intent_id=x.id join public.ly_bill_period b on b.intent_id=x.id and b.org_id=x.org_id where x.id=l.id and x.status='confirmed' and p.event_id=event_key and p.channel=e.provider and p.provider_ref=e.reference and p.amount=e.amount_fcfa and b.amount=e.amount_fcfa and b.plan=x.plan and b.ends_at>b.starts_at) then raise exception 'NATIVE_CONFIRMATION_MISSING';end if;
  native_event:='loyable:'||event_key;
 end if;
 update naxa_control_private.collection_application_queue set state='applied',native_event_id=native_event,applied_at=clock_timestamp() where evidence_id=p_evidence;
 return native_event;
end $$;
revoke all on function naxa_control_private.collection_apply_native_subscription(uuid) from public,anon,authenticated,service_role;
commit;
