-- Disposable vertical reference, applied after collect-reference and crm-pipeline-reference.
begin;
create table naxa360_ref.crm_collect_mapping(
 tenant_id text not null, form_id text not null, form_version integer not null,
 kind_field text not null, kind_value text not null, label_field text not null,
 primary key(tenant_id,form_id,form_version),
 foreign key(tenant_id,form_id,form_version) references naxa360_ref.collect_form,
 check(kind_field<>label_field)
);
create table naxa360_ref.crm_prospect(
 tenant_id text not null, prospect_id text not null, owner_id text not null, owner_login name not null default current_user,
 device_id text not null, event_id text not null, product_id text not null, label text not null check(length(btrim(label)) between 1 and 200),
 created_at timestamptz not null default clock_timestamp(),
 primary key(tenant_id,prospect_id), unique(tenant_id,owner_id,device_id,event_id),
 foreign key(tenant_id,owner_id,device_id,event_id) references naxa360_ref.collect_submission
);
create table naxa360_ref.crm_opportunity_creation(
 tenant_id text not null, actor_id text not null, db_login name not null default current_user,
 request_id text not null, prospect_id text not null, opportunity_id text not null,
 product_id text not null, initial_stage text not null, policy_id text not null, policy_version integer not null,
 primary key(tenant_id,actor_id,request_id), unique(tenant_id,opportunity_id),
 foreign key(tenant_id,prospect_id) references naxa360_ref.crm_prospect,
 foreign key(tenant_id,opportunity_id) references naxa360_ref.crm_opportunity deferrable initially deferred,
 foreign key(tenant_id,policy_id,policy_version) references naxa360_ref.crm_pipeline_policy
);
alter table naxa360_ref.crm_collect_mapping enable row level security;
alter table naxa360_ref.crm_prospect enable row level security;
alter table naxa360_ref.crm_opportunity_creation enable row level security;
create policy map_read on naxa360_ref.crm_collect_mapping for select to n360_crm using(naxa360_ref.can_access(tenant_id,'read'));
create policy prospect_read on naxa360_ref.crm_prospect for select to n360_crm using(owner_login=current_user and naxa360_ref.can_access(tenant_id,'read'));
create policy prospect_insert on naxa360_ref.crm_prospect for insert to n360_crm with check(
 owner_login=current_user and naxa360_ref.can_access(tenant_id,'read') and exists(
 select 1 from naxa360_ref.collect_submission s join naxa360_ref.crm_collect_mapping m on m.tenant_id=s.tenant_id and m.form_id=s.form_id and m.form_version=s.form_version
 where s.tenant_id=crm_prospect.tenant_id and s.actor_id=crm_prospect.owner_id and s.device_id=crm_prospect.device_id and s.event_id=crm_prospect.event_id and s.product_id=crm_prospect.product_id
 and s.payload->>m.kind_field=m.kind_value and jsonb_typeof(s.payload->m.label_field)='string' and btrim(s.payload->>m.label_field)=crm_prospect.label));
create policy creation_read on naxa360_ref.crm_opportunity_creation for select to n360_crm using(db_login=current_user and naxa360_ref.can_access(tenant_id,'read'));
create policy creation_insert on naxa360_ref.crm_opportunity_creation for insert to n360_crm with check(
 db_login=current_user and naxa360_ref.can_access(tenant_id,'read') and exists(
 select 1 from naxa360_ref.crm_prospect p join naxa360_ref.collect_grant g on g.tenant_id=p.tenant_id and g.actor_id=p.owner_id and g.product_id=p.product_id
 join naxa360_ref.crm_pipeline_policy c on c.tenant_id=p.tenant_id and c.product_id=p.product_id
 where p.tenant_id=crm_opportunity_creation.tenant_id and p.prospect_id=crm_opportunity_creation.prospect_id and p.owner_id=crm_opportunity_creation.actor_id
 and p.product_id=crm_opportunity_creation.product_id and c.policy_id=crm_opportunity_creation.policy_id and c.version=crm_opportunity_creation.policy_version and c.config->>'initialStageId'=crm_opportunity_creation.initial_stage));
create policy crm_opp_create on naxa360_ref.crm_opportunity for insert to n360_crm with check(revision=1 and exists(
 select 1 from naxa360_ref.crm_opportunity_creation c where c.tenant_id=crm_opportunity.tenant_id and c.opportunity_id=crm_opportunity.opportunity_id and c.product_id=crm_opportunity.product_id and c.prospect_id=crm_opportunity.prospect_ref and c.initial_stage=crm_opportunity.stage_id));
create policy crm_grant_create on naxa360_ref.crm_opportunity_grant for insert to n360_crm with check(db_login=current_user and can_transition and exists(
 select 1 from naxa360_ref.crm_opportunity_creation c where c.tenant_id=crm_opportunity_grant.tenant_id and c.opportunity_id=crm_opportunity_grant.opportunity_id and c.actor_id=crm_opportunity_grant.actor_id));
grant select on naxa360_ref.crm_collect_mapping,naxa360_ref.crm_prospect,naxa360_ref.crm_opportunity_creation to n360_crm;
grant insert(tenant_id,prospect_id,owner_id,device_id,event_id,product_id,label) on naxa360_ref.crm_prospect to n360_crm;
grant insert(tenant_id,actor_id,request_id,prospect_id,opportunity_id,product_id,initial_stage,policy_id,policy_version) on naxa360_ref.crm_opportunity_creation to n360_crm;
grant insert on naxa360_ref.crm_opportunity,naxa360_ref.crm_opportunity_grant to n360_crm;
revoke all on naxa360_ref.crm_collect_mapping,naxa360_ref.crm_prospect,naxa360_ref.crm_opportunity_creation from public;
commit;
