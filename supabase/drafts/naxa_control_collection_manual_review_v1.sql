-- Reuse native payment declarations and independent operator credit reviews.
-- A recorded match is not a paid subscription: native activation remains separately gated.
begin;
set local lock_timeout='2s';
set local statement_timeout='30s';
create function naxa_control_private.collection_declared_subscriptions() returns table(product text,native_id uuid,actor_id uuid,org_id uuid,provider text,reference text,payer_phone text,amount_fcfa bigint,created_at timestamptz,expires_at timestamptz,declared_at timestamptz)
language sql stable set search_path=pg_catalog as $$
 select 'loyable'::text,i.id,a.auth_user_id,i.org_id,i.channel,d.reference,d.payer,i.amount::bigint,i.created_at,i.created_at+interval '24 hours',d.occurred_at
 from public.ly_bill_intent i join public.ly_bill_declaration d on d.intent_id=i.id and d.channel=i.channel join public.ly_auth_accounts a on a.id=i.actor and a.org_id=i.org_id
 where i.status='pending'
 union all
 select 'naxa-services',i.id,i.payer_auth_user,i.org_id,i.channel,i.transaction_reference,i.payer_number,i.amount_xaf::bigint,i.created_at,i.expires_at,i.payer_occurred_at
 from public.ns_subscription_intents i where i.status='submitted'
 union all
 select 'grillad',i.id,q.actor,q.org,i.channel,upper(regexp_replace(p.reference,'[^A-Za-z0-9]','','g')),p.payer_tail,i.expected_amount_fcfa::bigint,i.created_at,i.expires_at,p.occurred_at
 from famille_core.payment_intents i join famille_core.subscriptions s on s.id=i.subscription_id join famille_core.applications a on a.id=s.app_id and a.code='grillad'
 join grillad_private.renewal_payment_links l on l.intent_id=i.id join grillad_private.central_requests q on q.id=l.request_id and q.org=s.organization_id
 join grillad_private.subscription_intent_destinations d on d.intent=i.id and d.channel=i.channel
 join grillad_private.subscription_proofs p on p.intent=i.id and p.level=3 and p.actor=q.actor and p.channel=i.channel and p.amount=i.expected_amount_fcfa and p.destination=d.reference
 where q.kind='renewal' and q.status='pending' and i.status='pending' and i.currency='FCFA'
$$;
create function naxa_control_private.collection_admin_pending_declarations() returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare r uuid:=naxa_control_private.collection_admin_receiver();
begin
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
 select d.product,d.native_id,d.provider,d.reference,d.amount_fcfa,d.created_at,d.expires_at,d.declared_at,right(d.payer_phone,4) payer_tail,
 n.id registered_id,case when q.state='applied' then 'applied' when q.state='pending' then 'matched_pending_native' when n.id is not null then 'registered' when v.version_id is null then 'receiver_inactive' when not naxa_control_private.collection_pilot_allowed(d.product,d.actor_id,d.org_id) then 'account_not_authorized' when d.expires_at<=now() then 'expired' else 'ready_for_review' end status
 from naxa_control_private.collection_declared_subscriptions() d
 left join naxa_control_private.collection_receiver_active v on v.receiver_id=r and v.provider=d.provider and v.purpose='subscription'
 left join naxa_control_private.collection_native_intent n on n.product=d.product and n.purpose='subscription' and n.native_id=d.native_id
 left join naxa_control_private.collection_credit_claim c on c.intent_id=n.id
 left join naxa_control_private.collection_application_queue q on q.evidence_id=c.evidence_id
 order by d.created_at desc limit 100) x),'[]'::jsonb);
