-- Reference laboratory. Only independently authorized administrative provisioning may populate.
begin;
create table naxa360_ref.business_my_naxa_binding(
 tenant_id text not null, workspace_id text not null, actor_id text not null, party_id text not null,
 product_id text not null, source text not null check(source in ('portfolio','kyc')),
 app_id uuid not null, native_record_id text not null check(native_record_id ~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$'),
 native_actor_id uuid not null, valid_from timestamptz not null, valid_until timestamptz not null check(valid_until>valid_from),
 authored_by text not null, approved_by text not null check(approved_by<>authored_by), evidence_ref text not null check(length(evidence_ref) between 1 and 128),
 revoked_at timestamptz,
 primary key(tenant_id,workspace_id,actor_id,party_id,product_id,source),
 foreign key(tenant_id,workspace_id) references naxa360_ref.business_workspace,
 check(source<>'kyc' or native_record_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
);
alter table naxa360_ref.business_my_naxa_binding enable row level security;
create policy binding_read on naxa360_ref.business_my_naxa_binding for select to n360_business_service using(exists(select 1 from naxa360_ref.business_service_tenant t where t.tenant_id=business_my_naxa_binding.tenant_id and t.db_login=current_user));
revoke all on naxa360_ref.business_my_naxa_binding from public;
grant select on naxa360_ref.business_my_naxa_binding to n360_business_service;
commit;
