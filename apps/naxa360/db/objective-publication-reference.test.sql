-- Isolated fixtures on existing reference schema; command execution as actual session login.
\set ON_ERROR_STOP on
create role n360_obj_author login;
create role n360_obj_approver login;
create role n360_obj_delegate login;
grant n360_objective_operator to n360_obj_author,n360_obj_approver,n360_obj_delegate;
insert into naxa360_ref.team_cohort values ('OBJ','root','P','2026-12-03',1,'[{"tenantId":"OBJ","id":"root","parentId":null}]','[{"tenantId":"OBJ","unitId":"root","commercialId":"alice"}]','XAF','2026-11-01','2026-12-01','2026-12-05','net_count');
insert into naxa360_ref.objective_period values('OBJ','root','P','2026-12-03',1,null);
insert into naxa360_ref.objective_authority values('OBJ','root','P','n360_obj_author','author'),('OBJ','root','P','n360_obj_author','delegate'),('OBJ','root','P','n360_obj_author','approve'),('OBJ','root','P','n360_obj_approver','approve'),('OBJ','root','P','n360_obj_approver','close');
set session authorization n360_obj_author;
select naxa360_ref.objective_command('OBJ','root','P','2026-12-03','save',0,'[{"kind":"unit","id":"root","target":5,"priority":100},{"kind":"personal","id":"alice","target":5,"priority":101}]');
select naxa360_ref.objective_command('OBJ','root','P','2026-12-03','simulate',1);
do $$begin
 begin perform naxa360_ref.objective_command('OBJ','root','P','2026-12-03','publish',1); raise exception 'unexpected success'; exception when insufficient_privilege then null; end;
 begin perform naxa360_ref.objective_command('OBJ','root','P','2026-12-03','save',0,'[]'); raise exception 'unexpected success'; exception when others then if sqlerrm<>'STALE_REVISION' then raise; end if; end;
 begin perform naxa360_ref.objective_command('OBJ','root','P','2026-12-03','save',1,'[{"kind":"unit","id":"root","target":5,"priority":100},{"kind":"personal","id":"alice","target":4,"priority":101}]'); raise exception 'unexpected success'; exception when others then if sqlerrm<>'ALLOCATION_MISMATCH' then raise; end if; end;
end$$;
select naxa360_ref.objective_command('OBJ','root','P','2026-12-03','delegate',null,jsonb_build_object('actor','n360_obj_delegate','expiresAt',clock_timestamp()+interval '1 hour'));
reset session authorization;
set session authorization n360_obj_delegate;
select naxa360_ref.objective_command('OBJ','root','P','2026-12-03','save',1,'[{"kind":"unit","id":"root","target":6,"priority":100},{"kind":"personal","id":"alice","target":6,"priority":101}]');
do $$begin begin perform naxa360_ref.objective_command('OBJ','root','P','2026-12-03','publish',2); raise exception 'unexpected success'; exception when insufficient_privilege then null; end; end$$;
reset session authorization;
set session authorization n360_obj_approver;
do $$begin begin perform naxa360_ref.objective_command('OBJ','root','P','2026-12-03','publish',2); raise exception 'unexpected success'; exception when others then if sqlerrm<>'SIMULATION_REQUIRED' then raise; end if; end; end$$;
reset session authorization;
set session authorization n360_obj_delegate;
select naxa360_ref.objective_command('OBJ','root','P','2026-12-03','simulate',2);
reset session authorization;
set session authorization n360_obj_author;
select naxa360_ref.objective_command('OBJ','root','P','2026-12-03','revoke',null,'{"actor":"n360_obj_delegate"}');
reset session authorization;
set session authorization n360_obj_delegate;
do $$begin begin perform naxa360_ref.objective_command('OBJ','root','P','2026-12-03','save',2,'[]'); raise exception 'unexpected success'; exception when insufficient_privilege then null; end; end$$;
reset session authorization;
-- Conflict with the second publication forces rollback of the first.
insert into naxa360_ref.policy_version(tenant_id,policy_id,version,policy_type,scope,priority,effective,payload,authored_by)
 values('OBJ','conflict',1,'target','{"productId":"other"}',101,'[2026-11-01,2027-01-01)','{"target":1,"direction":"higher"}','fixture_author');
insert into naxa360_ref.publication(tenant_id,policy_id,version) values('OBJ','conflict',1);
set session authorization n360_obj_approver;
do $$begin begin perform naxa360_ref.objective_command('OBJ','root','P','2026-12-03','publish',2); raise exception 'unexpected success'; exception when exclusion_violation then null; end; end$$;
reset session authorization;
do $$begin if exists(select 1 from naxa360_ref.policy_version where tenant_id='OBJ' and policy_id like 'objective:%') then raise exception 'PARTIAL_PUBLICATION'; end if; end$$;
delete from naxa360_ref.publication where tenant_id='OBJ' and policy_id='conflict';
delete from naxa360_ref.policy_version where tenant_id='OBJ' and policy_id='conflict';
set session authorization n360_obj_approver;
select naxa360_ref.objective_command('OBJ','root','P','2026-12-03','publish',2);
select naxa360_ref.objective_command('OBJ','root','P','2026-12-03','close');
reset session authorization;
set session authorization n360_obj_author;
do $$begin begin perform naxa360_ref.objective_command('OBJ','root','P','2026-12-03','save',2,'[]'); raise exception 'unexpected success'; exception when others then if sqlerrm<>'PERIOD_CLOSED' then raise; end if; end; end$$;
reset session authorization;
do $$begin
 if (select count(*) from naxa360_ref.publication where tenant_id='OBJ' and approved_by='n360_obj_approver')<>2 then raise exception 'PUBLICATION_COUNT'; end if;
 if (select count(*) from naxa360_ref.objective_revision where tenant_id='OBJ')<>2 then raise exception 'REVISION_COUNT'; end if;
 if not exists(select 1 from naxa360_ref.objective_journal where tenant_id='OBJ' and action='publish' and revision=2 and actor='n360_obj_approver') then raise exception 'AUDIT_MISSING'; end if;
