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
commit;
