-- All identifiers synthetic; transaction rolled back.
begin;
insert into agricolte_candidate.memberships values
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000011',true),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000012',true);
insert into agricolte_candidate.sites values
 ('81000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001'),
 ('81000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002');
insert into agricolte_candidate.site_roles(site_id,organization_id,user_id,role) values
 ('81000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','administrator'),
 ('81000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','administrator');
set local role authenticated;
do $test$
declare site uuid:='81000000-0000-4000-8000-000000000001'; other uuid:='81000000-0000-4000-8000-000000000002'; adm uuid:='20000000-0000-4000-8000-000000000001'; fin uuid:='20000000-0000-4000-8000-000000000011'; worker uuid:='20000000-0000-4000-8000-000000000012'; eid uuid:='82000000-0000-4000-8000-000000000001'; ev uuid:='83000000-0000-4000-8000-000000000001'; ev2 uuid:='83000000-0000-4000-8000-000000000002'; cmd jsonb:='{"kind":"record","date":"2026-12-01","nature":"income","amountXaf":2500,"reference":"R-1"}'; a jsonb; b jsonb;
begin
 perform set_config('request.jwt.claim.sub',adm::text,true);
 if agricolte_candidate.assign_site_role(site,fin,'finance',true,0)<>1 then raise exception 'assign';end if;
 perform agricolte_candidate.assign_site_role(site,worker,'field',true,0);
 begin perform agricolte_candidate.assign_site_role(site,worker,'administrator',true,1);raise exception 'escalation';exception when invalid_parameter_value then null;end;
 perform set_config('request.jwt.claim.sub',fin::text,true);
 a=agricolte_candidate.apply_finance_event(site,ev,eid,0,cmd);
 b=agricolte_candidate.apply_finance_event(site,ev,eid,0,cmd);
 if a<>b or a->>'state'<>'acknowledged' or a->>'posted'<>'false' or (select count(*) from agricolte_candidate.finance_entries)<>1 then raise exception 'record replay';end if;
 begin perform agricolte_candidate.apply_finance_event(site,ev,eid,0,cmd||'{"amountXaf":3000}');raise exception 'collision';exception when serialization_failure then null;end;
 begin perform agricolte_candidate.apply_finance_event(other,ev2,eid,0,cmd);raise exception 'cross site';exception when insufficient_privilege then null;end;
 b=agricolte_candidate.apply_finance_event(site,ev2,eid,1,'{"kind":"lock","date":"2026-12-02","reference":"LOCK"}');
 if b->>'version'<>'2' or not (select locked from agricolte_candidate.finance_entries where id=eid) then raise exception 'lock';end if;
 if has_table_privilege(current_user,'agricolte_candidate.finance_entries','INSERT,UPDATE,DELETE') then raise exception 'direct write';end if;
 perform set_config('request.jwt.claim.sub',worker::text,true);
 if exists(select 1 from agricolte_candidate.finance_entries) or exists(select 1 from agricolte_candidate.finance_events) then raise exception 'field leak';end if;
 begin perform agricolte_candidate.apply_finance_event(site,ev,eid,0,cmd);raise exception 'field write';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',adm::text,true);
 perform agricolte_candidate.assign_site_role(site,fin,'finance',false,1);
 perform set_config('request.jwt.claim.sub',fin::text,true);
 if exists(select 1 from agricolte_candidate.finance_entries) then raise exception 'revoked read';end if;
 begin perform agricolte_candidate.apply_finance_event(site,ev,eid,0,cmd);raise exception 'revoked replay';exception when insufficient_privilege then null;end;
end $test$;
rollback;
select 'AGRICOLTE finance site roles, replay, scope and revocation PASS';
