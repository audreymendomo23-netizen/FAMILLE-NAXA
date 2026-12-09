begin;
insert into auth.users values ('00000000-0000-0000-0000-000000000421'),('00000000-0000-0000-0000-000000000422'),('00000000-0000-0000-0000-000000000423');
insert into public.sec_organizations(id,name) values ('10000000-0000-0000-0000-000000000421','QA manual presence');
insert into public.sec_memberships values ('10000000-0000-0000-0000-000000000421','00000000-0000-0000-0000-000000000421','manager',true),('10000000-0000-0000-0000-000000000421','00000000-0000-0000-0000-000000000422','operator',true),('10000000-0000-0000-0000-000000000421','00000000-0000-0000-0000-000000000423','operator',true);
insert into public.sec_sites(id,organization_id,name) values ('20000000-0000-0000-0000-000000000421','10000000-0000-0000-0000-000000000421','QA');
insert into public.sec_site_memberships values ('10000000-0000-0000-0000-000000000421','20000000-0000-0000-0000-000000000421','00000000-0000-0000-0000-000000000421',true),('10000000-0000-0000-0000-000000000421','20000000-0000-0000-0000-000000000421','00000000-0000-0000-0000-000000000422',true),('10000000-0000-0000-0000-000000000421','20000000-0000-0000-0000-000000000421','00000000-0000-0000-0000-000000000423',true);
insert into public.sec_shifts(id,organization_id,site_id,agent_id,created_by,label,starts_at,ends_at,state) values
('40000000-0000-0000-0000-000000000421','10000000-0000-0000-0000-000000000421','20000000-0000-0000-0000-000000000421','00000000-0000-0000-0000-000000000422','00000000-0000-0000-0000-000000000421','QA manual shift',now()-interval '8 hours',now()-interval '1 hour','completed'),
('40000000-0000-0000-0000-000000000422','10000000-0000-0000-0000-000000000421','20000000-0000-0000-0000-000000000421','00000000-0000-0000-0000-000000000422','00000000-0000-0000-0000-000000000421','QA absent shift',now()-interval '20 hours',now()-interval '12 hours','completed');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000422',true);
select public.sec_presence_exception('10000000-0000-0000-0000-000000000421','20000000-0000-0000-0000-000000000421','submit','50000000-0000-0000-0000-000000000421','40000000-0000-0000-0000-000000000421',jsonb_build_object('kind','arrival','observed_at',now()-interval '7 hours','reason','Terminal unavailable'));
select public.sec_presence_exception('10000000-0000-0000-0000-000000000421','20000000-0000-0000-0000-000000000421','submit','50000000-0000-0000-0000-000000000422','40000000-0000-0000-0000-000000000421',jsonb_build_object('kind','departure','observed_at',now()-interval '2 hours','reason','Terminal unavailable'));
select public.sec_presence_exception('10000000-0000-0000-0000-000000000421','20000000-0000-0000-0000-000000000421','submit','50000000-0000-0000-0000-000000000423','40000000-0000-0000-0000-000000000422','{"kind":"absence","reason":"Absence declared"}');
do $q$begin
 if public.sec_presence_report('10000000-0000-0000-0000-000000000421','20000000-0000-0000-0000-000000000421','40000000-0000-0000-0000-000000000421')->>'attendance_status'<>'review_required' then raise exception 'pending not shown';end if;
 begin perform public.sec_presence_exception('10000000-0000-0000-0000-000000000421','20000000-0000-0000-0000-000000000421','review','50000000-0000-0000-0000-000000000421','40000000-0000-0000-0000-000000000421','{"decision":"approved","reason":"self"}');raise exception 'self review';exception when insufficient_privilege then null;end;
end $q$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000423',true);
do $q$begin if exists(select 1 from public.sec_presence_exceptions) then raise exception 'other worker data';end if;
 begin perform public.sec_presence_exception('10000000-0000-0000-0000-000000000421','20000000-0000-0000-0000-000000000421','list',null,'40000000-0000-0000-0000-000000000421');raise exception 'other worker list';exception when insufficient_privilege then null;end;
end $q$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000421',true);
select public.sec_presence_exception('10000000-0000-0000-0000-000000000421','20000000-0000-0000-0000-000000000421','review','50000000-0000-0000-0000-000000000421','40000000-0000-0000-0000-000000000421','{"decision":"approved","reason":"Supervisor confirms"}');
select public.sec_presence_exception('10000000-0000-0000-0000-000000000421','20000000-0000-0000-0000-000000000421','review','50000000-0000-0000-0000-000000000422','40000000-0000-0000-0000-000000000421','{"decision":"approved","reason":"Supervisor confirms"}');
select public.sec_presence_exception('10000000-0000-0000-0000-000000000421','20000000-0000-0000-0000-000000000421','review','50000000-0000-0000-0000-000000000423','40000000-0000-0000-0000-000000000422','{"decision":"approved","reason":"Supervisor confirms"}');
do $q$declare v jsonb;begin
 v:=public.sec_presence_report('10000000-0000-0000-0000-000000000421','20000000-0000-0000-0000-000000000421','40000000-0000-0000-0000-000000000421');if v->>'complete'<>'true' or v->>'worked_seconds'<>'18000' or v->>'manual_approved_events'<>'2' or v->>'physical_presence_certified'<>'false' then raise exception 'manual totals %',v;end if;
 v:=public.sec_presence_report('10000000-0000-0000-0000-000000000421','20000000-0000-0000-0000-000000000421','40000000-0000-0000-0000-000000000422');if v->>'attendance_status'<>'absence_reviewed' or v->'worked_seconds'<>'null'::jsonb then raise exception 'absence disposition %',v;end if;
 if exists(select 1 from public.sec_attendance_drafts where organization_id='10000000-0000-0000-0000-000000000421') then raise exception 'fabricated GPS';end if;
