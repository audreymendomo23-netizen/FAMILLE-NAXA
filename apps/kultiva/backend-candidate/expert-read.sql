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
-- Direct tables remain read-only; owner-controlled RPC candidates.
create function agricolte_candidate.issue_grant(p_id uuid,p_case uuid,p_expert uuid,p_expires timestamptz,p_subject boolean,p_observations boolean)
returns uuid language plpgsql security definer set search_path=pg_catalog as $agricolte$
declare c agricolte_candidate.cases%rowtype;
begin
 select * into c from agricolte_candidate.cases where id=p_case for update;
 if not found or not c.open or c.owner_id is distinct from auth.uid() or not exists(select 1 from agricolte_candidate.memberships m where m.organization_id=c.organization_id and m.user_id=c.owner_id and m.active) then raise exception 'grant denied' using errcode='42501';end if;
 if p_id is null or p_expires is null or p_expires<=now() or p_expires>now()+interval '30 days' or p_subject is null or p_observations is null or not (p_subject or p_observations) or not exists(select 1 from agricolte_candidate.experts e where e.user_id=p_expert and e.verified) then raise exception 'grant invalid' using errcode='22023';end if;
 insert into agricolte_candidate.grants(id,case_id,organization_id,expert_id,expires_at,subject_allowed,observations_allowed) values(p_id,c.id,c.organization_id,p_expert,p_expires,p_subject,p_observations);
 return p_id;
end $agricolte$;
create function agricolte_candidate.revoke_grant(p_id uuid)
returns boolean language plpgsql security definer set search_path=pg_catalog as $agricolte$
declare c agricolte_candidate.cases%rowtype;
begin
 select ca.* into c from agricolte_candidate.cases ca join agricolte_candidate.grants g on g.case_id=ca.id and g.organization_id=ca.organization_id where g.id=p_id for update of ca;
 if not found or c.owner_id is distinct from auth.uid() or not exists(select 1 from agricolte_candidate.memberships m where m.organization_id=c.organization_id and m.user_id=c.owner_id and m.active) then raise exception 'grant denied' using errcode='42501';end if;
 update agricolte_candidate.grants set revoked_at=now() where id=p_id and revoked_at is null;
 return true;
end $agricolte$;
revoke all on function agricolte_candidate.issue_grant(uuid,uuid,uuid,timestamptz,boolean,boolean),agricolte_candidate.revoke_grant(uuid) from public,anon,authenticated;
grant execute on function agricolte_candidate.issue_grant(uuid,uuid,uuid,timestamptz,boolean,boolean),agricolte_candidate.revoke_grant(uuid) to authenticated;
-- No live transport, notification or hosted deployment.

-- Candidate expert notes: only an authenticated verified expert with a current grant can submit.
create function agricolte_candidate.grant_owner_active(p_grant uuid)
returns boolean language sql stable security definer set search_path=pg_catalog as $ownercheck$
 select exists(select 1 from agricolte_candidate.grants g join agricolte_candidate.cases c on c.id=g.case_id and c.organization_id=g.organization_id join agricolte_candidate.memberships m on m.organization_id=c.organization_id and m.user_id=c.owner_id where g.id=p_grant and g.expert_id=auth.uid() and m.active and c.open);
$ownercheck$;
revoke all on function agricolte_candidate.grant_owner_active(uuid) from public,anon,authenticated;
grant execute on function agricolte_candidate.grant_owner_active(uuid) to authenticated;
alter policy expert_grant on agricolte_candidate.grants using(expert_id=(select auth.uid()) and revoked_at is null and expires_at>now() and exists(select 1 from agricolte_candidate.experts e where e.user_id=expert_id and e.verified) and agricolte_candidate.grant_owner_active(id));
create table agricolte_candidate.expert_notes(
 id uuid primary key,grant_id uuid not null references agricolte_candidate.grants(id),case_id uuid not null,organization_id uuid not null,expert_id uuid not null,
 note text not null check(length(btrim(note)) between 1 and 500),created_at timestamptz not null default now(),
 foreign key(case_id,organization_id) references agricolte_candidate.cases(id,organization_id)
);
alter table agricolte_candidate.expert_notes enable row level security;
revoke all on agricolte_candidate.expert_notes from public,anon,authenticated;
grant select on agricolte_candidate.expert_notes to authenticated;
create policy note_read on agricolte_candidate.expert_notes for select to authenticated using(
 exists(select 1 from agricolte_candidate.cases c where c.id=case_id and c.organization_id=expert_notes.organization_id and c.owner_id=auth.uid() and exists(select 1 from agricolte_candidate.memberships m where m.organization_id=c.organization_id and m.user_id=c.owner_id and m.active))
 or (expert_id=auth.uid() and exists(select 1 from agricolte_candidate.grants g where g.id=grant_id and g.case_id=expert_notes.case_id and g.organization_id=expert_notes.organization_id))
);
create function agricolte_candidate.submit_expert_note(p_id uuid,p_grant uuid,p_note text)
returns uuid language plpgsql security definer set search_path=pg_catalog as $notes$
declare g agricolte_candidate.grants%rowtype; c agricolte_candidate.cases%rowtype;
begin
 select * into g from agricolte_candidate.grants where id=p_grant;
 if not found or g.expert_id is distinct from auth.uid() then raise exception 'note denied' using errcode='42501';end if;
 select * into c from agricolte_candidate.cases where id=g.case_id and organization_id=g.organization_id for update;
 select * into g from agricolte_candidate.grants where id=p_grant for update;
 if not found or not c.open or g.revoked_at is not null or g.expires_at<=now() or not exists(select 1 from agricolte_candidate.experts e where e.user_id=g.expert_id and e.verified) or not exists(select 1 from agricolte_candidate.memberships m where m.organization_id=c.organization_id and m.user_id=c.owner_id and m.active) then raise exception 'note denied' using errcode='42501';end if;
 if p_id is null or p_note is null or length(btrim(p_note)) not between 1 and 500 then raise exception 'note invalid' using errcode='22023';end if;
 insert into agricolte_candidate.expert_notes(id,grant_id,case_id,organization_id,expert_id,note) values(p_id,g.id,c.id,c.organization_id,g.expert_id,btrim(p_note));
 return p_id;
