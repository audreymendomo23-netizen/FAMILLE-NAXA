-- Private candidate. No API grants and no native payment writes in this migration.
-- Only a separately authenticated independent-credit verifier may eventually write evidence.
begin;
create table naxa_control_private.collection_credit_evidence (
 id uuid primary key default gen_random_uuid(),
 provider text not null check(provider in ('orange_money','mtn_momo')),
 reference text not null check(reference ~ '^[A-Z0-9]{6,120}$'),
 destination_version uuid not null references naxa_control_private.collection_receiver_versions(id),
 payer_phone text not null check(payer_phone ~ '^6[0-9]{8}$'),
 amount_fcfa bigint not null check(amount_fcfa>0),
 currency text not null default 'XAF' check(currency='XAF'),
 occurred_at timestamptz not null,
 verified_at timestamptz not null,
 source text not null check(source in ('operator_statement','operator_portal','merchant_ledger')),
 source_reference text not null check(length(btrim(source_reference)) between 8 and 250),
 verified_by uuid not null,
 check(occurred_at<=verified_at),
 unique(provider,reference)
);
create table naxa_control_private.collection_native_intent (
 id uuid primary key default gen_random_uuid(),
 product text not null check(product in ('zipple','loyable','grillad','bootik','naxa-services')),
 purpose text not null check(purpose in ('subscription','rent')),
 native_id uuid not null,
 destination_version uuid not null references naxa_control_private.collection_receiver_versions(id),
 receiver_id uuid not null,
 payer_phone text not null check(payer_phone ~ '^6[0-9]{8}$'),
 reference text not null check(reference ~ '^[A-Z0-9]{6,120}$'),
 amount_fcfa bigint not null check(amount_fcfa>0),
 created_at timestamptz not null,
 expires_at timestamptz not null,
 check(expires_at>created_at),
 check(purpose<>'rent' or product='loyable'),
 unique(product,purpose,native_id)
);
create table naxa_control_private.collection_credit_claim (
 evidence_id uuid primary key references naxa_control_private.collection_credit_evidence(id),
 intent_id uuid not null unique references naxa_control_private.collection_native_intent(id),
 claimed_at timestamptz not null default now()
);
create table naxa_control_private.collection_application_queue (
 evidence_id uuid primary key references naxa_control_private.collection_credit_claim(evidence_id),
 state text not null default 'pending' check(state in ('pending','applied')),
 native_event_id text,
 applied_at timestamptz,
 check((state='pending' and native_event_id is null and applied_at is null) or (state='applied' and length(btrim(native_event_id))>0 and native_event_id is not null and applied_at is not null)),
 unique(native_event_id)
);
alter table naxa_control_private.collection_credit_evidence enable row level security;
alter table naxa_control_private.collection_credit_evidence force row level security;
alter table naxa_control_private.collection_native_intent enable row level security;
alter table naxa_control_private.collection_native_intent force row level security;
alter table naxa_control_private.collection_credit_claim enable row level security;
alter table naxa_control_private.collection_credit_claim force row level security;
alter table naxa_control_private.collection_application_queue enable row level security;
alter table naxa_control_private.collection_application_queue force row level security;
revoke all on naxa_control_private.collection_credit_evidence,naxa_control_private.collection_native_intent,naxa_control_private.collection_credit_claim,naxa_control_private.collection_application_queue from public,anon,authenticated,service_role;
create trigger collection_evidence_immutable before update or delete on naxa_control_private.collection_credit_evidence for each row execute function naxa_control_private.collection_history_immutable();
create trigger collection_intent_immutable before update or delete on naxa_control_private.collection_native_intent for each row execute function naxa_control_private.collection_history_immutable();
create trigger collection_claim_immutable before update or delete on naxa_control_private.collection_credit_claim for each row execute function naxa_control_private.collection_history_immutable();
create function naxa_control_private.collection_claim_credit(p_intent uuid,p_evidence uuid) returns uuid
language plpgsql set search_path=pg_catalog as $$
declare i naxa_control_private.collection_native_intent%rowtype;
 e naxa_control_private.collection_credit_evidence%rowtype;
 d naxa_control_private.collection_receiver_versions%rowtype;
 existing uuid;
begin
 select * into e from naxa_control_private.collection_credit_evidence where id=p_evidence for update;
 if not found then raise exception 'CREDIT_UNAVAILABLE' using errcode='22023';end if;
 select * into i from naxa_control_private.collection_native_intent where id=p_intent for update;
 if not found then raise exception 'INTENT_UNAVAILABLE' using errcode='22023';end if;
 select * into strict d from naxa_control_private.collection_receiver_versions where id=i.destination_version;
 if e.destination_version<>i.destination_version or d.receiver_id<>i.receiver_id or d.purpose<>i.purpose or e.provider<>d.provider or e.reference<>i.reference or e.amount_fcfa<>i.amount_fcfa or e.payer_phone<>i.payer_phone or e.occurred_at<i.created_at or e.occurred_at>i.expires_at or e.verified_at>clock_timestamp() then
 raise exception 'CREDIT_MISMATCH' using errcode='22023';end if;
 -- Evidence and destination must have been verified before transfer.
 if not exists(select 1 from naxa_control_private.collection_receiver_events x where x.version_id=d.id and x.action='verified' and x.occurred_at<=i.created_at) then
 raise exception 'DESTINATION_NOT_VERIFIED' using errcode='22023';end if;
 select intent_id into existing from naxa_control_private.collection_credit_claim where evidence_id=e.id;
 if existing is not null then
 if existing<>i.id then raise exception 'CREDIT_ALREADY_CLAIMED' using errcode='23505';end if;
 return e.id;
 end if;
 if exists(select 1 from naxa_control_private.collection_native_intent other where other.id<>i.id and other.destination_version=e.destination_version and other.receiver_id=i.receiver_id and other.purpose=i.purpose and other.reference=e.reference and other.payer_phone=e.payer_phone and other.amount_fcfa=e.amount_fcfa and e.occurred_at between other.created_at and other.expires_at) then
 raise exception 'CREDIT_AMBIGUOUS' using errcode='22023';end if;
 insert into naxa_control_private.collection_credit_claim(evidence_id,intent_id) values(e.id,i.id);
 insert into naxa_control_private.collection_application_queue(evidence_id) values(e.id);
 return e.id;
end $$;
revoke all on function naxa_control_private.collection_claim_credit(uuid,uuid) from public,anon,authenticated,service_role;
commit;
