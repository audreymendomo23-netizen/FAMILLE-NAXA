-- Disposable reference only. Service login is a trusted server port, NEVER a user credential.
begin;
create role n360_business_service nologin;
grant usage on schema naxa360_ref to n360_business_service;
create table naxa360_ref.business_workspace(
 tenant_id text not null,workspace_id text not null,
 revision bigint not null default 0 check(revision>=0),
 state jsonb not null check(jsonb_typeof(state)='object'),
 primary key(tenant_id,workspace_id)
);
create table naxa360_ref.business_access(
 tenant_id text not null,workspace_id text not null,actor_id text not null,
 capability text not null check(capability in ('crm','support','documents','config-author','config-approve','finance-estimate','finance-approve','workflow','commercial','supervisor','manager','director')),
 primary key(tenant_id,workspace_id,actor_id,capability),
 foreign key(tenant_id,workspace_id) references naxa360_ref.business_workspace
);
create table naxa360_ref.business_service_tenant(tenant_id text not null,db_login name not null,primary key(tenant_id,db_login));
alter table naxa360_ref.business_service_tenant enable row level security;
create policy service_own on naxa360_ref.business_service_tenant for select to n360_business_service using(db_login=current_user);
grant select on naxa360_ref.business_service_tenant to n360_business_service;
alter table naxa360_ref.business_workspace enable row level security;
alter table naxa360_ref.business_access enable row level security;
create policy workspace_read on naxa360_ref.business_workspace for select to n360_business_service using(exists(select 1 from naxa360_ref.business_service_tenant t where t.tenant_id=business_workspace.tenant_id and t.db_login=current_user));
create policy workspace_update on naxa360_ref.business_workspace for update to n360_business_service using(exists(select 1 from naxa360_ref.business_service_tenant t where t.tenant_id=business_workspace.tenant_id and t.db_login=current_user)) with check(exists(select 1 from naxa360_ref.business_service_tenant t where t.tenant_id=business_workspace.tenant_id and t.db_login=current_user));
create policy access_read on naxa360_ref.business_access for select to n360_business_service using(exists(select 1 from naxa360_ref.business_service_tenant t where t.tenant_id=business_access.tenant_id and t.db_login=current_user));
grant select on naxa360_ref.business_workspace,naxa360_ref.business_access to n360_business_service;
grant update(state,revision) on naxa360_ref.business_workspace to n360_business_service;
revoke all on naxa360_ref.business_workspace,naxa360_ref.business_access,naxa360_ref.business_service_tenant from public;
commit;
