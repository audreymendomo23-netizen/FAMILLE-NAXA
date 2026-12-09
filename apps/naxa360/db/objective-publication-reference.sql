-- NAXA 360 B4.4: disposable PostgreSQL reference; not a hosted migration.
begin;
create role n360_objective_operator nologin;
grant usage on schema naxa360_ref to n360_objective_operator;
-- Period and cohort are provisioned by a trusted administrator; no application DML.
create table naxa360_ref.objective_period(
 tenant_id text not null,root_id text not null,product_id text not null,as_of timestamptz not null,
 cohort_version integer not null,closed_at timestamptz,
 primary key(tenant_id,root_id,product_id,as_of),
 foreign key(tenant_id,root_id,product_id,as_of) references naxa360_ref.team_cohort
);
create table naxa360_ref.objective_authority(
 tenant_id text not null,root_id text not null,product_id text not null,actor name not null,
 capability text not null check(capability in ('author','approve','close','delegate')),
 primary key(tenant_id,root_id,product_id,actor,capability)
);
create table naxa360_ref.objective_revision(
 tenant_id text not null,root_id text not null,product_id text not null,as_of timestamptz not null,
 revision integer not null check(revision>0),plan jsonb not null,
 authored_by name not null,created_at timestamptz not null default clock_timestamp(),
 primary key(tenant_id,root_id,product_id,as_of,revision),
 foreign key(tenant_id,root_id,product_id,as_of) references naxa360_ref.objective_period
);
create table naxa360_ref.objective_delegation(
 tenant_id text not null,root_id text not null,product_id text not null,as_of timestamptz not null,
 actor name not null,granted_by name not null,expires_at timestamptz not null,
 primary key(tenant_id,root_id,product_id,as_of,actor),
 foreign key(tenant_id,root_id,product_id,as_of) references naxa360_ref.objective_period
);
create table naxa360_ref.objective_journal(
 event_id bigint generated always as identity primary key,
 tenant_id text not null,root_id text not null,product_id text not null,as_of timestamptz not null,
 revision integer,action text not null check(action in ('save','simulate','publish','delegate','revoke','close')),
 actor name not null,detail jsonb not null default '{}'::jsonb,recorded_at timestamptz not null default clock_timestamp(),
 foreign key(tenant_id,root_id,product_id,as_of) references naxa360_ref.objective_period
);
create unique index objective_one_publication on naxa360_ref.objective_journal(tenant_id,root_id,product_id,as_of) where action='publish';
-- Explicit session identity (not a caller-provided actor). All mutating commands serialize on period.
create function naxa360_ref.objective_allowed(t text,r text,p text,a timestamptz,c text) returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from naxa360_ref.objective_authority g where (g.tenant_id,g.root_id,g.product_id,g.actor,g.capability)=(t,r,p,session_user,c))
 or (c='author' and exists(select 1 from naxa360_ref.objective_delegation d join naxa360_ref.objective_authority g
 on (g.tenant_id,g.root_id,g.product_id,g.actor,g.capability)=(d.tenant_id,d.root_id,d.product_id,d.granted_by,'delegate')
 where (d.tenant_id,d.root_id,d.product_id,d.as_of,d.actor)=(t,r,p,a,session_user) and d.expires_at>statement_timestamp()))
$$;
-- Validate against the immutable, versioned cohort; reject missing/extra rows, duplicates and imbalance.
create function naxa360_ref.objective_validate(t text,r text,p text,a timestamptz,plan jsonb) returns void
language plpgsql security definer set search_path=pg_catalog as $$
declare c naxa360_ref.team_cohort%rowtype; v integer; bad boolean;
begin
 select * into c from naxa360_ref.team_cohort where (tenant_id,root_id,product_id,as_of)=(t,r,p,a) for share;
 select cohort_version into v from naxa360_ref.objective_period where (tenant_id,root_id,product_id,as_of)=(t,r,p,a);
 if c.version is distinct from v or v is null then raise exception 'COHORT_CHANGED'; end if;
 if jsonb_typeof(plan) is distinct from 'array' or jsonb_array_length(plan)=0 or jsonb_array_length(plan)>10000 then raise exception 'INVALID_PLAN'; end if;
 if exists(select 1 from jsonb_array_elements(plan) x where jsonb_typeof(x) is distinct from 'object' or not (x ?& array['kind','id','target','priority']) or x->>'kind' not in ('unit','personal') or coalesce(x->>'id','')='' or not naxa360_ref.uint(x->'target',9007199254740991) or not naxa360_ref.uint(x->'priority',9007199254740991)) then raise exception 'INVALID_PLAN'; end if;
 if (select count(*) from jsonb_array_elements(plan))<>(select count(distinct (x->>'kind',x->>'id')) from jsonb_array_elements(plan) x) or (select count(*) from jsonb_array_elements(plan))<>(select count(distinct x->>'priority') from jsonb_array_elements(plan) x) then raise exception 'DUPLICATE_PLAN_ROW'; end if;
 with recursive units(id,parent) as (
  select n->>'id',n->>'parentId' from jsonb_array_elements(c.nodes) n where n->>'id'=r and n->>'tenantId'=t
  union
  select n->>'id',n->>'parentId' from jsonb_array_elements(c.nodes) n join units u on n->>'parentId'=u.id where n->>'tenantId'=t
 ), members as (
  select n->>'commercialId' id,n->>'unitId' parent from jsonb_array_elements(c.assignments) n join units u on n->>'unitId'=u.id where n->>'tenantId'=t
 ), expected as (select 'unit' kind,id,parent from units union all select 'personal',id,parent from members),
 actual as (select x->>'kind' kind,x->>'id' id,(x->>'target')::numeric target from jsonb_array_elements(plan) x)
 select not exists(select 1 from members) or exists(select 1 from expected e full join actual x using(kind,id) where e.id is null or x.id is null)
 or exists(select 1 from expected e join actual x using(kind,id) where e.kind='unit' and x.target is distinct from (select sum(y.target) from expected ch join actual y using(kind,id) where ch.parent=e.id and not (ch.kind='unit' and ch.id=r))) into bad;
 if bad then raise exception 'ALLOCATION_MISMATCH'; end if;
