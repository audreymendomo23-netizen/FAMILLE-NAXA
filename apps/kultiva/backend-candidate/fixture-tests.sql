\set ON_ERROR_STOP on
-- UUID constants are synthetic test data.
insert into agricolte_candidate.memberships values
('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',true),
('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002',true),
('10000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000003',false);
insert into agricolte_candidate.experts values
('30000000-0000-4000-8000-000000000001',true),
('30000000-0000-4000-8000-000000000002',false),
('30000000-0000-4000-8000-000000000003',true);
insert into agricolte_candidate.cases values
('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',true),
('40000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002',true),
('40000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000003',true),
('40000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',false);
insert into agricolte_candidate.subjects select id,organization_id,'Fixture' from agricolte_candidate.cases;
insert into agricolte_candidate.observations select id,id,organization_id,now(),'Fixture observation',3 from agricolte_candidate.cases;
insert into agricolte_candidate.grants values
('50000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',now()+interval '1 day',null,true,false),
('50000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001',now()-interval '1 day',null,true,true),
('50000000-0000-4000-8000-000000000003','40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002',now()+interval '1 day',null,true,true),
('50000000-0000-4000-8000-000000000004','40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000003',now()+interval '1 day',null,false,true),
('50000000-0000-4000-8000-000000000005','40000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',now()+interval '1 day',null,true,true);
set role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000001',false);
do $$ begin
 if (select count(*) from agricolte_candidate.subjects)<>1 or (select count(*) from agricolte_candidate.observations)<>0 then raise exception 'subject-only, expired or closed leakage';end if;
 if exists(select 1 from agricolte_candidate.subjects where case_id<>'40000000-0000-4000-8000-000000000001') then raise exception 'cross-org leakage';end if;
 if has_table_privilege(current_user,'agricolte_candidate.grants','INSERT,UPDATE,DELETE') then raise exception 'client write privilege';end if;
end $$;
select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000002',false);
do $$ begin if exists(select 1 from agricolte_candidate.subjects) or exists(select 1 from agricolte_candidate.observations) then raise exception 'unverified expert leakage';end if;end $$;
select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000003',false);
do $$ begin if (select count(*) from agricolte_candidate.observations)<>1 or exists(select 1 from agricolte_candidate.subjects) then raise exception 'observation-only leakage';end if;end $$;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
do $$ begin if (select count(*) from agricolte_candidate.subjects)<>2 or (select count(*) from agricolte_candidate.observations)<>2 then raise exception 'owner scope';end if;end $$;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000003',false);
do $$ begin if exists(select 1 from agricolte_candidate.subjects) then raise exception 'inactive membership';end if;end $$;
reset role;
update agricolte_candidate.grants set revoked_at=now() where id='50000000-0000-4000-8000-000000000001';
set role authenticated;
select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000001',false);
do $$ begin if exists(select 1 from agricolte_candidate.subjects) or exists(select 1 from agricolte_candidate.observations) then raise exception 'revocation leakage';end if;end $$;
reset role;
do $$ begin if has_schema_privilege('anon','agricolte_candidate','USAGE') then raise exception 'anonymous access';end if;end $$;
select 'AGRICOLTE isolated expert RLS PASS' as result;

set role authenticated;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000002',false);
do $$ begin
 begin perform agricolte_candidate.issue_grant('50000000-0000-4000-8000-000000000009','40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',now()+interval '1 day',true,false);raise exception 'cross-org grant accepted';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
select agricolte_candidate.issue_grant('50000000-0000-4000-8000-000000000009','40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',now()+interval '1 day',true,false);
select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000001',false);
do $$ begin
 if (select count(*) from agricolte_candidate.subjects)<>1 or exists(select 1 from agricolte_candidate.observations) then raise exception 'RPC scope';end if;
 begin perform agricolte_candidate.revoke_grant('50000000-0000-4000-8000-000000000009');raise exception 'expert revoked grant';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
