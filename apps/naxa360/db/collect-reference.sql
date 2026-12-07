-- Smart Collect reference, isolated disposable PostgreSQL only.
begin;
create role n360_collector nologin;
grant n360_reader to n360_collector;
create table naxa360_ref.collect_device(
 tenant_id text not null, actor_id text not null, device_id text not null, db_login name not null,
 active boolean not null default true,
 primary key(tenant_id,actor_id,device_id)
);
alter table naxa360_ref.collect_device enable row level security;
create policy device_read on naxa360_ref.collect_device for select to n360_collector
 using(db_login=current_user and active and naxa360_ref.can_access(tenant_id,'read'));
grant select on naxa360_ref.collect_device to n360_collector;
create table naxa360_ref.collect_form(
 tenant_id text not null, form_id text not null, version integer not null check(version>0),
 product_id text not null, effective tstzrange not null,
 fields jsonb not null check(jsonb_typeof(fields)='array'),
 max_offline_days integer not null check(max_offline_days>=0),
 primary key(tenant_id,form_id,version),
 check(not isempty(effective) and lower_inc(effective) and not upper_inc(effective) and not lower_inf(effective)),
 exclude using gist(tenant_id with =,form_id with =,effective with &&)
);
alter table naxa360_ref.collect_form enable row level security;
create policy form_read on naxa360_ref.collect_form for select to n360_collector using(naxa360_ref.can_access(tenant_id,'read'));
grant select on naxa360_ref.collect_form to n360_collector;
create table naxa360_ref.collect_grant(
 tenant_id text not null, actor_id text not null, product_id text not null, db_login name not null,
 primary key(tenant_id,actor_id,product_id)
);
alter table naxa360_ref.collect_grant enable row level security;
create policy collect_grant_read on naxa360_ref.collect_grant for select to n360_collector using(db_login=current_user and naxa360_ref.can_access(tenant_id,'read'));
grant select on naxa360_ref.collect_grant to n360_collector;
create table naxa360_ref.collect_submission(
 tenant_id text not null, actor_id text not null, device_id text not null, event_id text not null,
 device_sequence bigint not null check(device_sequence>0),
 form_id text not null, form_version integer not null, product_id text not null,
 occurred_at timestamptz not null, received_at timestamptz not null default clock_timestamp(),
 fingerprint text not null check(fingerprint ~ '^[a-f0-9]{64}$'),
 payload jsonb not null check(jsonb_typeof(payload)='object'),
 event_type text generated always as ('activity.declared'::text) stored,
 primary key(tenant_id,actor_id,device_id,event_id),
 unique(tenant_id,actor_id,device_id,device_sequence),
 foreign key(tenant_id,actor_id,device_id) references naxa360_ref.collect_device,
 foreign key(tenant_id,form_id,form_version) references naxa360_ref.collect_form,
 check(isfinite(occurred_at) and occurred_at<=received_at)
);
alter table naxa360_ref.collect_submission enable row level security;
create policy submission_read on naxa360_ref.collect_submission for select to n360_collector using(
 exists(select 1 from naxa360_ref.collect_device d where d.tenant_id=collect_submission.tenant_id and d.actor_id=collect_submission.actor_id and d.device_id=collect_submission.device_id)
 and exists(select 1 from naxa360_ref.collect_grant g where g.tenant_id=collect_submission.tenant_id and g.actor_id=collect_submission.actor_id and g.product_id=collect_submission.product_id));
create policy submission_insert on naxa360_ref.collect_submission for insert to n360_collector with check(
 exists(select 1 from naxa360_ref.collect_device d where d.tenant_id=collect_submission.tenant_id and d.actor_id=collect_submission.actor_id and d.device_id=collect_submission.device_id)
 and exists(select 1 from naxa360_ref.collect_grant g where g.tenant_id=collect_submission.tenant_id and g.actor_id=collect_submission.actor_id and g.product_id=collect_submission.product_id)
 and exists(select 1 from naxa360_ref.collect_form f where f.tenant_id=collect_submission.tenant_id and f.form_id=collect_submission.form_id and f.version=collect_submission.form_version and f.product_id=collect_submission.product_id and f.effective @> collect_submission.occurred_at));
grant select on naxa360_ref.collect_submission to n360_collector;
grant insert(tenant_id,actor_id,device_id,event_id,device_sequence,form_id,form_version,product_id,occurred_at,fingerprint,payload) on naxa360_ref.collect_submission to n360_collector;
revoke all on naxa360_ref.collect_device,naxa360_ref.collect_form,naxa360_ref.collect_grant,naxa360_ref.collect_submission from public;
commit;
