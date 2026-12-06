-- Synthetic fixtures, no production credentials.
create role n360_demo_a login password 'disposable-ci-only';
create role n360_demo_b login password 'disposable-ci-only';
create role n360_demo_reader login password 'disposable-ci-only';
grant n360_reader,n360_calculator to n360_demo_a,n360_demo_b,n360_demo_reader;
insert into naxa360_ref.membership values
 ('A','n360_demo_a','read'),('A','n360_demo_a','calculate'),('B','n360_demo_b','read'),('B','n360_demo_b','calculate'),('A','n360_demo_reader','read');
insert into naxa360_ref.subject_grant values
 ('A','n360_demo_a','alice','{"organizationId":"org"}','target','preview'),('A','n360_demo_a','alice','{"organizationId":"org"}','target','record'),
 ('B','n360_demo_b','bob','{"organizationId":"org"}','target','preview'),('B','n360_demo_b','bob','{"organizationId":"org"}','target','record'),
 ('A','n360_demo_reader','alice','{"organizationId":"org"}','target','preview');
insert into naxa360_ref.policy_version(tenant_id,policy_id,version,policy_type,scope,priority,effective,payload,authored_by) values
 ('A','target',1,'target','{}',0,'[2026-01-01,2027-01-01)','{"target":100,"direction":"higher"}','fixture_author'),
 ('B','target',1,'target','{}',0,'[2026-01-01,2027-01-01)','{"target":200,"direction":"higher"}','fixture_author');
insert into naxa360_ref.publication(tenant_id,policy_id,version) values('A','target',1),('B','target',1);
insert into naxa360_ref.reference_fact values
 ('A','alice','{"organizationId":"org"}','target','2026-12-06T00:00:00Z','["synthetic-a"]','{"actual":80}'),
 ('B','bob','{"organizationId":"org"}','target','2026-12-06T00:00:00Z','["synthetic-b"]','{"actual":80}');
