-- Disposable reference: durable workflow simulation. Not a production migration.
begin;
create role n360_workflow nologin;
grant n360_reader to n360_workflow;
create table naxa360_ref.workflow_context(
 tenant_id text not null, customer_id text not null, product_id text not null,
 customer jsonb not null, policies jsonb not null, rules jsonb not null,
 max_source_age_days integer not null check(max_source_age_days>=0),
 max_attempts integer not null check(max_attempts>0),
 retry_delay_seconds integer not null check(retry_delay_seconds>0),
 lock_marker integer not null default 0 check(lock_marker=0),
 primary key(tenant_id,customer_id,product_id),
 check((customer->>'tenantId'=tenant_id and customer->>'customerId'=customer_id and customer->>'productId'=product_id) is true),
 check(jsonb_typeof(policies)='array' and jsonb_typeof(rules)='array')
);
alter table naxa360_ref.workflow_context enable row level security;
create policy workflow_context_read on naxa360_ref.workflow_context for select to n360_workflow using(naxa360_ref.can_access(tenant_id,'read'));
create policy workflow_context_lock on naxa360_ref.workflow_context for update to n360_workflow using(naxa360_ref.can_access(tenant_id,'read')) with check(naxa360_ref.can_access(tenant_id,'read'));
grant select,update(lock_marker) on naxa360_ref.workflow_context to n360_workflow;
create table naxa360_ref.workflow_outbox(
 tenant_id text not null, customer_id text not null, product_id text not null,
 job_key text not null check(job_key ~ '^[a-f0-9]{64}$'),
 job jsonb not null, status text not null check(status in ('pending','cancelled','delivered','dead','uncertain')),
 attempts integer not null default 0 check(attempts>=0),
 next_attempt_at timestamptz not null, updated_at timestamptz not null,
 primary key(tenant_id,job_key),
 foreign key(tenant_id,customer_id,product_id) references naxa360_ref.workflow_context,
 check((job->>'tenantId'=tenant_id and job->>'customerId'=customer_id and job->>'productId'=product_id and job->>'key'=job_key) is true)
);
alter table naxa360_ref.workflow_outbox enable row level security;
create policy workflow_outbox_read on naxa360_ref.workflow_outbox for select to n360_workflow using(naxa360_ref.can_access(tenant_id,'read'));
create policy workflow_outbox_insert on naxa360_ref.workflow_outbox for insert to n360_workflow with check(naxa360_ref.can_access(tenant_id,'read'));
create policy workflow_outbox_update on naxa360_ref.workflow_outbox for update to n360_workflow using(naxa360_ref.can_access(tenant_id,'read')) with check(naxa360_ref.can_access(tenant_id,'read'));
grant select,insert on naxa360_ref.workflow_outbox to n360_workflow;
grant update(job,status,attempts,next_attempt_at,updated_at) on naxa360_ref.workflow_outbox to n360_workflow;
create table naxa360_ref.workflow_attempt(
 tenant_id text not null, job_key text not null, attempt_no integer not null check(attempt_no>0),
 outcome text not null check(outcome in ('delivered','failed','uncertain')),
 simulated_at timestamptz not null,
 primary key(tenant_id,job_key,attempt_no),
 foreign key(tenant_id,job_key) references naxa360_ref.workflow_outbox
);
alter table naxa360_ref.workflow_attempt enable row level security;
create policy workflow_attempt_read on naxa360_ref.workflow_attempt for select to n360_workflow using(naxa360_ref.can_access(tenant_id,'read'));
create policy workflow_attempt_insert on naxa360_ref.workflow_attempt for insert to n360_workflow with check(naxa360_ref.can_access(tenant_id,'read'));
grant select,insert on naxa360_ref.workflow_attempt to n360_workflow;
-- Terminal results never reopened, even by a direct worker update.
create function naxa360_ref.workflow_terminal_guard() returns trigger language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if old.status in ('delivered','dead','uncertain') and new is distinct from old then raise exception 'TERMINAL_JOB' using errcode='23514'; end if;
 if new.attempts<old.attempts then raise exception 'ATTEMPT_REGRESSION' using errcode='23514'; end if;
 return new;
end $$;
create trigger workflow_terminal_guard before update on naxa360_ref.workflow_outbox for each row execute function naxa360_ref.workflow_terminal_guard();
revoke execute on function naxa360_ref.workflow_terminal_guard() from public;
revoke all on naxa360_ref.workflow_context,naxa360_ref.workflow_outbox,naxa360_ref.workflow_attempt from public;
-- Separate activation authority. Ordinary workers retain read-only configuration.
create role n360_workflow_config nologin;
grant n360_workflow to n360_workflow_config;
grant update(rules,max_source_age_days) on naxa360_ref.workflow_context to n360_workflow_config;
create table naxa360_ref.workflow_activation(
 tenant_id text not null,customer_id text not null,product_id text not null,
 workspace_id text not null,policy_id text not null,policy_version bigint not null check(policy_version>0),
 activated_by text not null,activated_at timestamptz not null,
 primary key(tenant_id,customer_id,product_id),
 foreign key(tenant_id,customer_id,product_id) references naxa360_ref.workflow_context
);
alter table naxa360_ref.workflow_activation enable row level security;
create policy activation_read on naxa360_ref.workflow_activation for select to n360_workflow using(naxa360_ref.can_access(tenant_id,'read'));
create policy activation_insert on naxa360_ref.workflow_activation for insert to n360_workflow_config with check(naxa360_ref.can_access(tenant_id,'read'));
create policy activation_update on naxa360_ref.workflow_activation for update to n360_workflow_config using(naxa360_ref.can_access(tenant_id,'read')) with check(naxa360_ref.can_access(tenant_id,'read'));
grant select on naxa360_ref.workflow_activation to n360_workflow;
grant insert,update(policy_version,activated_by,activated_at) on naxa360_ref.workflow_activation to n360_workflow_config;
revoke all on naxa360_ref.workflow_activation from public;
commit;
