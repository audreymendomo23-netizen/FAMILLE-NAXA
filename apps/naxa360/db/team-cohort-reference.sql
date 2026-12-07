-- Versioned team cohort reference. Admin-provisioned fixture, no live hierarchy.
begin;
create table naxa360_ref.team_cohort(
 tenant_id text not null, root_id text not null, product_id text not null, as_of timestamptz not null,
 version integer not null check(version>0), nodes jsonb not null check(jsonb_typeof(nodes)='array'),
 assignments jsonb not null check(jsonb_typeof(assignments)='array'),
 currency text not null check(currency ~ '^[A-Z]{3}$'), period_start timestamptz not null,
 period_end timestamptz not null, known_at timestamptz not null, metric text not null check(metric in ('net_count','net_minor')),
 primary key(tenant_id,root_id,product_id,as_of),
 check(period_start<period_end and period_end<=as_of and as_of<=known_at)
);
alter table naxa360_ref.team_cohort enable row level security;
create policy team_read on naxa360_ref.team_cohort for select to n360_projection using(
 naxa360_ref.can_access(tenant_id,'read') and exists(select 1 from naxa360_ref.subject_grant g
 where g.tenant_id=team_cohort.tenant_id and g.db_login=current_user and g.subject_id=team_cohort.root_id
 and g.scope=jsonb_build_object('unitId',team_cohort.root_id,'productId',team_cohort.product_id)
 and g.policy_type='target' and g.capability='preview'));
grant select on naxa360_ref.team_cohort to n360_projection;
revoke all on naxa360_ref.team_cohort from public;
commit;
