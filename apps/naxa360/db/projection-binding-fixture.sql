-- Synthetic reference only; reuse the prior projection and transaction fixtures.
grant n360_projection to n360_demo_a,n360_demo_b;
insert into naxa360_ref.subject_grant values
 ('A','n360_demo_a','alice','{"productId":"P"}','target','preview'),
 ('A','n360_demo_a','alice','{"productId":"P"}','target','record'),
 ('A','n360_demo_a','alice','{"productId":"P"}','commission','preview'),
 ('A','n360_demo_a','alice','{"productId":"P"}','commission','record');
insert into naxa360_ref.policy_version(tenant_id,policy_id,version,policy_type,scope,priority,effective,payload,authored_by) values
 ('A','project-target',1,'target','{"productId":"P"}',10,'[2026-01-01,2027-01-01)','{"target":2,"direction":"higher"}','fixture_author'),
 ('A','project-commission',1,'commission','{"productId":"P"}',10,'[2026-01-01,2027-01-01)','{"rateBps":500,"currency":"XAF","rounding":"half_up"}','fixture_author');
insert into naxa360_ref.publication(tenant_id,policy_id,version) values('A','project-target',1),('A','project-commission',1);
insert into naxa360_ref.projection_binding values
 ('A','alice','{"productId":"P"}','project-target',1,'target','P','XAF','net_count','2026-11-01','2026-12-01','2026-12-03','2026-12-05'),
 ('A','alice','{"productId":"P"}','project-commission',1,'commission','P','XAF','net_minor','2026-11-01','2026-12-01','2026-12-03','2026-12-05');
