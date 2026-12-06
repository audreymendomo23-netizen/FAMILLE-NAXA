-- B1.4: subject-scoped access for disposable reference database only.
begin;
alter table naxa360_ref.calculation_snapshot
 add column subject_id text not null,
 add column scope jsonb not null check(jsonb_typeof(scope)='object'),
 add column policy_type text not null check(policy_type in ('target','lifecycle','commission','score'));
grant insert(subject_id,scope,policy_type) on naxa360_ref.calculation_snapshot to n360_calculator;
create policy snapshot_subject_read on naxa360_ref.calculation_snapshot as restrictive
 for select to n360_reader,n360_author,n360_approver,n360_calculator
 using(exists(select 1 from naxa360_ref.subject_grant g
 where g.tenant_id=calculation_snapshot.tenant_id and g.db_login=current_user
 and g.subject_id=calculation_snapshot.subject_id and g.scope=calculation_snapshot.scope
 and g.policy_type=calculation_snapshot.policy_type));
create policy snapshot_subject_write on naxa360_ref.calculation_snapshot as restrictive
 for insert to n360_calculator with check(
 exists(select 1 from naxa360_ref.subject_grant g
 where g.tenant_id=calculation_snapshot.tenant_id and g.db_login=current_user
 and g.subject_id=calculation_snapshot.subject_id and g.scope=calculation_snapshot.scope
 and g.policy_type=calculation_snapshot.policy_type and g.capability='record')
 and exists(select 1 from naxa360_ref.publication p where p.tenant_id=calculation_snapshot.tenant_id
 and p.policy_id=calculation_snapshot.policy_id and p.version=calculation_snapshot.version
 and p.policy_type=calculation_snapshot.policy_type)
 and result->>'subjectId'=subject_id and result->'scope'=scope
 and result->'calculation'->>'tenantId'=tenant_id
 and result->'calculation'->'policy'->>'type'=policy_type);
-- RLS policy expressions must be true, including required JSON fields.
create policy ledger_visible_snapshot on naxa360_ref.request_ledger as restrictive
 for select to n360_calculator using(
 naxa360_ref.can_access(tenant_id,'calculate') and exists(select 1 from naxa360_ref.calculation_snapshot s
 where s.tenant_id=request_ledger.tenant_id and s.snapshot_id=request_ledger.snapshot_id));
create policy ledger_owned_snapshot on naxa360_ref.request_ledger as restrictive
 for insert to n360_calculator with check(
 exists(select 1 from naxa360_ref.calculation_snapshot s
 where s.tenant_id=request_ledger.tenant_id and s.snapshot_id=request_ledger.snapshot_id
 and s.recorded_by=current_user));
commit;
