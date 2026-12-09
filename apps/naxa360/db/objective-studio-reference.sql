-- B4.6 Studio: disposable reference, reuse objective_command without direct table grants.
begin;
create function naxa360_ref.objective_studio_state(t text,r text,p text,a timestamptz)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $studio$
declare per naxa360_ref.objective_period%rowtype; rev naxa360_ref.objective_revision%rowtype; c naxa360_ref.team_cohort%rowtype; rights jsonb; roster jsonb; published boolean; simulated boolean;
begin
 select coalesce(jsonb_agg(x order by x),'[]'::jsonb) into rights
 from unnest(array['author','approve','close','delegate']) x
 where naxa360_ref.objective_allowed(t,r,p,a,x);
 if jsonb_array_length(rights)=0 then return jsonb_build_object('status','FORBIDDEN'); end if;
 select * into per from naxa360_ref.objective_period where (tenant_id,root_id,product_id,as_of)=(t,r,p,a);
 if not found then return jsonb_build_object('status','NOT_CONFIGURED'); end if;
 select * into c from naxa360_ref.team_cohort where (tenant_id,root_id,product_id,as_of)=(t,r,p,a);
 if c.version is distinct from per.cohort_version then return jsonb_build_object('status','COHORT_CHANGED'); end if;
 select * into rev from naxa360_ref.objective_revision where (tenant_id,root_id,product_id,as_of)=(t,r,p,a) order by revision desc limit 1;
 select exists(select 1 from naxa360_ref.objective_journal where (tenant_id,root_id,product_id,as_of)=(t,r,p,a) and action='publish'),
 exists(select 1 from naxa360_ref.objective_journal where (tenant_id,root_id,product_id,as_of,revision)=(t,r,p,a,rev.revision) and action='simulate') into published,simulated;
 with recursive units(id) as (
 select n->>'id' from jsonb_array_elements(c.nodes) n where n->>'tenantId'=t and n->>'id'=r
 union select n->>'id' from jsonb_array_elements(c.nodes) n join units u on n->>'parentId'=u.id where n->>'tenantId'=t
 ), rows as (
 select 'unit' kind,id from units
 union all select 'personal',n->>'commercialId' from jsonb_array_elements(c.assignments) n join units u on n->>'unitId'=u.id where n->>'tenantId'=t
 )
 select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'id',id) order by kind,id),'[]'::jsonb) into roster from rows;
 return jsonb_build_object('status','OK','revision',coalesce(rev.revision,0),'plan',rev.plan,'roster',roster,
 'closed',per.closed_at is not null,'published',published,'simulated',simulated,'capabilities',rights,'ownDraft',coalesce(rev.authored_by=session_user,false),'cohortVersion',c.version);
end $studio$;
-- Map only known business exceptions, never return SQL text or internal database errors.
create function naxa360_ref.objective_studio_command(t text,r text,p text,a timestamptz,cmd text,expected integer,data jsonb)
returns jsonb language plpgsql security invoker set search_path=pg_catalog as $studio$
begin
 if cmd not in ('save','simulate','publish','close') then return jsonb_build_object('status','INVALID_COMMAND'); end if;
 return naxa360_ref.objective_command(t,r,p,a,cmd,expected,data);
exception
 when insufficient_privilege then return jsonb_build_object('status',case when sqlerrm='SELF_APPROVAL' then 'SELF_APPROVAL' else 'FORBIDDEN' end);
 when exclusion_violation or unique_violation then return jsonb_build_object('status','PUBLICATION_CONFLICT');
 when raise_exception then
 if sqlerrm in ('PERIOD_NOT_CONFIGURED','PERIOD_CLOSED','STALE_REVISION','ALREADY_PUBLISHED','NO_DRAFT','SIMULATION_REQUIRED','COHORT_CHANGED','INVALID_PLAN','DUPLICATE_PLAN_ROW','ALLOCATION_MISMATCH') then return jsonb_build_object('status',sqlerrm); end if;
 raise;
end $studio$;
revoke execute on function naxa360_ref.objective_studio_state(text,text,text,timestamptz),naxa360_ref.objective_studio_command(text,text,text,timestamptz,text,integer,jsonb) from public;
grant execute on function naxa360_ref.objective_studio_state(text,text,text,timestamptz),naxa360_ref.objective_studio_command(text,text,text,timestamptz,text,integer,jsonb) to n360_objective_operator;
commit;