end $$;
create function naxa_control_private.collection_admin_review_declared_credit(p_product text,p_native uuid,p_reference text,p_payer text,p_amount bigint,p_occurred timestamptz,p_source text,p_evidence text,p_attested boolean) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare r uuid:=naxa_control_private.collection_admin_receiver(); d record; v uuid; n naxa_control_private.collection_native_intent%rowtype; e naxa_control_private.collection_credit_evidence%rowtype; credit uuid;
begin
 if p_attested is distinct from true or p_product is null or p_product not in ('loyable','naxa-services','grillad') or p_native is null or p_reference is null or p_reference!~'^[A-Z0-9]{6,120}$' or p_payer is null or p_payer!~'^6[0-9]{8}$' or p_amount is null or p_amount<=0 or p_occurred is null or p_occurred>clock_timestamp() or p_source is null or p_source not in ('operator_statement','operator_portal','merchant_ledger') or length(coalesce(btrim(p_evidence),'')) not between 12 and 200 then raise exception 'INVALID_OPERATOR_CREDIT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('naxa-collection:'||r::text,0));
 select * into strict d from naxa_control_private.collection_declared_subscriptions() where product=p_product and native_id=p_native;
 if d.reference is distinct from p_reference or d.payer_phone is distinct from p_payer or d.amount_fcfa is distinct from p_amount or abs(extract(epoch from(d.declared_at-p_occurred)))>300 or p_occurred<d.created_at or p_occurred>d.expires_at or d.actor_id=auth.uid() then raise exception 'NATIVE_DECLARATION_MISMATCH' using errcode='22023';end if;
 select version_id into v from naxa_control_private.collection_receiver_active where purpose='subscription' and receiver_id=r and provider=d.provider;
 if v is null or not exists(select 1 from naxa_control_private.collection_receiver_events where version_id=v and action='verified' and occurred_at<=d.created_at) then raise exception 'RECEIVER_NOT_VERIFIED_BEFORE_QUOTE' using errcode='55000';end if;
 if not naxa_control_private.collection_pilot_allowed(p_product,d.actor_id,d.org_id) then raise exception 'PAYER_NOT_AUTHORIZED' using errcode='42501';end if;
 -- Native settlements are independent ledgers; never record a new central claim for a previously used reference.
 if exists(select 1 from public.ly_bill_payment x where x.channel=d.provider and x.provider_ref=p_reference)
 or exists(select 1 from public.ly_bill_market_payment x where x.channel=d.provider and x.reference=p_reference)
 or exists(select 1 from public.zp_subscription_intents x where x.provider=d.provider and x.provider_reference=p_reference and x.status='confirmed')
 or exists(select 1 from public.ns_subscription_intents x where x.channel=d.provider and x.transaction_reference=p_reference and x.status='confirmed')
 or exists(select 1 from bootik.bk_paid_periods x where x.provider_reference=d.provider||':'||p_reference)
 or exists(select 1 from famille_core.payment_matches x where x.provider=d.provider and upper(regexp_replace(x.transaction_reference,'[^A-Za-z0-9]','','g'))=p_reference and x.status='confirmed')
 then raise exception 'REFERENCE_ALREADY_SETTLED' using errcode='23505';end if;
 select * into n from naxa_control_private.collection_native_intent where product=p_product and purpose='subscription' and native_id=p_native for update;
 if not found then
  insert into naxa_control_private.collection_native_intent(product,purpose,native_id,destination_version,receiver_id,payer_phone,reference,amount_fcfa,created_at,expires_at) values(p_product,'subscription',p_native,v,r,p_payer,p_reference,p_amount,d.created_at,d.expires_at) returning * into n;
 elsif n.destination_version<>v or n.receiver_id<>r or n.payer_phone<>p_payer or n.reference<>p_reference or n.amount_fcfa<>p_amount or n.created_at<>d.created_at then raise exception 'REGISTERED_DECLARATION_MISMATCH' using errcode='22023';end if;
 select * into e from naxa_control_private.collection_credit_evidence where provider=d.provider and reference=p_reference for update;
 if not found then
  insert into naxa_control_private.collection_credit_evidence(provider,reference,destination_version,payer_phone,amount_fcfa,currency,occurred_at,source,source_reference,verified_by) values(d.provider,p_reference,v,p_payer,p_amount,'XAF',p_occurred,p_source,btrim(p_evidence),auth.uid()) returning * into e;
 elsif e.destination_version<>v or e.payer_phone<>p_payer or e.amount_fcfa<>p_amount or e.occurred_at<>p_occurred or e.source<>p_source or e.source_reference<>btrim(p_evidence) then raise exception 'OPERATOR_EVIDENCE_CONFLICT' using errcode='23505';end if;
 credit:=naxa_control_private.collection_claim_credit(n.id,e.id);
 return jsonb_build_object('credit_id',credit,'status','matched_pending_native','subscription_activated',false);
exception when no_data_found or too_many_rows then raise exception 'NATIVE_DECLARATION_UNAVAILABLE' using errcode='22023';
end $$;
create function public.naxa_control_collection_pending_declarations() returns jsonb language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.collection_admin_pending_declarations()$$;
create function public.naxa_control_collection_review_declared_credit(p_product text,p_native uuid,p_reference text,p_payer text,p_amount bigint,p_occurred timestamptz,p_source text,p_evidence text,p_attested boolean) returns jsonb language sql security invoker set search_path=pg_catalog as $$select naxa_control_private.collection_admin_review_declared_credit(p_product,p_native,p_reference,p_payer,p_amount,p_occurred,p_source,p_evidence,p_attested)$$;
revoke all on function naxa_control_private.collection_declared_subscriptions(),naxa_control_private.collection_admin_pending_declarations(),naxa_control_private.collection_admin_review_declared_credit(text,uuid,text,text,bigint,timestamptz,text,text,boolean),public.naxa_control_collection_pending_declarations(),public.naxa_control_collection_review_declared_credit(text,uuid,text,text,bigint,timestamptz,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function naxa_control_private.collection_admin_pending_declarations(),naxa_control_private.collection_admin_review_declared_credit(text,uuid,text,text,bigint,timestamptz,text,text,boolean),public.naxa_control_collection_pending_declarations(),public.naxa_control_collection_review_declared_credit(text,uuid,text,text,bigint,timestamptz,text,text,boolean) to authenticated;
commit;
