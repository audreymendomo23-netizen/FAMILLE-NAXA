-- Reference bridge for native billing facts. Admin establishes mappings and explicit completeness.
begin;
create role n360_native_import nologin;
grant n360_producer,n360_projection to n360_native_import;
grant usage on schema n360_ly_sandbox to n360_native_import;
grant select on n360_ly_sandbox.ly_bill_intent,n360_ly_sandbox.ly_bill_payment,n360_ly_sandbox.ly_bill_period,n360_ly_sandbox.ly_bill_refund_event to n360_native_import;
-- This role is a server-only fixture producer, never an end-user login.
create table naxa360_ref.native_sale_binding(
 tenant_id text not null, opportunity_id text not null, source_system text not null,
 native_org_id uuid not null, customer_id text not null, commercial_id text not null, product_id text not null,
 producer_login name not null, schema_version integer not null check(schema_version>0),
 currency text not null check(currency='XAF'), history_complete_through timestamptz not null check(isfinite(history_complete_through)),
 history_evidence_ref text not null check(btrim(history_evidence_ref)<>''),
 primary key(tenant_id,opportunity_id), unique(source_system,native_org_id), unique(tenant_id,source_system,product_id,customer_id),
 foreign key(tenant_id,opportunity_id) references naxa360_ref.crm_opportunity_creation(tenant_id,opportunity_id)
);
alter table naxa360_ref.native_sale_binding enable row level security;
create policy native_binding_read on naxa360_ref.native_sale_binding for select to n360_native_import using(producer_login=current_user and naxa360_ref.can_access(tenant_id,'read'));
grant select on naxa360_ref.native_sale_binding to n360_native_import;
revoke all on naxa360_ref.native_sale_binding from public;
-- Attribution is permitted only for a bound, matching canonical sale.
create policy native_attribution_insert on naxa360_ref.sale_attribution for insert to n360_native_import with check(
 exists(select 1 from naxa360_ref.native_sale_binding b join naxa360_ref.source_event e on e.tenant_id=b.tenant_id and e.source_system=b.source_system and e.subject_id=b.customer_id and e.product_id=b.product_id and e.currency=b.currency
 where b.tenant_id=sale_attribution.tenant_id and b.source_system=sale_attribution.source_system and b.commercial_id=sale_attribution.commercial_id and e.source_event_id=sale_attribution.source_event_id and e.event_type='sale.confirmed'));
grant insert(tenant_id,source_system,source_event_id,commercial_id) on naxa360_ref.sale_attribution to n360_native_import;
-- Prevent mismatched admin mapping to the original opportunity/owner/product.
create function naxa360_ref.validate_native_binding() returns trigger language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if not exists(select 1 from naxa360_ref.crm_opportunity_creation c where c.tenant_id=new.tenant_id and c.opportunity_id=new.opportunity_id and c.actor_id=new.commercial_id and c.product_id=new.product_id) then
 raise exception 'INVALID_NATIVE_BINDING' using errcode='23514';end if;
 return new;
end $$;
create trigger native_binding_check before insert or update on naxa360_ref.native_sale_binding for each row execute function naxa360_ref.validate_native_binding();
revoke execute on function naxa360_ref.validate_native_binding() from public;
-- Separate narrow, read-only client billing authority. No native payment or producer grant.
create role n360_native_billing_reader nologin;
grant usage on schema naxa360_ref to n360_native_billing_reader;
create table naxa360_ref.native_billing_read_grant(
 tenant_id text not null,customer_id text not null,product_id text not null,db_login name not null,
 primary key(tenant_id,customer_id,product_id,db_login)
);
revoke all on naxa360_ref.native_billing_read_grant from public;
create function naxa360_ref.read_loyable_billing(t text,c text,p text,observed_at timestamptz) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $billing$
declare binding naxa360_ref.native_sale_binding%rowtype; subscription n360_ly_sandbox.ly_bill_subscription%rowtype; items jsonb;
begin
 if not isfinite(observed_at) or not exists(select 1 from naxa360_ref.native_billing_read_grant g where g.tenant_id=t and g.customer_id=c and g.product_id=p and g.db_login=session_user) then return jsonb_build_object('status','FORBIDDEN_OR_UNCONFIGURED');end if;
 select * into binding from naxa360_ref.native_sale_binding b where b.tenant_id=t and b.customer_id=c and b.product_id=p and b.source_system='loyable-n2';
 if not found then return jsonb_build_object('status','FORBIDDEN_OR_UNCONFIGURED');end if;
 if binding.history_complete_through<observed_at then return jsonb_build_object('status','DATA_UNAVAILABLE');end if;
 select * into subscription from n360_ly_sandbox.ly_bill_subscription s where s.org_id=binding.native_org_id;
 if not found then return jsonb_build_object('status','DATA_UNAVAILABLE');end if;
 -- Fail closed on contradictions rather than interpreting an intent as a paid receipt.
 if exists(select 1 from n360_ly_sandbox.ly_bill_intent i
 left join n360_ly_sandbox.ly_bill_payment a on a.intent_id=i.id
 left join n360_ly_sandbox.ly_bill_period d on d.intent_id=i.id
 left join n360_ly_sandbox.ly_bill_refund_event r on r.intent_id=i.id
 where i.org_id=binding.native_org_id and i.created_at<=observed_at and (
 (i.status in ('pending','cancelled') and (a.event_id is not null or d.intent_id is not null or r.event_id is not null)) or
 (i.status in ('confirmed','refunded') and (a.event_id is null or d.intent_id is null or d.org_id<>i.org_id or i.amount<>a.amount or i.amount<>d.amount or i.channel<>a.channel or a.confirmed_at<i.created_at or d.starts_at<a.confirmed_at or (i.status='refunded' and (r.event_id is null or r.recorded_at<a.confirmed_at)) or (i.status='confirmed' and r.event_id is not null)))))
 then return jsonb_build_object('status','SOURCE_CONFLICT');end if;
 select coalesce(jsonb_agg(jsonb_build_object('paymentId',a.event_id,'amountMinor',a.amount::text,'currency',binding.currency,'confirmedAt',a.confirmed_at,'periodStart',d.starts_at,'periodEnd',d.ends_at,'status',case when r.recorded_at<=observed_at then 'REFUNDED' else 'CONFIRMED' end) order by a.confirmed_at,a.event_id),'[]'::jsonb) into items
 from n360_ly_sandbox.ly_bill_intent i join n360_ly_sandbox.ly_bill_payment a on a.intent_id=i.id join n360_ly_sandbox.ly_bill_period d on d.intent_id=i.id left join n360_ly_sandbox.ly_bill_refund_event r on r.intent_id=i.id
 where i.org_id=binding.native_org_id and i.created_at<=observed_at and a.confirmed_at<=observed_at;
 -- Current native subscription row is an observation, not a reproducible historical snapshot.
 return jsonb_build_object('status','OK','productId',p,'observedAt',observed_at,'classification','REFERENCE_NATIVE_OBSERVATION','subscription',jsonb_build_object('validUntil',subscription.valid_until,'suspended',subscription.administratively_suspended,'cadence',subscription.cadence),'payments',items);
end $billing$;
revoke all on function naxa360_ref.read_loyable_billing(text,text,text,timestamptz) from public;
grant execute on function naxa360_ref.read_loyable_billing(text,text,text,timestamptz) to n360_native_billing_reader;
commit;
