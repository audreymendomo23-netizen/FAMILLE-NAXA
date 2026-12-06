-- B1.3 reference only. Apply after reference.sql to disposable PostgreSQL.
begin;
create table naxa360_ref.subject_grant(
 tenant_id text not null, db_login name not null, subject_id text not null,
 scope jsonb not null, policy_type text not null check(policy_type in ('target','lifecycle','commission','score')),
 capability text not null check(capability in ('preview','record')),
 primary key(tenant_id,db_login,subject_id,scope,policy_type,capability)
);
alter table naxa360_ref.subject_grant enable row level security;
create policy grant_read on naxa360_ref.subject_grant for select to n360_reader,n360_calculator
 using(db_login=current_user and naxa360_ref.can_access(tenant_id,'read'));
grant select on naxa360_ref.subject_grant to n360_reader,n360_calculator;
create table naxa360_ref.reference_fact(
 tenant_id text not null, subject_id text not null, scope jsonb not null,
 policy_type text not null, as_of timestamptz not null,
 fact_ids jsonb not null check(jsonb_typeof(fact_ids)='array'),
 input jsonb not null check(jsonb_typeof(input)='object'),
 primary key(tenant_id,subject_id,scope,policy_type,as_of)
);
alter table naxa360_ref.reference_fact enable row level security;
create policy fact_read on naxa360_ref.reference_fact for select to n360_reader,n360_calculator using(
 naxa360_ref.can_access(tenant_id,'read') and exists(
 select 1 from naxa360_ref.subject_grant g where g.tenant_id=reference_fact.tenant_id and g.subject_id=reference_fact.subject_id and g.scope=reference_fact.scope and g.policy_type=reference_fact.policy_type and g.db_login=current_user));
grant select on naxa360_ref.reference_fact to n360_reader,n360_calculator;
create table naxa360_ref.request_ledger(
 tenant_id text not null, actor name not null default current_user, request_id text not null,
 fingerprint text not null, snapshot_id text not null,
 primary key(tenant_id,actor,request_id),
 foreign key(tenant_id,snapshot_id) references naxa360_ref.calculation_snapshot
);
alter table naxa360_ref.request_ledger enable row level security;
create policy ledger_read on naxa360_ref.request_ledger for select to n360_calculator using(actor=current_user and naxa360_ref.can_access(tenant_id,'read'));
create policy ledger_insert on naxa360_ref.request_ledger for insert to n360_calculator with check(actor=current_user and naxa360_ref.can_access(tenant_id,'calculate'));
grant select on naxa360_ref.request_ledger to n360_calculator;
grant insert(tenant_id,request_id,fingerprint,snapshot_id) on naxa360_ref.request_ledger to n360_calculator;
revoke all on naxa360_ref.subject_grant,naxa360_ref.reference_fact,naxa360_ref.request_ledger from public;
commit;
