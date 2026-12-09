-- CANDIDATE ONLY. No deployment, no production migration. Requires trusted provisioner.
begin;
create schema agricolte_candidate;
revoke all on schema agricolte_candidate from public, anon, authenticated;
grant usage on schema agricolte_candidate to authenticated;
create table agricolte_candidate.memberships(
 organization_id uuid not null,user_id uuid not null,active boolean not null default false,
 primary key(organization_id,user_id)
);
create table agricolte_candidate.experts(
 user_id uuid primary key,verified boolean not null default false
);
create table agricolte_candidate.cases(
 id uuid primary key,organization_id uuid not null,owner_id uuid not null,open boolean not null default true,
 unique(id,organization_id),foreign key(organization_id,owner_id) references agricolte_candidate.memberships(organization_id,user_id)
);
create table agricolte_candidate.grants(
 id uuid primary key,case_id uuid not null,organization_id uuid not null,expert_id uuid not null references agricolte_candidate.experts(user_id),
 expires_at timestamptz not null,revoked_at timestamptz,subject_allowed boolean not null default false,observations_allowed boolean not null default false,
 foreign key(case_id,organization_id) references agricolte_candidate.cases(id,organization_id),
 check(subject_allowed or observations_allowed)
);
create table agricolte_candidate.subjects(
 case_id uuid primary key,organization_id uuid not null,subject text not null check(length(subject)<=500),
 foreign key(case_id,organization_id) references agricolte_candidate.cases(id,organization_id)
);
create table agricolte_candidate.observations(
 id uuid primary key,case_id uuid not null,organization_id uuid not null,observed_at timestamptz not null,
 note text not null check(length(note)<=500),severity smallint not null check(severity between 0 and 5),
 foreign key(case_id,organization_id) references agricolte_candidate.cases(id,organization_id)
);
alter table agricolte_candidate.memberships enable row level security;
alter table agricolte_candidate.experts enable row level security;
alter table agricolte_candidate.cases enable row level security;
alter table agricolte_candidate.grants enable row level security;
alter table agricolte_candidate.subjects enable row level security;
alter table agricolte_candidate.observations enable row level security;
revoke all on all tables in schema agricolte_candidate from public, anon, authenticated;
grant select on all tables in schema agricolte_candidate to authenticated;
create policy own_membership on agricolte_candidate.memberships for select to authenticated using(user_id=(select auth.uid()) and active);
create policy own_expert on agricolte_candidate.experts for select to authenticated using(user_id=(select auth.uid()) and verified);
-- No recursive policy: grants only checks expert, case checks membership or active grant.
create policy expert_grant on agricolte_candidate.grants for select to authenticated using(
 expert_id=(select auth.uid()) and revoked_at is null and expires_at>now()
 and exists(select 1 from agricolte_candidate.experts e where e.user_id=expert_id and e.verified)
);
create policy case_access on agricolte_candidate.cases for select to authenticated using(
 (owner_id=(select auth.uid()) and exists(select 1 from agricolte_candidate.memberships m where m.organization_id=cases.organization_id and m.user_id=owner_id and m.active))
 or (open and exists(select 1 from agricolte_candidate.grants g where g.case_id=cases.id and g.organization_id=cases.organization_id))
);
create policy subject_access on agricolte_candidate.subjects for select to authenticated using(
 exists(select 1 from agricolte_candidate.cases c where c.id=case_id and c.organization_id=subjects.organization_id and
 ((c.owner_id=(select auth.uid()) and exists(select 1 from agricolte_candidate.memberships m where m.organization_id=c.organization_id and m.user_id=c.owner_id and m.active)) or (c.open and exists(select 1 from agricolte_candidate.grants g where g.case_id=c.id and g.organization_id=c.organization_id and g.subject_allowed))))
);
create policy observation_access on agricolte_candidate.observations for select to authenticated using(
 exists(select 1 from agricolte_candidate.cases c where c.id=case_id and c.organization_id=observations.organization_id and
 ((c.owner_id=(select auth.uid()) and exists(select 1 from agricolte_candidate.memberships m where m.organization_id=c.organization_id and m.user_id=c.owner_id and m.active)) or (c.open and exists(select 1 from agricolte_candidate.grants g where g.case_id=c.id and g.organization_id=c.organization_id and g.observations_allowed))))
);
-- Deliberately read-only. Trusted grant provisioning/revocation and delivery not yet implemented.
commit;
