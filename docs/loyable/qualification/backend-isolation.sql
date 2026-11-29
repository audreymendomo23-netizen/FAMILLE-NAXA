-- Isolated PostgreSQL 17 qualification only; no production migration, JWT claims simulated.
\set ON_ERROR_STOP on
begin;
create role ly_test_auth nologin;
create role ly_test_anon nologin;
create schema ly_test;
revoke all on schema ly_test from public;
grant usage on schema ly_test to ly_test_auth,ly_test_anon;
create table ly_test.sessions(id text primary key, actor text not null, app text not null, active boolean not null);
create table ly_test.members(actor text, app text, org text, role text, site text, active boolean, primary key(actor,app,org));
create table ly_test.subscriptions(app text, org text, ends_at timestamptz not null, confirmed boolean not null, primary key(app,org));
create table ly_test.dossiers(app text, org text, site text, tenant text, id text primary key);
create table ly_test.contracts(id text primary key references ly_test.dossiers(id), object_key text not null);
insert into ly_test.sessions values ('sa','a','loyable',true),('sb','b','loyable',true),('sm','m','loyable',true),('st','t','loyable',true),('sx','x','zipple',true),('sr','a','loyable',false),('sc','c','loyable',true),('su','u','loyable',true);
insert into ly_test.members values ('a','loyable','A','owner',null,true),('b','loyable','B','owner',null,true),('m','loyable','A','manager','A1',true),('t','loyable','C','tenant','C1',true),('x','zipple','A','owner',null,true),('c','loyable','C','owner',null,true),('u','loyable','A','owner',null,false);
insert into ly_test.subscriptions values ('loyable','A',now()+interval '1 day',true),('loyable','B',now()+interval '1 day',true),('loyable','C',now()-interval '1 day',true),('zipple','A',now()+interval '1 day',true);
insert into ly_test.dossiers values ('loyable','A','A1','t1','d1'),('loyable','A','A2','t2','d2'),('loyable','B','B1','t3','d3'),('loyable','C','C1','t','d4'),('loyable','C','C1','other','d5'),('zipple','A','A1','t1','d6');
insert into ly_test.contracts select id,'private/'||id from ly_test.dossiers;
-- This narrow helper is fixture-owned; production gateway must validate a real JWT.
create function ly_test.can_read(p_app text,p_org text,p_site text,p_tenant text) returns boolean language sql stable security definer set search_path=pg_catalog,ly_test as $$
select p_app='loyable' and exists(
select 1 from ly_test.sessions s join ly_test.members m on m.actor=s.actor and m.app=s.app
where s.id=current_setting('request.jwt.claim.session_id',true)
and s.actor=current_setting('request.jwt.claim.sub',true)
and s.app=p_app and s.active and m.active and m.org=p_org
and ((m.role='tenant' and p_tenant=s.actor and m.site=p_site)
or (m.role in ('owner','manager') and (m.role='owner' or m.site=p_site)
and exists(select 1 from ly_test.subscriptions b where b.app=p_app and b.org=p_org and b.confirmed and b.ends_at>now()))))
$$;
revoke all on function ly_test.can_read(text,text,text,text) from public;
grant execute on function ly_test.can_read(text,text,text,text) to ly_test_auth;
alter table ly_test.dossiers enable row level security;
alter table ly_test.contracts enable row level security;
alter table ly_test.sessions enable row level security;
alter table ly_test.members enable row level security;
alter table ly_test.subscriptions enable row level security;
grant select on ly_test.dossiers,ly_test.contracts to ly_test_auth;
create policy dossier_read on ly_test.dossiers for select to ly_test_auth using (ly_test.can_read(app,org,site,tenant));
create policy contract_read on ly_test.contracts for select to ly_test_auth using (exists(select 1 from ly_test.dossiers d where d.id=contracts.id));
set local role ly_test_auth;
select set_config('request.jwt.claim.sub','a',true),set_config('request.jwt.claim.session_id','sa',true);
do $$begin
if (select count(*) from ly_test.dossiers)<>2 or (select count(*) from ly_test.contracts)<>2 then raise exception 'owner scope'; end if;
if exists(select 1 from ly_test.contracts where id in ('d3','d4','d6')) then raise exception 'cross org/app'; end if;
begin update ly_test.subscriptions set ends_at=now()+interval '1 year'; raise exception 'unauthorized subscription'; exception when insufficient_privilege then null; end;
begin insert into ly_test.contracts values ('d3','forged'); raise exception 'unauthorized contract'; exception when insufficient_privilege then null; end;
end$$;
select set_config('request.jwt.claim.sub','m',true),set_config('request.jwt.claim.session_id','sm',true);
do $$begin if (select array_agg(id) from ly_test.dossiers) is distinct from array['d1'] then raise exception 'site scope'; end if; end$$;
select set_config('request.jwt.claim.sub','b',true),set_config('request.jwt.claim.session_id','sb',true);
do $$begin if (select array_agg(id) from ly_test.dossiers) is distinct from array['d3'] then raise exception 'other owner'; end if; end$$;
select set_config('request.jwt.claim.sub','c',true),set_config('request.jwt.claim.session_id','sc',true);
do $$begin if exists(select 1 from ly_test.dossiers) then raise exception 'expired landlord'; end if; end$$;
select set_config('request.jwt.claim.sub','t',true),set_config('request.jwt.claim.session_id','st',true);
do $$begin if (select array_agg(id) from ly_test.contracts) is distinct from array['d4'] then raise exception 'tenant suspended own only'; end if; end$$;
select set_config('request.jwt.claim.sub','x',true),set_config('request.jwt.claim.session_id','sx',true);
do $$begin if exists(select 1 from ly_test.dossiers) then raise exception 'foreign app'; end if; end$$;
select set_config('request.jwt.claim.sub','a',true),set_config('request.jwt.claim.session_id','sr',true);
do $$begin if exists(select 1 from ly_test.dossiers) then raise exception 'revoked session'; end if; end$$;
select set_config('request.jwt.claim.sub','a',true),set_config('request.jwt.claim.session_id','sb',true);
do $$begin if exists(select 1 from ly_test.dossiers) then raise exception 'subject mismatch'; end if; end$$;
select set_config('request.jwt.claim.sub','u',true),set_config('request.jwt.claim.session_id','su',true);
do $$begin if exists(select 1 from ly_test.dossiers) then raise exception 'revoked membership'; end if; end$$;
reset role;
set local role ly_test_anon;
do $$begin
begin perform * from ly_test.dossiers; raise exception 'anonymous dossier'; exception when insufficient_privilege then null; end;
begin perform ly_test.can_read('loyable','A','A1','t1'); raise exception 'anonymous helper'; exception when insufficient_privilege then null; end;
end$$;
rollback;
select 'LOYABLE_N0_POSTGRES17_PASS: org, site, app, session, revoked membership, expiration, tenant own dossier, contract metadata, no anonymous access, no client writes' as result;
