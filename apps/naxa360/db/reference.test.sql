\set ON_ERROR_STOP on
begin;
create role n360_a login;
create role n360_b login;
create role n360_review login;
create role n360_calc login;
create role n360_none login;
grant n360_reader,n360_author,n360_approver to n360_a;
grant n360_reader,n360_author to n360_b;
grant n360_reader,n360_approver to n360_review;
grant n360_reader,n360_calculator to n360_calc;
insert into naxa360_ref.membership values ('A','n360_a','read'),('A','n360_a','author'),('A','n360_a','approve'),('B','n360_b','read'),('B','n360_b','author'),('A','n360_review','read'),('A','n360_review','approve'),('A','n360_calc','read'),('A','n360_calc','calculate');
-- Test helpers live in pg_temp, use invoker privileges.
create function pg_temp.ok(v boolean, label text) returns void language plpgsql as $$ begin if v is distinct from true then raise exception 'FAIL %',label; end if; raise notice 'PASS %',label; end $$;
create function pg_temp.reject(q text, state text, label text) returns void language plpgsql as $$ begin begin execute q; exception when others then if sqlstate=state then raise notice 'PASS %',label; return; else raise exception 'FAIL % expected %, got % %',label,state,sqlstate,sqlerrm; end if; end; raise exception 'FAIL % accepted',label; end $$;
set session authorization n360_a;
insert into naxa360_ref.policy_version(tenant_id,policy_id,version,policy_type,scope,priority,effective,payload) values
('A','target',1,'target','{}',0,'[2026-01-01,2027-01-01)','{"target":100,"direction":"higher"}'),
('A','target',2,'target','{}',0,'[2027-01-01,2028-01-01)','{"target":200,"direction":"higher"}'),
('A','overlap',1,'target','{}',0,'[2026-06-01,2027-06-01)','{"target":300,"direction":"higher"}'),
('A','life',1,'lifecycle','{}',0,'[2026-01-01,2027-01-01)','{"dormantAfter":30,"inactiveAfter":90,"unit":"elapsed_days","reference":"last_significant_activity"}');
select pg_temp.ok((select count(*)=4 from naxa360_ref.policy_version),'author drafts');
select pg_temp.reject($q$insert into naxa360_ref.policy_version(tenant_id,policy_id,version,policy_type,scope,priority,effective,payload) values('B','x',1,'target','{}',0,'[2026-01-01,2027-01-01)','{"target":100,"direction":"higher"}')$q$,'42501','cross tenant insert denied');
select pg_temp.reject($q$insert into naxa360_ref.policy_version(tenant_id,policy_id,version,policy_type,scope,priority,effective,payload) values('A','bad',1,'target','{}',0,'[2026-01-01,2027-01-01)','{"target":-1,"direction":"higher"}')$q$,'23514','invalid payload');
select pg_temp.reject($q$insert into naxa360_ref.policy_version(tenant_id,policy_id,version,policy_type,scope,priority,effective,payload) values('A','bad',1,'target','{"unknown":"x"}',0,'[2026-01-01,2027-01-01)','{"target":1,"direction":"higher"}')$q$,'23514','invalid scope');
select pg_temp.reject($q$insert into naxa360_ref.publication(tenant_id,policy_id,version) values('A','target',1)$q$,'42501','self approval denied');
select pg_temp.reject($q$update naxa360_ref.policy_version set payload='{}'$q$,'42501','draft immutable');
reset session authorization;
set session authorization n360_b;
insert into naxa360_ref.policy_version(tenant_id,policy_id,version,policy_type,scope,priority,effective,payload) values ('B','target',1,'target','{}',0,'[2026-01-01,2027-01-01)','{"target":200,"direction":"higher"}');
select pg_temp.ok((select count(*)=1 from naxa360_ref.policy_version),'tenant B reads own');
select pg_temp.ok((select count(*)=0 from naxa360_ref.policy_version where tenant_id='A'),'tenant B cannot read A');
select pg_temp.reject($q$insert into naxa360_ref.publication(tenant_id,policy_id,version) values('B','target',1)$q$,'42501','unprivileged publication');
reset session authorization;
set session authorization n360_review;
insert into naxa360_ref.publication(tenant_id,policy_id,version) values('A','target',1),('A','target',2),('A','life',1);
select pg_temp.ok((select count(*)=3 from naxa360_ref.publication),'authorized approval adjacent versions');
select pg_temp.reject($q$insert into naxa360_ref.publication(tenant_id,policy_id,version) values('A','overlap',1)$q$,'23P01','overlap rejected');
select pg_temp.reject($q$insert into naxa360_ref.publication(tenant_id,policy_id,version) values('B','target',1)$q$,'42501','cross tenant approval denied');
select pg_temp.reject($q$delete from naxa360_ref.publication$q$,'42501','publication immutable');
reset session authorization;
set session authorization n360_calc;
insert into naxa360_ref.calculation_snapshot(tenant_id,snapshot_id,policy_id,version,as_of,engine_version,input_facts,result) values('A','s1','target',1,'2026-12-06','v1','["synthetic-event"]','{"achievementBps":"8000"}');
select pg_temp.ok((select result->>'achievementBps'='8000' from naxa360_ref.calculation_snapshot where snapshot_id='s1'),'snapshot recorded');
select pg_temp.reject($q$insert into naxa360_ref.calculation_snapshot(tenant_id,snapshot_id,policy_id,version,as_of,engine_version,input_facts,result) values('A','s2','target',2,'2026-12-06','v1','[]','{}')$q$,'23514','future policy snapshot denied');
select pg_temp.reject($q$update naxa360_ref.calculation_snapshot set result='{}'$q$,'42501','snapshot immutable');
select pg_temp.reject($q$delete from naxa360_ref.calculation_snapshot$q$,'42501','snapshot delete denied');
reset session authorization;
set session authorization n360_b;
select pg_temp.ok((select count(*)=0 from naxa360_ref.calculation_snapshot),'snapshot tenant isolation');
reset session authorization;
set session authorization n360_none;
select pg_temp.reject($q$select * from naxa360_ref.policy_version$q$,'42501','no membership no schema access');
reset session authorization;
rollback;
select 'NAXA360_SQL_GATE_PASS 19' as result;
