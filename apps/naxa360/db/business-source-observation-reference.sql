-- Disposable reference snapshots. Administrative provisioning only; no source production claim.
begin;
create table naxa360_ref.business_source_observation(
 tenant_id text not null,workspace_id text not null,actor_id text not null,
 source_kind text not null check(source_kind in ('invoice','recurring','commission','kyc')),
 query jsonb not null check(jsonb_typeof(query)='object' and octet_length(query::text)<=2048),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=1048576),
 valid_from timestamptz not null,valid_until timestamptz not null check(valid_until>valid_from),
 authored_by text not null,approved_by text not null check(approved_by<>authored_by),
 evidence_ref text not null check(length(evidence_ref) between 1 and 128),revoked_at timestamptz,
 primary key(tenant_id,workspace_id,actor_id,source_kind,query),
 foreign key(tenant_id,workspace_id) references naxa360_ref.business_workspace
);
alter table naxa360_ref.business_source_observation enable row level security;
create policy observation_read on naxa360_ref.business_source_observation for select to n360_business_service using(exists(select 1 from naxa360_ref.business_service_tenant t where t.tenant_id=business_source_observation.tenant_id and t.db_login=current_user));
revoke all on naxa360_ref.business_source_observation from public;
grant select on naxa360_ref.business_source_observation to n360_business_service;
commit;
