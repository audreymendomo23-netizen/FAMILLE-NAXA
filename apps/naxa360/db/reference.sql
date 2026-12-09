-- Isolated PostgreSQL reference schema. NOT a Supabase migration.
-- Run only in disposable PostgreSQL. Identity = authenticated database login role.
begin;
create extension if not exists btree_gist;
create schema naxa360_ref;
revoke all on schema naxa360_ref from public;
create role n360_reader nologin;
create role n360_author nologin;
create role n360_approver nologin;
create role n360_calculator nologin;
grant usage on schema naxa360_ref to n360_reader,n360_author,n360_approver,n360_calculator;
create table naxa360_ref.membership(
  tenant_id text not null check (tenant_id <> ''),
  db_login name not null,
  capability text not null check(capability in ('read','author','approve','calculate')),
  primary key(tenant_id,db_login,capability)
);
alter table naxa360_ref.membership enable row level security;
create policy own_membership on naxa360_ref.membership for select to n360_reader,n360_author,n360_approver,n360_calculator using(db_login=current_user);
grant select on naxa360_ref.membership to n360_reader,n360_author,n360_approver,n360_calculator;
create function naxa360_ref.can_access(t text,c text) returns boolean
language sql stable security invoker set search_path=pg_catalog
as $$ select exists(select 1 from naxa360_ref.membership m where m.tenant_id=t and m.db_login=current_user and m.capability=c) $$;
revoke all on function naxa360_ref.can_access(text,text) from public;
grant execute on function naxa360_ref.can_access(text,text) to n360_reader,n360_author,n360_approver,n360_calculator;
create function naxa360_ref.uint(v jsonb, max_value numeric) returns boolean
language sql immutable set search_path=pg_catalog
as $$ select case when jsonb_typeof(v)='number' then (v#>>'{}')::numeric between 0 and max_value and trunc((v#>>'{}')::numeric)=(v#>>'{}')::numeric else false end $$;
create function naxa360_ref.valid_scope(s jsonb) returns boolean language plpgsql immutable set search_path=pg_catalog as $$
begin
 if jsonb_typeof(s) is distinct from 'object' then return false; end if;
 return not exists(select 1 from jsonb_each(s) e where e.key not in ('organizationId','unitId','assignmentId','productId','territoryId','segmentId') or jsonb_typeof(e.value)<>'string' or btrim(e.value#>>'{}')='' or btrim(e.value#>>'{}')<>e.value#>>'{}');
end $$;
create function naxa360_ref.valid_payload(t text,p jsonb) returns boolean language plpgsql immutable set search_path=pg_catalog as $$
declare n int; total numeric;
begin
 if jsonb_typeof(p) is distinct from 'object' then return false; end if;
 select count(*) into n from jsonb_object_keys(p);
 case t
 when 'target' then return n=2 and p ?& array['target','direction'] and naxa360_ref.uint(p->'target',9007199254740991) and p->>'direction' in ('higher','lower');
 when 'lifecycle' then return n=4 and p ?& array['dormantAfter','inactiveAfter','unit','reference'] and naxa360_ref.uint(p->'dormantAfter',9007199254740991) and naxa360_ref.uint(p->'inactiveAfter',9007199254740991) and case when jsonb_typeof(p->'dormantAfter')='number' and jsonb_typeof(p->'inactiveAfter')='number' then (p->>'dormantAfter')::numeric>0 and (p->>'inactiveAfter')::numeric>(p->>'dormantAfter')::numeric else false end and (p->>'unit'='elapsed_days' or (p->>'unit'='calendar_months' and naxa360_ref.uint(p->'inactiveAfter',1200))) and p->>'reference' in ('last_significant_activity','subscription_expiry');
 when 'commission' then return n=3 and p ?& array['rateBps','currency','rounding'] and naxa360_ref.uint(p->'rateBps',10000) and jsonb_typeof(p->'currency')='string' and p->>'currency' ~ '^[A-Z]{3}$' and p->>'rounding' in ('down','half_up');
 when 'score' then
  if n<>1 or jsonb_typeof(p->'weights') is distinct from 'object' then return false; end if;
  if exists(select 1 from jsonb_each(p->'weights') e where btrim(e.key)='' or not naxa360_ref.uint(e.value,10000)) then return false; end if;
  select sum((value#>>'{}')::numeric) into total from jsonb_each(p->'weights');
  return coalesce(total=10000,false);
 else return false;
 end case;
end $$;
-- Explicit drafts, immutable versions, separate publication records.
create table naxa360_ref.policy_version(
 tenant_id text not null check(tenant_id<>''),
 policy_id text not null check(policy_id<>''),
 version bigint not null check(version between 1 and 9007199254740991),
 policy_type text not null,
 scope jsonb not null check(naxa360_ref.valid_scope(scope) is true),
 priority bigint not null check(priority between 0 and 9007199254740991),
 effective tstzrange not null check(not isempty(effective) and lower_inc(effective) and not lower_inf(effective) and isfinite(lower(effective)) and not upper_inc(effective) and (upper_inf(effective) or isfinite(upper(effective)))),
 payload jsonb not null check(naxa360_ref.valid_payload(policy_type,payload) is true),
 authored_by name not null default current_user,
 created_at timestamptz not null default clock_timestamp(),
 primary key(tenant_id,policy_id,version)
);
alter table naxa360_ref.policy_version enable row level security;
create policy version_read on naxa360_ref.policy_version for select to n360_reader,n360_author,n360_approver,n360_calculator using(naxa360_ref.can_access(tenant_id,'read'));
create policy version_write on naxa360_ref.policy_version for insert to n360_author with check(naxa360_ref.can_access(tenant_id,'author') and authored_by=current_user);
grant select on naxa360_ref.policy_version to n360_reader,n360_author,n360_approver,n360_calculator;
grant insert(tenant_id,policy_id,version,policy_type,scope,priority,effective,payload) on naxa360_ref.policy_version to n360_author;
create table naxa360_ref.publication(
 tenant_id text not null,
 policy_id text not null,
 version bigint not null,
 policy_type text not null,
 priority bigint not null,
 effective tstzrange not null,
 approved_by name not null default current_user,
 published_at timestamptz not null default clock_timestamp(),
 primary key(tenant_id,policy_id,version),
 foreign key(tenant_id,policy_id,version) references naxa360_ref.policy_version,
 -- Conservative first gate: same priority/type/time cannot overlap even for disjoint scopes.
 exclude using gist(tenant_id with =,policy_type with =,priority with =,effective with &&)
);
create function naxa360_ref.prepare_publication() returns trigger language plpgsql security invoker set search_path=pg_catalog as $$
declare p naxa360_ref.policy_version%rowtype;
begin
 select * into p from naxa360_ref.policy_version where tenant_id=new.tenant_id and policy_id=new.policy_id and version=new.version;
 if not found then raise exception 'POLICY_NOT_VISIBLE' using errcode='42501'; end if;
 if p.authored_by=current_user then raise exception 'SELF_APPROVAL' using errcode='42501'; end if;
 new.policy_type=p.policy_type; new.priority=p.priority; new.effective=p.effective;
 return new;
end $$;
create trigger publication_prepare before insert on naxa360_ref.publication for each row execute function naxa360_ref.prepare_publication();
alter table naxa360_ref.publication enable row level security;
create policy publication_read on naxa360_ref.publication for select to n360_reader,n360_author,n360_approver,n360_calculator using(naxa360_ref.can_access(tenant_id,'read'));
create policy publication_write on naxa360_ref.publication for insert to n360_approver with check(naxa360_ref.can_access(tenant_id,'approve') and approved_by=current_user);
grant select on naxa360_ref.publication to n360_reader,n360_author,n360_approver,n360_calculator;
grant insert(tenant_id,policy_id,version) on naxa360_ref.publication to n360_approver;
create table naxa360_ref.calculation_snapshot(
 tenant_id text not null,
 snapshot_id text not null,
 policy_id text not null,
 version bigint not null,
 as_of timestamptz not null,
 engine_version text not null check(engine_version<>''),
 input_facts jsonb not null check(jsonb_typeof(input_facts)='array'),
 result jsonb not null check(jsonb_typeof(result)='object'),
 recorded_by name not null default current_user,
 recorded_at timestamptz not null default clock_timestamp(),
 primary key(tenant_id,snapshot_id),
 foreign key(tenant_id,policy_id,version) references naxa360_ref.publication
);
create function naxa360_ref.check_snapshot() returns trigger language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if not exists(select 1 from naxa360_ref.publication p where p.tenant_id=new.tenant_id and p.policy_id=new.policy_id and p.version=new.version and p.effective @> new.as_of) then raise exception 'NO_EFFECTIVE_PUBLICATION' using errcode='23514'; end if;
 return new;
end $$;
create trigger snapshot_check before insert on naxa360_ref.calculation_snapshot for each row execute function naxa360_ref.check_snapshot();
alter table naxa360_ref.calculation_snapshot enable row level security;
create policy snapshot_read on naxa360_ref.calculation_snapshot for select to n360_reader,n360_author,n360_approver,n360_calculator using(naxa360_ref.can_access(tenant_id,'read'));
create policy snapshot_write on naxa360_ref.calculation_snapshot for insert to n360_calculator with check(naxa360_ref.can_access(tenant_id,'calculate') and recorded_by=current_user);
grant select on naxa360_ref.calculation_snapshot to n360_reader,n360_author,n360_approver,n360_calculator;
grant insert(tenant_id,snapshot_id,policy_id,version,as_of,engine_version,input_facts,result) on naxa360_ref.calculation_snapshot to n360_calculator;
-- No direct UPDATE/DELETE grants. Explicit deny to public for all private objects.
revoke all on all tables in schema naxa360_ref from public;
revoke execute on all functions in schema naxa360_ref from public;
grant execute on function naxa360_ref.uint(jsonb,numeric),naxa360_ref.valid_scope(jsonb),naxa360_ref.valid_payload(text,jsonb) to n360_author;
commit;
