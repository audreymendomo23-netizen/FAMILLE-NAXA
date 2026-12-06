-- B6.1 provenance reference, disposable PostgreSQL only, after reference.sql.
begin;
create role n360_producer nologin;
grant usage on schema naxa360_ref to n360_producer;
-- An administrator provisions one authoritative producer per tenant/product/event type.
create table naxa360_ref.source_authority(
 tenant_id text not null, product_id text not null, event_type text not null,
 source_system text not null, producer_login name not null, schema_version integer not null check(schema_version>0),
 enabled boolean not null default true,
 primary key(tenant_id,product_id,event_type),
 unique(tenant_id,product_id,event_type,source_system,schema_version)
);
alter table naxa360_ref.source_authority enable row level security;
create policy producer_authority on naxa360_ref.source_authority for select to n360_producer
 using(producer_login=current_user and enabled);
grant select on naxa360_ref.source_authority to n360_producer;
-- No declared activity may be mistaken for a verified sale. Contract names are
-- technical types, not configurable business targets or thresholds.
create table naxa360_ref.source_event(
 tenant_id text not null, source_system text not null, source_event_id text not null,
 product_id text not null, event_type text not null check(event_type in ('activity.declared','sale.confirmed','sale.reversed')),
 schema_version integer not null check(schema_version>0),
 subject_id text not null, occurred_at timestamptz not null,
 received_at timestamptz not null default clock_timestamp(),
 evidence_ref text not null check(length(btrim(evidence_ref))>0),
 amount_minor bigint, currency text,
 original_event_id text,
 original_event_type text generated always as (case when event_type='sale.reversed' then 'sale.confirmed' end) stored,
 producer_login name not null default current_user,
 primary key(tenant_id,source_system,source_event_id,event_type),
 foreign key(tenant_id,product_id,event_type,source_system,schema_version)
 references naxa360_ref.source_authority(tenant_id,product_id,event_type,source_system,schema_version),
 foreign key(tenant_id,source_system,original_event_id,original_event_type)
 references naxa360_ref.source_event(tenant_id,source_system,source_event_id,event_type),
 check(length(btrim(tenant_id))>0 and length(btrim(product_id))>0 and length(btrim(source_event_id))>0 and length(btrim(subject_id))>0),
 check(isfinite(occurred_at) and occurred_at<=received_at),
 check((event_type='activity.declared' and amount_minor is null and currency is null and original_event_id is null)
 or (event_type='sale.confirmed' and amount_minor is not null and amount_minor>=0 and currency is not null and currency ~ '^[A-Z]{3}$' and original_event_id is null)
 or (event_type='sale.reversed' and amount_minor is not null and amount_minor>=0 and currency is not null and currency ~ '^[A-Z]{3}$' and original_event_id is not null))
);
-- Whole-sale reversal only; partial refunds require a separate contract.
create unique index source_single_reversal on naxa360_ref.source_event(tenant_id,source_system,original_event_id) where event_type='sale.reversed';
alter table naxa360_ref.source_event enable row level security;
create policy producer_read on naxa360_ref.source_event for select to n360_producer using(
 exists(select 1 from naxa360_ref.source_authority a where a.tenant_id=source_event.tenant_id and a.product_id=source_event.product_id
 and a.event_type=source_event.event_type and a.source_system=source_event.source_system and a.schema_version=source_event.schema_version
 and a.producer_login=current_user and a.enabled));
create policy producer_insert on naxa360_ref.source_event for insert to n360_producer with check(
 producer_login=current_user and exists(select 1 from naxa360_ref.source_authority a where a.tenant_id=source_event.tenant_id and a.product_id=source_event.product_id
 and a.event_type=source_event.event_type and a.source_system=source_event.source_system and a.schema_version=source_event.schema_version
 and a.producer_login=current_user and a.enabled));
grant select on naxa360_ref.source_event to n360_producer;
grant insert(tenant_id,source_system,source_event_id,product_id,event_type,schema_version,subject_id,occurred_at,evidence_ref,amount_minor,currency,original_event_id)
 on naxa360_ref.source_event to n360_producer;
-- Match reversal to original amount, currency, product, subject and chronology.
create function naxa360_ref.validate_reversal() returns trigger language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if new.event_type='sale.reversed' and not exists(select 1 from naxa360_ref.source_event e where
 e.tenant_id=new.tenant_id and e.source_system=new.source_system and e.source_event_id=new.original_event_id
 and e.event_type='sale.confirmed' and e.product_id=new.product_id and e.subject_id=new.subject_id
 and e.amount_minor=new.amount_minor and e.currency=new.currency and e.occurred_at<=new.occurred_at)
 then raise exception 'INVALID_REVERSAL' using errcode='23514'; end if;
 return new;
end $$;
create trigger source_reversal_check before insert on naxa360_ref.source_event for each row execute function naxa360_ref.validate_reversal();
revoke all on naxa360_ref.source_authority,naxa360_ref.source_event from public;
revoke execute on function naxa360_ref.validate_reversal() from public;
commit;
