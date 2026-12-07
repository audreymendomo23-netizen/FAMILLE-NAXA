-- B3.2 disposable reference: pipeline persistence. No live migration.
begin;
create role n360_crm nologin;
grant n360_reader to n360_crm;
create table naxa360_ref.crm_pipeline_policy(
 tenant_id text not null, product_id text not null, policy_id text not null, version integer not null check(version>0),
 effective tstzrange not null, config jsonb not null check(jsonb_typeof(config)='object'),
 primary key(tenant_id,policy_id,version),
 check(not isempty(effective) and lower_inc(effective) and not upper_inc(effective) and not lower_inf(effective)),
 exclude using gist(tenant_id with =,product_id with =,effective with &&)
);
create table naxa360_ref.crm_opportunity(
 tenant_id text not null, opportunity_id text not null, product_id text not null, prospect_ref text not null,
 stage_id text not null, revision integer not null check(revision>0),
 primary key(tenant_id,opportunity_id)
);
create table naxa360_ref.crm_opportunity_grant(
 tenant_id text not null, opportunity_id text not null, actor_id text not null, db_login name not null,
 can_transition boolean not null, primary key(tenant_id,opportunity_id,db_login),
 foreign key(tenant_id,opportunity_id) references naxa360_ref.crm_opportunity
);
create table naxa360_ref.crm_transition_log(
 tenant_id text not null, opportunity_id text not null, actor_id text not null, request_id text not null,
 fingerprint text not null check(fingerprint ~ '^[a-f0-9]{64}$'), previous_revision integer not null,
 policy_id text not null, policy_version integer not null, event jsonb not null, response jsonb not null,
 primary key(tenant_id,actor_id,request_id), unique(tenant_id,opportunity_id,previous_revision),
 foreign key(tenant_id,opportunity_id) references naxa360_ref.crm_opportunity,
 foreign key(tenant_id,policy_id,policy_version) references naxa360_ref.crm_pipeline_policy,
 check((event->>'eventType'='opportunity.stage_changed' and event->>'tenantId'=tenant_id and event->>'opportunityId'=opportunity_id and event->>'actorId'=actor_id and event->>'requestId'=request_id) is true)
);
alter table naxa360_ref.crm_pipeline_policy enable row level security;
alter table naxa360_ref.crm_opportunity enable row level security;
alter table naxa360_ref.crm_opportunity_grant enable row level security;
alter table naxa360_ref.crm_transition_log enable row level security;
create policy crm_policy_read on naxa360_ref.crm_pipeline_policy for select to n360_crm using(naxa360_ref.can_access(tenant_id,'read'));
create policy crm_grant_read on naxa360_ref.crm_opportunity_grant for select to n360_crm using(db_login=current_user and naxa360_ref.can_access(tenant_id,'read'));
create policy crm_opp_read on naxa360_ref.crm_opportunity for select to n360_crm using(exists(select 1 from naxa360_ref.crm_opportunity_grant g where g.tenant_id=crm_opportunity.tenant_id and g.opportunity_id=crm_opportunity.opportunity_id));
create policy crm_opp_write on naxa360_ref.crm_opportunity for update to n360_crm using(exists(select 1 from naxa360_ref.crm_opportunity_grant g where g.tenant_id=crm_opportunity.tenant_id and g.opportunity_id=crm_opportunity.opportunity_id and g.can_transition)) with check(exists(select 1 from naxa360_ref.crm_opportunity_grant g where g.tenant_id=crm_opportunity.tenant_id and g.opportunity_id=crm_opportunity.opportunity_id and g.can_transition));
create policy crm_log_read on naxa360_ref.crm_transition_log for select to n360_crm using(exists(select 1 from naxa360_ref.crm_opportunity_grant g where g.tenant_id=crm_transition_log.tenant_id and g.opportunity_id=crm_transition_log.opportunity_id and g.actor_id=crm_transition_log.actor_id and g.can_transition));
create policy crm_log_write on naxa360_ref.crm_transition_log for insert to n360_crm with check(exists(select 1 from naxa360_ref.crm_opportunity_grant g where g.tenant_id=crm_transition_log.tenant_id and g.opportunity_id=crm_transition_log.opportunity_id and g.actor_id=crm_transition_log.actor_id and g.can_transition));
grant select on naxa360_ref.crm_pipeline_policy,naxa360_ref.crm_opportunity,naxa360_ref.crm_opportunity_grant,naxa360_ref.crm_transition_log to n360_crm;
grant update(stage_id,revision) on naxa360_ref.crm_opportunity to n360_crm;
grant insert on naxa360_ref.crm_transition_log to n360_crm;
revoke all on naxa360_ref.crm_pipeline_policy,naxa360_ref.crm_opportunity,naxa360_ref.crm_opportunity_grant,naxa360_ref.crm_transition_log from public;
commit;
