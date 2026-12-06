-- B6.3 reference: explicit mapping of published KPI version to a complete cohort.
-- Existing projection and calculation engines remain unchanged.
begin;
create table naxa360_ref.projection_binding(
 tenant_id text not null, subject_id text not null, scope jsonb not null,
 policy_id text not null, policy_version bigint not null, policy_type text not null,
 product_id text not null, currency text not null check(currency ~ '^[A-Z]{3}$'),
 metric text not null, period_start timestamptz not null, period_end timestamptz not null,
 as_of timestamptz not null, known_at timestamptz not null,
 primary key(tenant_id,subject_id,scope,policy_id,policy_version,policy_type,as_of),
 foreign key(tenant_id,policy_id,policy_version) references naxa360_ref.publication,
 check(scope=jsonb_build_object('productId',product_id)),
 check((policy_type='target' and metric in ('net_count','net_minor')) or (policy_type='commission' and metric='net_minor')),
 check(period_start<period_end and period_end<=as_of and as_of<=known_at),
 check(isfinite(period_start) and isfinite(period_end) and isfinite(as_of) and isfinite(known_at))
);
alter table naxa360_ref.projection_binding enable row level security;
create policy binding_read on naxa360_ref.projection_binding for select to n360_projection using(
 naxa360_ref.can_access(tenant_id,'read') and exists(select 1 from naxa360_ref.subject_grant g
 where g.tenant_id=projection_binding.tenant_id and g.subject_id=projection_binding.subject_id
 and g.scope=projection_binding.scope and g.policy_type=projection_binding.policy_type and g.db_login=current_user));
grant select on naxa360_ref.projection_binding to n360_projection;
revoke all on naxa360_ref.projection_binding from public;
commit;
