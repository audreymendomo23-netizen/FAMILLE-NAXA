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
-- Durable reconciliation cadence, not a delivery schedule or provider acknowledgement.
create table naxa360_ref.workflow_schedule(
 tenant_id text not null,customer_id text not null,product_id text not null,
 next_run_at timestamptz not null,last_run_at timestamptz,
 primary key(tenant_id,customer_id,product_id),
 foreign key(tenant_id,customer_id,product_id) references naxa360_ref.workflow_activation
);
alter table naxa360_ref.workflow_schedule enable row level security;
create policy schedule_read on naxa360_ref.workflow_schedule for select to n360_workflow using(naxa360_ref.can_access(tenant_id,'read'));
create policy schedule_insert on naxa360_ref.workflow_schedule for insert to n360_workflow with check(naxa360_ref.can_access(tenant_id,'read'));
create policy schedule_update on naxa360_ref.workflow_schedule for update to n360_workflow using(naxa360_ref.can_access(tenant_id,'read')) with check(naxa360_ref.can_access(tenant_id,'read'));
grant select,insert,update(next_run_at,last_run_at) on naxa360_ref.workflow_schedule to n360_workflow;
-- Trusted event adapters have a separate role and provisioned source/type authority.
create role n360_workflow_signal nologin;
grant n360_workflow to n360_workflow_signal;
create table naxa360_ref.workflow_signal_authority(
 tenant_id text not null,product_id text not null,source_id text not null,kind text not null check(kind in ('response','payment','renewal')),
 db_login name not null,primary key(tenant_id,product_id,source_id,kind,db_login)
);
alter table naxa360_ref.workflow_signal_authority enable row level security;
create policy signal_authority_read on naxa360_ref.workflow_signal_authority for select to n360_workflow_signal using(db_login=current_user and naxa360_ref.can_access(tenant_id,'read'));
grant select on naxa360_ref.workflow_signal_authority to n360_workflow_signal;
create table naxa360_ref.workflow_stop_event(
 tenant_id text not null,customer_id text not null,product_id text not null,source_id text not null,event_id text not null,
 kind text not null check(kind in ('response','payment','renewal')),
 reference_kind text not null check(reference_kind in ('last_significant_activity','subscription_expiry')),
 reference_id text not null,occurred_at timestamptz not null,received_at timestamptz not null,
 check(occurred_at<=received_at),primary key(tenant_id,source_id,event_id),
 foreign key(tenant_id,customer_id,product_id) references naxa360_ref.workflow_context
);
alter table naxa360_ref.workflow_stop_event enable row level security;
create policy stop_read on naxa360_ref.workflow_stop_event for select to n360_workflow using(naxa360_ref.can_access(tenant_id,'read'));
create policy stop_insert on naxa360_ref.workflow_stop_event for insert to n360_workflow_signal with check(naxa360_ref.can_access(tenant_id,'read') and exists(select 1 from naxa360_ref.workflow_signal_authority a where a.tenant_id=workflow_stop_event.tenant_id and a.product_id=workflow_stop_event.product_id and a.source_id=workflow_stop_event.source_id and a.kind=workflow_stop_event.kind and a.db_login=current_user));
grant select on naxa360_ref.workflow_stop_event to n360_workflow;
grant insert on naxa360_ref.workflow_stop_event to n360_workflow_signal;
revoke all on naxa360_ref.workflow_schedule,naxa360_ref.workflow_stop_event,naxa360_ref.workflow_signal_authority from public;
-- Reconciliation failures are distinct from delivery attempts; never create a delivery receipt.
create table naxa360_ref.workflow_reconcile_retry(
 tenant_id text not null,customer_id text not null,product_id text not null,
 failures integer not null check(failures>0),last_failed_at timestamptz not null,next_retry_at timestamptz not null,
 quarantined boolean not null default false,primary key(tenant_id,customer_id,product_id),
 foreign key(tenant_id,customer_id,product_id) references naxa360_ref.workflow_activation
);
alter table naxa360_ref.workflow_reconcile_retry enable row level security;
create policy retry_read on naxa360_ref.workflow_reconcile_retry for select to n360_workflow using(naxa360_ref.can_access(tenant_id,'read'));
create policy retry_write on naxa360_ref.workflow_reconcile_retry for insert to n360_workflow with check(naxa360_ref.can_access(tenant_id,'read'));
create policy retry_update on naxa360_ref.workflow_reconcile_retry for update to n360_workflow using(naxa360_ref.can_access(tenant_id,'read')) with check(naxa360_ref.can_access(tenant_id,'read'));
create policy retry_delete on naxa360_ref.workflow_reconcile_retry for delete to n360_workflow using(naxa360_ref.can_access(tenant_id,'read') and not quarantined);
grant select,insert,update(failures,last_failed_at,next_retry_at,quarantined),delete on naxa360_ref.workflow_reconcile_retry to n360_workflow;
-- Durable incident history; no raw error/PII stored.
create table naxa360_ref.workflow_reconcile_incident(
 tenant_id text not null,customer_id text not null,product_id text not null,
 occurred_at timestamptz not null,event_kind text not null check(event_kind in ('FAILED','RECOVERED','QUARANTINED','RESUMED')),
 failures integer not null check(failures>=0),primary key(tenant_id,customer_id,product_id,occurred_at,event_kind),
 foreign key(tenant_id,customer_id,product_id) references naxa360_ref.workflow_activation
);
alter table naxa360_ref.workflow_reconcile_incident enable row level security;
create policy incident_read on naxa360_ref.workflow_reconcile_incident for select to n360_workflow using(naxa360_ref.can_access(tenant_id,'read'));
create policy incident_insert on naxa360_ref.workflow_reconcile_incident for insert to n360_workflow with check(naxa360_ref.can_access(tenant_id,'read'));
grant select,insert on naxa360_ref.workflow_reconcile_incident to n360_workflow;
-- Explicit recovery after repair; ordinary tick cannot automatically unquarantine.
create policy retry_admin_delete on naxa360_ref.workflow_reconcile_retry for delete to n360_workflow_config using(naxa360_ref.can_access(tenant_id,'read'));
revoke all on naxa360_ref.workflow_reconcile_retry,naxa360_ref.workflow_reconcile_incident from public;
commit;
