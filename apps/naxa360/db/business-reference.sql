-- Disposable reference only. Service login is a trusted server port, NEVER a user credential.
begin;
create role n360_business_service nologin;
grant usage on schema naxa360_ref to n360_business_service;
create table naxa360_ref.business_workspace(
 tenant_id text not null,workspace_id text not null,
 revision bigint not null default 0 check(revision>=0),
 access_mode text not null default 'workspace' check(access_mode in ('workspace','scoped')),
 state jsonb not null check(jsonb_typeof(state)='object'),
 primary key(tenant_id,workspace_id)
);
create table naxa360_ref.business_access(
 tenant_id text not null,workspace_id text not null,actor_id text not null,
 capability text not null check(capability in ('privacy-review','kyc-submit','kyc-review','crm','support','documents','config-author','config-approve','finance-estimate','finance-approve','portfolio-admin','coaching-admin','workflow','commercial','supervisor','manager','director')),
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
-- Cross-workspace exclusion: a commercial/product/currency interval can be estimated only once.
create table naxa360_ref.business_commission_claim(
 tenant_id text not null,workspace_id text not null,commission_id text not null,
 commercial_id text not null,product_id text not null,currency text not null check(currency ~ '^[A-Z]{3}$'),
 period tstzrange not null check(not isempty(period) and lower_inc(period) and not upper_inc(period) and not lower_inf(period) and not upper_inf(period)),
 primary key(tenant_id,workspace_id,commission_id),
 foreign key(tenant_id,workspace_id) references naxa360_ref.business_workspace,
 exclude using gist(tenant_id with =,commercial_id with =,product_id with =,currency with =,period with &&)
);
alter table naxa360_ref.business_commission_claim enable row level security;
create policy claim_insert on naxa360_ref.business_commission_claim for insert to n360_business_service with check(exists(select 1 from naxa360_ref.business_service_tenant t where t.tenant_id=business_commission_claim.tenant_id and t.db_login=current_user));
create policy claim_read on naxa360_ref.business_commission_claim for select to n360_business_service using(exists(select 1 from naxa360_ref.business_service_tenant t where t.tenant_id=business_commission_claim.tenant_id and t.db_login=current_user));
grant select,insert on naxa360_ref.business_commission_claim to n360_business_service;
-- Scoped grants are administratively provisioned. Service can read but not modify them.
create table naxa360_ref.business_object_grant(
 tenant_id text not null,workspace_id text not null,actor_id text not null,party_id text not null,
 capability text not null check(capability in ('privacy-review','kyc-submit','kyc-review','crm','support','documents','workflow')),
 primary key(tenant_id,workspace_id,actor_id,party_id,capability),
 foreign key(tenant_id,workspace_id,actor_id,capability) references naxa360_ref.business_access(tenant_id,workspace_id,actor_id,capability) on delete cascade
);
alter table naxa360_ref.business_object_grant enable row level security;
create policy object_grant_read on naxa360_ref.business_object_grant for select to n360_business_service using(exists(select 1 from naxa360_ref.business_service_tenant t where t.tenant_id=business_object_grant.tenant_id and t.db_login=current_user));
grant select on naxa360_ref.business_object_grant to n360_business_service;
revoke all on naxa360_ref.business_object_grant from public;
revoke all on naxa360_ref.business_workspace,naxa360_ref.business_access,naxa360_ref.business_service_tenant,naxa360_ref.business_commission_claim from public;
-- Private binary reference storage. No public URL, no update or overwrite.
create table naxa360_ref.business_attachment(
 tenant_id text not null,workspace_id text not null,attachment_id text not null,
 document_id text not null,document_version bigint not null check(document_version>0),
 filename text not null check(length(filename) between 1 and 120),
 digest text not null check(digest ~ '^[a-f0-9]{64}$'),
 content bytea not null check(octet_length(content) between 1 and 98304),
 uploaded_by text not null,uploaded_at timestamptz not null,
 primary key(tenant_id,workspace_id,attachment_id),
 foreign key(tenant_id,workspace_id) references naxa360_ref.business_workspace
);
alter table naxa360_ref.business_attachment enable row level security;
create policy attachment_read on naxa360_ref.business_attachment for select to n360_business_service using(exists(select 1 from naxa360_ref.business_service_tenant t where t.tenant_id=business_attachment.tenant_id and t.db_login=current_user));
create policy attachment_insert on naxa360_ref.business_attachment for insert to n360_business_service with check(exists(select 1 from naxa360_ref.business_service_tenant t where t.tenant_id=business_attachment.tenant_id and t.db_login=current_user));
grant select,insert on naxa360_ref.business_attachment to n360_business_service;
revoke all on naxa360_ref.business_attachment from public;
-- Client access is provisioned independently of internal business capabilities.
create table naxa360_ref.business_portal_access(tenant_id text not null,workspace_id text not null,actor_id text not null,party_id text not null,active boolean not null default true,primary key(tenant_id,workspace_id,actor_id),foreign key(tenant_id,workspace_id) references naxa360_ref.business_workspace);
alter table naxa360_ref.business_portal_access enable row level security;
create policy portal_read on naxa360_ref.business_portal_access for select to n360_business_service using(exists(select 1 from naxa360_ref.business_service_tenant t where t.tenant_id=business_portal_access.tenant_id and t.db_login=current_user));
grant select on naxa360_ref.business_portal_access to n360_business_service;
revoke all on naxa360_ref.business_portal_access from public;
commit;