end $$;
create function naxa360_ref.objective_command(t text,r text,p text,a timestamptz,cmd text,expected integer default null,data jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare per naxa360_ref.objective_period%rowtype; rev naxa360_ref.objective_revision%rowtype; c naxa360_ref.team_cohort%rowtype; x jsonb; pid text; cap text; target_actor name; expiry timestamptz; v integer;
begin
 cap:=case cmd when 'save' then 'author' when 'simulate' then 'author' when 'publish' then 'approve' when 'delegate' then 'delegate' when 'revoke' then 'delegate' when 'close' then 'close' else null end;
 if cap is null or not naxa360_ref.objective_allowed(t,r,p,a,cap) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into per from naxa360_ref.objective_period where (tenant_id,root_id,product_id,as_of)=(t,r,p,a) for update;
 if not found then raise exception 'PERIOD_NOT_CONFIGURED'; end if;
 if per.closed_at is not null then raise exception 'PERIOD_CLOSED'; end if;
 -- Recheck authority after lock acquisition.
 if not naxa360_ref.objective_allowed(t,r,p,a,cap) then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 select * into rev from naxa360_ref.objective_revision where (tenant_id,root_id,product_id,as_of)=(t,r,p,a) order by revision desc limit 1;
 v:=coalesce(rev.revision,0);
 if cmd in ('save','simulate','publish') then
  if expected is distinct from v then raise exception 'STALE_REVISION'; end if;
  if exists(select 1 from naxa360_ref.objective_journal where (tenant_id,root_id,product_id,as_of)=(t,r,p,a) and action='publish') then raise exception 'ALREADY_PUBLISHED'; end if;
 end if;
 if cmd='save' then
  perform naxa360_ref.objective_validate(t,r,p,a,data);
  v:=v+1;
  insert into naxa360_ref.objective_revision(tenant_id,root_id,product_id,as_of,revision,plan,authored_by) values(t,r,p,a,v,data,session_user);
 elsif cmd='simulate' then
  if v=0 then raise exception 'NO_DRAFT'; end if;
  perform naxa360_ref.objective_validate(t,r,p,a,rev.plan);
 elsif cmd='publish' then
  if v=0 then raise exception 'NO_DRAFT'; end if;
  if rev.authored_by=session_user then raise exception 'SELF_APPROVAL' using errcode='42501'; end if;
  if not exists(select 1 from naxa360_ref.objective_journal where (tenant_id,root_id,product_id,as_of,revision)=(t,r,p,a,v) and action='simulate') then raise exception 'SIMULATION_REQUIRED'; end if;
  perform naxa360_ref.objective_validate(t,r,p,a,rev.plan);
  select * into c from naxa360_ref.team_cohort where (tenant_id,root_id,product_id,as_of)=(t,r,p,a);
  -- Existing canonical policy store. No intermediate commit. A single conflicting row rolls back all rows.
  for x in select value from jsonb_array_elements(rev.plan) loop
   pid:='objective:'||md5(jsonb_build_array(t,r,p,a,x->>'kind',x->>'id')::text);
   insert into naxa360_ref.policy_version(tenant_id,policy_id,version,policy_type,scope,priority,effective,payload,authored_by)
    values(t,pid,v,'target',jsonb_build_object(case x->>'kind' when 'unit' then 'unitId' else 'assignmentId' end,x->>'id','productId',p),
    (x->>'priority')::bigint,tstzrange(c.period_start,c.as_of+interval '1 microsecond','[)'),jsonb_build_object('target',x->'target','direction','higher'),rev.authored_by);
   insert into naxa360_ref.publication(tenant_id,policy_id,version,approved_by) values(t,pid,v,session_user);
  end loop;
 elsif cmd='delegate' then
  target_actor:=(data->>'actor')::name; expiry:=(data->>'expiresAt')::timestamptz;
  if target_actor is null or target_actor=session_user or expiry is null or expiry<=clock_timestamp() or not exists(select 1 from pg_roles where rolname=target_actor and rolcanlogin) then raise exception 'INVALID_DELEGATION'; end if;
  insert into naxa360_ref.objective_delegation values(t,r,p,a,target_actor,session_user,expiry)
  on conflict(tenant_id,root_id,product_id,as_of,actor) do update set granted_by=excluded.granted_by,expires_at=excluded.expires_at;
 elsif cmd='revoke' then
  delete from naxa360_ref.objective_delegation where (tenant_id,root_id,product_id,as_of,actor,granted_by)=(t,r,p,a,(data->>'actor')::name,session_user);
  if not found then raise exception 'DELEGATION_NOT_FOUND'; end if;
 elsif cmd='close' then
  update naxa360_ref.objective_period set closed_at=clock_timestamp() where (tenant_id,root_id,product_id,as_of)=(t,r,p,a);
 end if;
 insert into naxa360_ref.objective_journal(tenant_id,root_id,product_id,as_of,revision,action,actor,detail)
 values(t,r,p,a,nullif(v,0),cmd,session_user,case when cmd in ('delegate','revoke') then jsonb_build_object('actor',data->>'actor','expiresAt',data->>'expiresAt') else '{}'::jsonb end);
 return jsonb_build_object('status',upper(cmd),'revision',v,'plan',case when cmd='simulate' then rev.plan else null end);
end $$;
-- No direct access to new tables or internal helpers by operators.
revoke all on naxa360_ref.objective_period,naxa360_ref.objective_authority,naxa360_ref.objective_revision,naxa360_ref.objective_delegation,naxa360_ref.objective_journal from public,n360_objective_operator;
revoke execute on function naxa360_ref.objective_allowed(text,text,text,timestamptz,text),naxa360_ref.objective_validate(text,text,text,timestamptz,jsonb),naxa360_ref.objective_command(text,text,text,timestamptz,text,integer,jsonb) from public;
grant execute on function naxa360_ref.objective_command(text,text,text,timestamptz,text,integer,jsonb) to n360_objective_operator;

-- B4.5: reserve the managed objective namespace and refuse generic target writes
-- overlapping managed product periods. Broad (no product) targets also overlap.
-- The command's trusted owner bypasses RLS; ordinary authors/approvers do not.
create function naxa360_ref.objective_generic_target_allowed(t text,k text,s jsonb,e tstzrange)
returns boolean language sql stable security definer set search_path=pg_catalog as $guard$
 select case
 when not exists(select 1 from naxa360_ref.membership m where m.tenant_id=t and m.db_login=session_user and m.capability in ('author','approve')) then false
 when k<>'target' then true
 else not exists(
  select 1 from naxa360_ref.objective_period p
  join naxa360_ref.team_cohort c on (p.tenant_id,p.root_id,p.product_id,p.as_of)=(c.tenant_id,c.root_id,c.product_id,c.as_of)
  where p.tenant_id=t
   and (s->>'productId' is null or s->>'productId'=p.product_id)
   and e && tstzrange(c.period_start,p.as_of+interval '1 microsecond','[)')
 ) end
$guard$;
revoke execute on function naxa360_ref.objective_generic_target_allowed(text,text,jsonb,tstzrange) from public;
grant execute on function naxa360_ref.objective_generic_target_allowed(text,text,jsonb,tstzrange) to n360_author,n360_approver;
create policy objective_generic_version_guard on naxa360_ref.policy_version
 as restrictive for insert to n360_author with check(
  policy_id not like 'objective:%' and naxa360_ref.objective_generic_target_allowed(tenant_id,policy_type,scope,effective)
 );
create policy objective_generic_publication_guard on naxa360_ref.publication
 as restrictive for insert to n360_approver with check(
  policy_id not like 'objective:%' and exists(
   select 1 from naxa360_ref.policy_version v
   where (v.tenant_id,v.policy_id,v.version)=(publication.tenant_id,publication.policy_id,publication.version)
    and naxa360_ref.objective_generic_target_allowed(v.tenant_id,v.policy_type,v.scope,v.effective)
  )
 );

commit;
