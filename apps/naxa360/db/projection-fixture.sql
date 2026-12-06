-- Synthetic source authority, event history and completeness attestations.
create role n360_project_a login password 'disposable-ci-only';
grant n360_projection to n360_project_a;
insert into naxa360_ref.membership values('A','n360_project_a','read');
insert into naxa360_ref.source_authority values
 ('A','P','sale.confirmed','billing','fixture',1,true),('A','P','sale.reversed','billing','fixture',1,true),('A','P','activity.declared','crm','fixture',1,true),
 ('B','P','sale.confirmed','billing','fixture',1,true);
insert into naxa360_ref.source_event(tenant_id,source_system,source_event_id,product_id,event_type,schema_version,subject_id,occurred_at,received_at,evidence_ref,amount_minor,currency) values
 ('A','billing','s1','P','sale.confirmed',1,'customer1','2026-11-03','2026-11-03','receipt1',1000,'XAF'),
 ('A','billing','s2','P','sale.confirmed',1,'customer2','2026-11-04','2026-11-04','receipt2',2000,'XAF'),
 ('A','billing','s3','P','sale.confirmed',1,'customer3','2026-11-05','2026-11-05','receipt3',3000,'XAF'),
 ('A','billing','eur','P','sale.confirmed',1,'customer1','2026-11-06','2026-11-06','receipt4',50,'EUR'),
 ('A','billing','outside','P','sale.confirmed',1,'customer1','2026-12-01','2026-12-01','receipt5',999,'XAF'),
 ('A','crm','act','P','activity.declared',1,'customer1','2026-11-06','2026-11-06','report',null,null),
 ('B','billing','s1','P','sale.confirmed',1,'customer1','2026-11-03','2026-11-03','receipt6',9000,'XAF');
insert into naxa360_ref.source_event(tenant_id,source_system,source_event_id,product_id,event_type,schema_version,subject_id,occurred_at,received_at,evidence_ref,amount_minor,currency,original_event_id)
 values('A','billing','r1','P','sale.reversed',1,'customer1','2026-12-02','2026-12-04','refund1',1000,'XAF','s1');
insert into naxa360_ref.sale_attribution(tenant_id,source_system,source_event_id,commercial_id,attributed_at) values
 ('A','billing','s1','alice','2026-11-03'),('A','billing','s2','alice','2026-11-04'),('A','billing','s3','bob','2026-11-05'),('A','billing','eur','alice','2026-11-06'),('B','billing','s1','alice','2026-11-03');
insert into naxa360_ref.projection_coverage values
 ('A','P','XAF','2026-11-01','2026-12-01','2026-12-01','2026-12-01','before'),
 ('A','P','XAF','2026-11-01','2026-12-01','2026-12-03','2026-12-03','late'),
 ('A','P','XAF','2026-11-01','2026-12-01','2026-12-03','2026-12-05','after'),
 ('A','P','EUR','2026-11-01','2026-12-01','2026-12-03','2026-12-05','eur'),
 ('A','P','XAF','2026-12-01','2026-12-02','2026-12-03','2026-12-05','unassigned');
