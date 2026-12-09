-- Reuse persistent finance HTTP fixtures; roll back all additional data.
begin;
insert into agricolte_candidate.memberships values
('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000021',true),
('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000022',true);
set local role authenticated;
do $t$
declare s uuid:='81000000-0000-4000-8000-000000000001'; other uuid:='81000000-0000-4000-8000-000000000002'; adm uuid:='20000000-0000-4000-8000-000000000001'; worker uuid:='20000000-0000-4000-8000-000000000012'; logi uuid:='20000000-0000-4000-8000-000000000021'; viewer uuid:='20000000-0000-4000-8000-000000000022'; a uuid:='84000000-0000-4000-8000-000000000001'; b uuid:='84000000-0000-4000-8000-000000000002'; e uuid:='85000000-0000-4000-8000-000000000001'; f uuid:='85000000-0000-4000-8000-000000000002'; g uuid:='85000000-0000-4000-8000-000000000003'; cmd jsonb:='{"kind":"record","date":"2026-12-01","reference":"R","note":"Observation locale"}'; r jsonb;
begin
 perform set_config('request.jwt.claim.sub',adm::text,true);
 perform agricolte_candidate.assign_site_role(s,worker,'field',true,0);
 perform agricolte_candidate.assign_site_role(s,logi,'logistics',true,0);
 perform agricolte_candidate.assign_site_role(s,viewer,'viewer',true,0);
 perform set_config('request.jwt.claim.sub',worker::text,true);
 r=agricolte_candidate.apply_site_activity(s,e,a,'field',0,cmd);
 if r<>agricolte_candidate.apply_site_activity(s,e,a,'field',0,cmd) then raise exception 'replay';end if;
 begin perform agricolte_candidate.apply_site_activity(s,f,b,'logistics',0,cmd);raise exception 'domain leak';exception when insufficient_privilege then null;end;
 begin perform agricolte_candidate.apply_site_activity(other,f,b,'field',0,cmd);raise exception 'site leak';exception when insufficient_privilege then null;end;
 begin perform agricolte_candidate.apply_site_activity(s,g,a,'field',1,'{"kind":"review","date":"2026-12-02","reference":"R"}');raise exception 'review escalation';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',logi::text,true);
 perform agricolte_candidate.apply_site_activity(s,f,b,'logistics',0,cmd);
 if (select count(*) from agricolte_candidate.site_activity)<>1 then raise exception 'domain read';end if;
 perform set_config('request.jwt.claim.sub',viewer::text,true);
 if (select count(*) from agricolte_candidate.site_activity)<>2 or exists(select 1 from agricolte_candidate.finance_entries) then raise exception 'viewer scope';end if;
 begin perform agricolte_candidate.apply_site_activity(s,g,a,'field',1,'{"kind":"review","date":"2026-12-02","reference":"R"}');raise exception 'viewer write';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',adm::text,true);
 r=agricolte_candidate.apply_site_activity(s,g,a,'field',1,'{"kind":"review","date":"2026-12-02","reference":"R"}');
 if r->>'version'<>'2' or r->>'businessMutation'<>'false' then raise exception 'review';end if;
 perform agricolte_candidate.assign_site_role(s,worker,'field',false,1);
 perform set_config('request.jwt.claim.sub',worker::text,true);
 if exists(select 1 from agricolte_candidate.site_activity_events) then raise exception 'revoked event read';end if;
 begin perform agricolte_candidate.apply_site_activity(s,e,a,'field',0,cmd);raise exception 'revoked replay';exception when insufficient_privilege then null;end;
end $t$;
rollback;
select 'AGRICOLTE operational site role isolation and review PASS';