end$$;
select 'NAXA360_OBJECTIVE_PUBLICATION_REFERENCE_PASS';

-- B4.5: actual generic SQL identities must not bypass the managed command,
-- including after close, or by choosing a different policy identifier.
create role n360_obj_generic_author login;
create role n360_obj_generic_approver login;
grant n360_author to n360_obj_generic_author;
grant n360_approver to n360_obj_generic_approver;
insert into naxa360_ref.membership values
 ('OBJ','n360_obj_generic_author','read'),('OBJ','n360_obj_generic_author','author'),
 ('OBJ','n360_obj_generic_approver','read'),('OBJ','n360_obj_generic_approver','approve');
-- Trusted fixture creates drafts that predate managed publication / bypass attempts.
insert into naxa360_ref.policy_version(tenant_id,policy_id,version,policy_type,scope,priority,effective,payload,authored_by) values
 ('OBJ','old-draft',1,'target','{"productId":"P"}',300,'[2026-11-01,2026-12-02)','{"target":99,"direction":"higher"}','n360_obj_generic_author'),
 ('OBJ','objective:forged',1,'target','{"productId":"other"}',301,'[2026-11-01,2026-12-02)','{"target":99,"direction":"higher"}','n360_obj_generic_author');
set session authorization n360_obj_generic_author;
do $$begin
 begin
  insert into naxa360_ref.policy_version(tenant_id,policy_id,version,policy_type,scope,priority,effective,payload) values
   ('OBJ','objective:attempt',1,'target','{"productId":"other"}',302,'[2026-11-01,2026-12-02)','{"target":1,"direction":"higher"}');
  raise exception 'unexpected success'; exception when insufficient_privilege then null; end;
 begin
  insert into naxa360_ref.policy_version(tenant_id,policy_id,version,policy_type,scope,priority,effective,payload) values
   ('OBJ','generic-overlap',1,'target','{"productId":"P"}',303,'[2026-11-01,2026-12-02)','{"target":99,"direction":"higher"}');
  raise exception 'unexpected success'; exception when insufficient_privilege then null; end;
 begin
  insert into naxa360_ref.policy_version(tenant_id,policy_id,version,policy_type,scope,priority,effective,payload) values
   ('OBJ','generic-broad',1,'target','{}',304,'[2026-11-01,2026-12-02)','{"target":99,"direction":"higher"}');
  raise exception 'unexpected success'; exception when insufficient_privilege then null; end;
end$$;
-- Non-overlapping product and non-target policy remain writable.
insert into naxa360_ref.policy_version(tenant_id,policy_id,version,policy_type,scope,priority,effective,payload) values
 ('OBJ','other-product',1,'target','{"productId":"other"}',305,'[2026-11-01,2026-12-02)','{"target":1,"direction":"higher"}'),
 ('OBJ','later-target',1,'target','{"productId":"P"}',306,'[2026-12-04,2026-12-05)','{"target":1,"direction":"higher"}'),
 ('OBJ','generic-commission',1,'commission','{"productId":"P"}',307,'[2026-11-01,2026-12-02)','{"rateBps":100,"currency":"XAF","rounding":"down"}');
reset session authorization;
set session authorization n360_obj_generic_approver;
do $$begin
 begin insert into naxa360_ref.publication(tenant_id,policy_id,version) values('OBJ','old-draft',1);
 raise exception 'unexpected success'; exception when insufficient_privilege then null; end;
 begin insert into naxa360_ref.publication(tenant_id,policy_id,version) values('OBJ','objective:forged',1);
 raise exception 'unexpected success'; exception when insufficient_privilege then null; end;
end$$;
insert into naxa360_ref.publication(tenant_id,policy_id,version) values
 ('OBJ','other-product',1),('OBJ','later-target',1),('OBJ','generic-commission',1);
reset session authorization;
do $$begin
 if exists(select 1 from naxa360_ref.publication where tenant_id='OBJ' and policy_id in ('old-draft','objective:forged')) then raise exception 'BYPASS_PUBLICATION'; end if;
 if (select count(*) from naxa360_ref.publication where tenant_id='OBJ' and policy_id in ('other-product','later-target','generic-commission'))<>3 then raise exception 'UNRELATED_POLICY_REGRESSION'; end if;
end$$;
select 'NAXA360_OBJECTIVE_GENERIC_GUARD_PASS';