end $notes$;
revoke all on function agricolte_candidate.submit_expert_note(uuid,uuid,text) from public,anon,authenticated;
grant execute on function agricolte_candidate.submit_expert_note(uuid,uuid,text) to authenticated;

-- Owner lifecycle RPCs. Membership is resolved from auth.uid; direct table writes remain forbidden.
create function agricolte_candidate.open_case(p_case uuid,p_org uuid,p_subject text)
returns uuid language plpgsql security definer set search_path=pg_catalog as $caseopen$
declare actor uuid:=auth.uid(); prior agricolte_candidate.cases%rowtype;
begin
 if actor is null or not exists(select 1 from agricolte_candidate.memberships m where m.organization_id=p_org and m.user_id=actor and m.active) then raise exception 'case denied' using errcode='42501';end if;
 if p_case is null or p_subject is null or length(btrim(p_subject)) not between 1 and 500 then raise exception 'case invalid' using errcode='22023';end if;
 insert into agricolte_candidate.cases(id,organization_id,owner_id) values(p_case,p_org,actor) on conflict(id) do nothing;
 select * into prior from agricolte_candidate.cases where id=p_case for update;
 if prior.owner_id is distinct from actor or prior.organization_id is distinct from p_org then raise exception 'case denied' using errcode='42501';end if;
 insert into agricolte_candidate.subjects(case_id,organization_id,subject) values(p_case,p_org,btrim(p_subject)) on conflict(case_id) do nothing;
 if not exists(select 1 from agricolte_candidate.subjects z where z.case_id=p_case and z.organization_id=p_org and z.subject=btrim(p_subject)) then raise exception 'case collision' using errcode='22023';end if;
 return p_case;
end $caseopen$;
create function agricolte_candidate.record_observation(p_id uuid,p_case uuid,p_at timestamptz,p_note text,p_severity smallint)
returns uuid language plpgsql security definer set search_path=pg_catalog as $observation$
declare c agricolte_candidate.cases%rowtype;
begin
 select * into c from agricolte_candidate.cases where id=p_case for update;
 if not found or c.owner_id is distinct from auth.uid() or not exists(select 1 from agricolte_candidate.memberships m where m.organization_id=c.organization_id and m.user_id=c.owner_id and m.active) then raise exception 'observation denied' using errcode='42501';end if;
 if p_id is null or p_at is null or p_at>now()+interval '5 minutes' or p_note is null or length(btrim(p_note)) not between 1 and 500 or p_severity is null or p_severity not between 0 and 5 then raise exception 'observation invalid' using errcode='22023';end if;
 if exists(select 1 from agricolte_candidate.observations o where o.id=p_id and o.case_id=c.id and o.organization_id=c.organization_id and o.observed_at=p_at and o.note=btrim(p_note) and o.severity=p_severity) then return p_id;end if;
 if not c.open then raise exception 'case closed' using errcode='42501';end if;
 insert into agricolte_candidate.observations(id,case_id,organization_id,observed_at,note,severity) values(p_id,c.id,c.organization_id,p_at,btrim(p_note),p_severity);
 return p_id;
end $observation$;
create function agricolte_candidate.close_case(p_case uuid)
returns boolean language plpgsql security definer set search_path=pg_catalog as $caseclose$
declare c agricolte_candidate.cases%rowtype;
begin
 select * into c from agricolte_candidate.cases where id=p_case for update;
 if not found or c.owner_id is distinct from auth.uid() or not exists(select 1 from agricolte_candidate.memberships m where m.organization_id=c.organization_id and m.user_id=c.owner_id and m.active) then raise exception 'case denied' using errcode='42501';end if;
 update agricolte_candidate.cases set open=false where id=c.id;
 update agricolte_candidate.grants set revoked_at=now() where case_id=c.id and organization_id=c.organization_id and revoked_at is null;
 return true;
end $caseclose$;
revoke all on function agricolte_candidate.open_case(uuid,uuid,text),agricolte_candidate.record_observation(uuid,uuid,timestamptz,text,smallint),agricolte_candidate.close_case(uuid) from public,anon,authenticated;
grant execute on function agricolte_candidate.open_case(uuid,uuid,text),agricolte_candidate.record_observation(uuid,uuid,timestamptz,text,smallint),agricolte_candidate.close_case(uuid) to authenticated;
commit;
