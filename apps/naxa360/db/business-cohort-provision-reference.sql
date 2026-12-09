-- Disposable lab only. Trusted tenant-scoped business service; no IAM grants created.
begin;
create policy team_business_insert on naxa360_ref.team_cohort for insert to n360_business_service with check(exists(select 1 from naxa360_ref.business_service_tenant t where t.tenant_id=team_cohort.tenant_id and t.db_login=current_user));
create policy team_business_read on naxa360_ref.team_cohort for select to n360_business_service using(exists(select 1 from naxa360_ref.business_service_tenant t where t.tenant_id=team_cohort.tenant_id and t.db_login=current_user));
grant select,insert on naxa360_ref.team_cohort to n360_business_service;
create table naxa360_ref.business_cohort_claim(
 tenant_id text not null,workspace_id text not null,proposal_id text not null,
 root_id text not null,product_id text not null,as_of timestamptz not null,
 approved_by text not null,provisioned_at timestamptz not null,
 policy_id text not null,policy_version integer not null check(policy_version>0),
 primary key(tenant_id,workspace_id,proposal_id),
 unique(tenant_id,root_id,product_id,as_of),
 foreign key(tenant_id,workspace_id) references naxa360_ref.business_workspace,
 foreign key(tenant_id,root_id,product_id,as_of) references naxa360_ref.team_cohort
);
alter table naxa360_ref.business_cohort_claim enable row level security;
create policy claim_insert on naxa360_ref.business_cohort_claim for insert to n360_business_service with check(exists(select 1 from naxa360_ref.business_service_tenant t where t.tenant_id=business_cohort_claim.tenant_id and t.db_login=current_user));
create policy claim_read on naxa360_ref.business_cohort_claim for select to n360_business_service using(exists(select 1 from naxa360_ref.business_service_tenant t where t.tenant_id=business_cohort_claim.tenant_id and t.db_login=current_user));
grant select,insert on naxa360_ref.business_cohort_claim to n360_business_service;
revoke all on naxa360_ref.business_cohort_claim from public;
commit;
