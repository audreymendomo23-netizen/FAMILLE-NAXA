\set ON_ERROR_STOP on
begin;
create role n360_source_a login;
create role n360_source_b login;
create role n360_source_crm login;
grant n360_producer to n360_source_a,n360_source_b,n360_source_crm;
insert into naxa360_ref.source_authority values
 ('A','P','sale.confirmed','billing','n360_source_a',1,true),
 ('A','P','sale.reversed','billing','n360_source_a',1,true),
 ('A','P','activity.declared','crm','n360_source_crm',1,true),
 ('B','P','sale.confirmed','billing','n360_source_b',1,true);
create function pg_temp.ok(v boolean,label text) returns void language plpgsql as $$ begin if v is distinct from true then raise exception 'FAIL %',label; end if; raise notice 'PASS %',label; end $$;
create function pg_temp.reject(q text,state text,label text) returns void language plpgsql as $$ begin begin execute q; exception when others then if sqlstate=state then raise notice 'PASS %',label; return; else raise exception 'FAIL % expected %, got % %',label,state,sqlstate,sqlerrm; end if; end; raise exception 'FAIL % accepted',label; end $$;
set session authorization n360_source_a;
insert into naxa360_ref.source_event(tenant_id,source_system,source_event_id,product_id,event_type,schema_version,subject_id,occurred_at,evidence_ref,amount_minor,currency)
 values('A','billing','s1','P','sale.confirmed',1,'client-a','2026-01-01','receipt-test-1',1000,'XAF');
select pg_temp.ok((select count(*)=1 from naxa360_ref.source_event),'authorized verified producer');
select pg_temp.reject($q$insert into naxa360_ref.source_event(tenant_id,source_system,source_event_id,product_id,event_type,schema_version,subject_id,occurred_at,evidence_ref,amount_minor,currency) values('A','billing','s1','P','sale.confirmed',1,'client-a','2026-01-01','receipt-test-1',1000,'XAF')$q$,'23505','duplicate source event rejected');
select pg_temp.reject($q$insert into naxa360_ref.source_event(tenant_id,source_system,source_event_id,product_id,event_type,schema_version,subject_id,occurred_at,evidence_ref,amount_minor,currency) values('B','billing','s2','P','sale.confirmed',1,'client-b','2026-01-01','receipt-test-2',1000,'XAF')$q$,'42501','cross tenant producer denied');
select pg_temp.reject($q$insert into naxa360_ref.source_event(tenant_id,source_system,source_event_id,product_id,event_type,schema_version,subject_id,occurred_at,evidence_ref,amount_minor,currency) values('A','billing','s2','P','sale.confirmed',2,'client-a','2026-01-01','receipt-test-2',1000,'XAF')$q$,'42501','unknown schema denied');
select pg_temp.reject($q$update naxa360_ref.source_event set amount_minor=9999$q$,'42501','confirmed event immutable');
select pg_temp.reject($q$delete from naxa360_ref.source_event$q$,'42501','confirmed event not deletable');
select pg_temp.reject($q$insert into naxa360_ref.source_event(tenant_id,source_system,source_event_id,product_id,event_type,schema_version,subject_id,occurred_at,evidence_ref,amount_minor,currency,original_event_id) values('A','billing','r-bad','P','sale.reversed',1,'client-a','2026-01-02','reversal-test',999,'XAF','s1')$q$,'23514','mismatched reversal denied');
select pg_temp.reject($q$insert into naxa360_ref.source_event(tenant_id,source_system,source_event_id,product_id,event_type,schema_version,subject_id,occurred_at,evidence_ref,amount_minor,currency,original_event_id) values('A','billing','r-missing','P','sale.reversed',1,'client-a','2026-01-02','reversal-test',1000,'XAF','missing')$q$,'23514','orphan reversal denied');
insert into naxa360_ref.source_event(tenant_id,source_system,source_event_id,product_id,event_type,schema_version,subject_id,occurred_at,evidence_ref,amount_minor,currency,original_event_id) values('A','billing','r1','P','sale.reversed',1,'client-a','2026-01-02','reversal-test',1000,'XAF','s1');
select pg_temp.ok((select count(*)=2 from naxa360_ref.source_event),'original and reversal retained');
select pg_temp.reject($q$insert into naxa360_ref.source_event(tenant_id,source_system,source_event_id,product_id,event_type,schema_version,subject_id,occurred_at,evidence_ref,amount_minor,currency,original_event_id) values('A','billing','r2','P','sale.reversed',1,'client-a','2026-01-02','reversal-test',1000,'XAF','s1')$q$,'23505','double reversal denied');
reset session authorization;
set session authorization n360_source_crm;
insert into naxa360_ref.source_event(tenant_id,source_system,source_event_id,product_id,event_type,schema_version,subject_id,occurred_at,evidence_ref) values('A','crm','a1','P','activity.declared',1,'client-a','2026-01-01','report-test');
select pg_temp.ok((select count(*)=1 from naxa360_ref.source_event),'CRM only sees declared activity');
select pg_temp.reject($q$insert into naxa360_ref.source_event(tenant_id,source_system,source_event_id,product_id,event_type,schema_version,subject_id,occurred_at,evidence_ref,amount_minor,currency) values('A','billing','fake','P','sale.confirmed',1,'client-a','2026-01-01','fake',1000,'XAF')$q$,'42501','CRM cannot create verified sale');
reset session authorization;
set session authorization n360_source_b;
select pg_temp.ok((select count(*)=0 from naxa360_ref.source_event),'tenant B cannot read A');
insert into naxa360_ref.source_event(tenant_id,source_system,source_event_id,product_id,event_type,schema_version,subject_id,occurred_at,evidence_ref,amount_minor,currency) values('B','billing','s1','P','sale.confirmed',1,'client-b','2026-01-01','receipt-test-b',2000,'XAF');
select pg_temp.ok((select count(*)=1 from naxa360_ref.source_event),'same source id independent tenant');
reset session authorization;
update naxa360_ref.source_authority set enabled=false where tenant_id='B';
set session authorization n360_source_b;
select pg_temp.reject($q$insert into naxa360_ref.source_event(tenant_id,source_system,source_event_id,product_id,event_type,schema_version,subject_id,occurred_at,evidence_ref,amount_minor,currency) values('B','billing','s2','P','sale.confirmed',1,'client-b','2026-01-01','receipt-test-b',2000,'XAF')$q$,'42501','revoked producer denied');
reset session authorization;
select pg_temp.ok((select count(*)=4 from naxa360_ref.source_event),'immutable event history preserved');
rollback;
select 'NAXA360_PROVENANCE_PASS 16' as result;