select agricolte_candidate.revoke_grant('50000000-0000-4000-8000-000000000009');
select agricolte_candidate.revoke_grant('50000000-0000-4000-8000-000000000009');
select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000001',false);
do $$ begin if exists(select 1 from agricolte_candidate.subjects) then raise exception 'RPC revoked grant visible';end if;end $$;
reset role;
do $$ begin if has_function_privilege('anon','agricolte_candidate.revoke_grant(uuid)','EXECUTE') then raise exception 'anonymous RPC';end if;end $$;

-- New notes candidate: synthetic verified expert, owner read, revocation and no direct insert.
set role authenticated;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
select agricolte_candidate.issue_grant('50000000-0000-4000-8000-000000000010','40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',now()+interval '1 day',true,false);
select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000001',false);
select agricolte_candidate.submit_expert_note('60000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000010','Fixture note');
do $test$ begin if (select count(*) from agricolte_candidate.expert_notes)<>1 or has_table_privilege(current_user,'agricolte_candidate.expert_notes','INSERT') then raise exception 'expert note scope';end if;end $test$;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000002',false);
do $test$ begin if exists(select 1 from agricolte_candidate.expert_notes) then raise exception 'note leaked';end if;end $test$;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
do $test$ begin if (select count(*) from agricolte_candidate.expert_notes)<>1 then raise exception 'owner cannot read note';end if;end $test$;
select agricolte_candidate.revoke_grant('50000000-0000-4000-8000-000000000010');
select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000001',false);
do $test$ begin
 if exists(select 1 from agricolte_candidate.expert_notes) then raise exception 'revoked note visible';end if;
 begin perform agricolte_candidate.submit_expert_note('60000000-0000-4000-8000-000000000002','50000000-0000-4000-8000-000000000010','Denied');raise exception 'revoked grant accepted';exception when insufficient_privilege then null;end;
end $test$;
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000002',false);
do $p6$ begin
 begin perform agricolte_candidate.open_case('40000000-0000-4000-8000-000000000011','10000000-0000-4000-8000-000000000001','Denied');raise exception 'cross-org creation';exception when insufficient_privilege then null;end;
end $p6$;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
select agricolte_candidate.open_case('40000000-0000-4000-8000-000000000011','10000000-0000-4000-8000-000000000001','Fixture new case');
select agricolte_candidate.open_case('40000000-0000-4000-8000-000000000011','10000000-0000-4000-8000-000000000001','Fixture new case');
select agricolte_candidate.record_observation('70000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000011','2020-01-01T00:00:00Z','Fixture observation',2::smallint);
select agricolte_candidate.record_observation('70000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000011','2020-01-01T00:00:00Z','Fixture observation',2::smallint);
select agricolte_candidate.issue_grant('50000000-0000-4000-8000-000000000011','40000000-0000-4000-8000-000000000011','30000000-0000-4000-8000-000000000001',now()+interval '1 day',true,true);
select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000001',false);
do $p6$ begin
 if (select count(*) from agricolte_candidate.observations where case_id='40000000-0000-4000-8000-000000000011')<>1 then raise exception 'observation replay or visibility';end if;
 begin perform agricolte_candidate.close_case('40000000-0000-4000-8000-000000000011');raise exception 'expert closed case';exception when insufficient_privilege then null;end;
end $p6$;
select set_config('request.jwt.claim.sub','20000000-0000-4000-8000-000000000001',false);
select agricolte_candidate.close_case('40000000-0000-4000-8000-000000000011');
select agricolte_candidate.close_case('40000000-0000-4000-8000-000000000011');
do $p6$ begin
 begin perform agricolte_candidate.record_observation('70000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000011','2020-01-01T00:00:00Z','Denied',2::smallint);raise exception 'closed case accepted';exception when insufficient_privilege then null;end;
end $p6$;
select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000001',false);
do $p6$ begin if exists(select 1 from agricolte_candidate.observations where case_id='40000000-0000-4000-8000-000000000011') then raise exception 'closed case leakage';end if;end $p6$;
reset role;