end $q$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000422',true);
do $q$declare o uuid:='10000000-0000-0000-0000-000000000421';s uuid:='20000000-0000-0000-0000-000000000421';sh uuid:='40000000-0000-0000-0000-000000000421';e uuid:='50000000-0000-0000-0000-000000000425';d jsonb;v jsonb;begin
 d:=jsonb_build_object('starts_at',now()-interval '1 hour','ends_at',now()-interval '30 minutes','reason','QA additional duty');
 v:=public.sec_presence_overtime(o,s,'submit',e,sh,d);
 if v->'result'->>'seconds'<>'1800' or v->'result'->>'state'<>'pending_review' or v<>public.sec_presence_overtime(o,s,'submit',e,sh,d) then raise exception 'overtime declaration';end if;
 begin perform public.sec_presence_overtime(o,s,'submit',gen_random_uuid(),sh,d);raise exception 'duplicate claim accepted';exception when unique_violation then null;end;
 begin perform public.sec_presence_overtime(o,s,'review',gen_random_uuid(),sh,jsonb_build_object('claim_id',e,'decision','approved','reason','self'));raise exception 'self review';exception when insufficient_privilege then null;end;
end $q$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000423',true);
do $q$begin begin perform public.sec_presence_overtime('10000000-0000-0000-0000-000000000421','20000000-0000-0000-0000-000000000421','list',null,'40000000-0000-0000-0000-000000000421');raise exception 'foreign worker overtime';exception when insufficient_privilege then null;end;end $q$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000421',true);
do $q$declare o uuid:='10000000-0000-0000-0000-000000000421';s uuid:='20000000-0000-0000-0000-000000000421';sh uuid:='40000000-0000-0000-0000-000000000421';e uuid:=gen_random_uuid();d jsonb:='{"claim_id":"50000000-0000-0000-0000-000000000425","decision":"approved","reason":"QA independent approval"}';v jsonb;begin
 v:=public.sec_presence_overtime(o,s,'review',e,sh,d);
 if v->'result'->>'state'<>'approved' or v->>'payroll_instruction'<>'false' or v<>public.sec_presence_overtime(o,s,'review',e,sh,d) then raise exception 'overtime approval';end if;
 if public.sec_presence_report(o,s,sh)->>'worked_seconds'<>'18000' then raise exception 'ordinary attendance modified';end if;
 v:=public.sec_presence_period(o,s,now()-interval '1 day',now());if v->>'approved_overtime_included'<>'true' or not exists(select 1 from jsonb_array_elements(v->'agents') a where a->>'agent_id'='00000000-0000-0000-0000-000000000422' and a->>'approved_overtime_claims'='1' and a->>'approved_overtime_seconds'='1800' and a->>'reviewed_worked_seconds'='18000' and a->>'pending_overtime_claims'='0') then raise exception 'approved overtime consolidation %',v;end if;
 begin perform public.sec_presence_overtime(o,s,'review',gen_random_uuid(),sh,d);raise exception 'second review';exception when unique_violation then null;end;
end $q$;
do $q$begin
 if (select count(*) from public.sec_activity_notifications where source='shift' and event_type='overtime_pending_review')<>1 then raise exception 'manager overtime inbox missing or duplicate';end if;
 if exists(select 1 from public.sec_activity_notifications where event_type='overtime_approved') then raise exception 'worker decision leaked to manager inbox';end if;
end $q$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000422',true);
do $q$begin if (select count(*) from public.sec_activity_notifications where source='shift' and event_type='overtime_approved')<>1 or exists(select 1 from public.sec_activity_notifications where event_type='overtime_pending_review') then raise exception 'worker inbox isolation';end if;end $q$;
do $q$begin if public.sec_presence_overtime('10000000-0000-0000-0000-000000000421','20000000-0000-0000-0000-000000000421','list',null,'40000000-0000-0000-0000-000000000421')->'result'->0->>'decision'<>'approved' then raise exception 'worker decision missing';end if;end $q$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000423',true);
do $q$begin if exists(select 1 from public.sec_activity_notifications where event_type like 'overtime_%') then raise exception 'unrelated worker notification leak';end if;end $q$;
reset role;rollback;
