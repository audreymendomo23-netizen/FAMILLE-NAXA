begin;
insert into auth.users values ('00000000-0000-0000-0000-000000000411'),('00000000-0000-0000-0000-000000000412'),('00000000-0000-0000-0000-000000000413');
insert into public.sec_organizations(id,name) values ('10000000-0000-0000-0000-000000000411','QA attendance QR');
insert into public.sec_memberships values ('10000000-0000-0000-0000-000000000411','00000000-0000-0000-0000-000000000411','manager',true),('10000000-0000-0000-0000-000000000411','00000000-0000-0000-0000-000000000412','operator',true),('10000000-0000-0000-0000-000000000411','00000000-0000-0000-0000-000000000413','operator',true);
insert into public.sec_sites(id,organization_id,name) values ('20000000-0000-0000-0000-000000000411','10000000-0000-0000-0000-000000000411','QA');
insert into public.sec_site_memberships values ('10000000-0000-0000-0000-000000000411','20000000-0000-0000-0000-000000000411','00000000-0000-0000-0000-000000000411',true),('10000000-0000-0000-0000-000000000411','20000000-0000-0000-0000-000000000411','00000000-0000-0000-0000-000000000412',true),('10000000-0000-0000-0000-000000000411','20000000-0000-0000-0000-000000000411','00000000-0000-0000-0000-000000000413',true);
insert into public.sec_shifts(id,organization_id,site_id,agent_id,created_by,label,starts_at,ends_at,state) values ('40000000-0000-0000-0000-000000000411','10000000-0000-0000-0000-000000000411','20000000-0000-0000-0000-000000000411','00000000-0000-0000-0000-000000000412','00000000-0000-0000-0000-000000000411','QA active',now()-interval '1 hour',now()+interval '1 hour','accepted');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000411',true);
select public.sec_presence_qr('10000000-0000-0000-0000-000000000411','20000000-0000-0000-0000-000000000411','50000000-0000-0000-0000-000000000411','issue','40000000-0000-0000-0000-000000000411','{"token":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","action":"arrival"}');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000413',true);
do $q$begin begin perform public.sec_presence_qr('10000000-0000-0000-0000-000000000411','20000000-0000-0000-0000-000000000411',gen_random_uuid(),'consume','50000000-0000-0000-0000-000000000411',jsonb_build_object('token','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','lat',4,'lon',9,'accuracy_m',10,'observed_at',now(),'source','browser','mock_reported',null));raise exception 'other worker accepted';exception when insufficient_privilege then null;end;end $q$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000412',true);
do $q$declare e uuid:=gen_random_uuid();v jsonb;d jsonb:=jsonb_build_object('token','aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','lat',4,'lon',9,'accuracy_m',10,'observed_at',now(),'source','browser','mock_reported',null);begin
 v:=public.sec_presence_qr('10000000-0000-0000-0000-000000000411','20000000-0000-0000-0000-000000000411',e,'consume','50000000-0000-0000-0000-000000000411',d);
 if v->>'state'<>'pending_review' or v->>'physical_presence_certified'<>'false' or v<>public.sec_presence_qr('10000000-0000-0000-0000-000000000411','20000000-0000-0000-0000-000000000411',e,'consume','50000000-0000-0000-0000-000000000411',d) then raise exception 'receipt';end if;
 if not exists(select 1 from public.sec_attendance_drafts where id=(v->>'draft_id')::uuid and qr_challenge_id='50000000-0000-0000-0000-000000000411' and state='pending_review') then raise exception 'draft missing';end if;
 begin perform public.sec_presence_qr('10000000-0000-0000-0000-000000000411','20000000-0000-0000-0000-000000000411',gen_random_uuid(),'consume','50000000-0000-0000-0000-000000000411',d);raise exception 'replay accepted';exception when insufficient_privilege then null;end;
 if has_column_privilege(current_user,'public.sec_attendance_drafts','qr_challenge_id','INSERT') or has_table_privilege(current_user,'sec_private.presence_challenges','SELECT') then raise exception 'QR forgery permission';end if;
end $q$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000411',true);
select public.sec_field_action('10000000-0000-0000-0000-000000000411','20000000-0000-0000-0000-000000000411',gen_random_uuid(),'attendance',(select id from public.sec_attendance_drafts where qr_challenge_id='50000000-0000-0000-0000-000000000411'),'{"next":"reviewed","reason":"QA review"}');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000412',true);
do $q$declare v jsonb;begin
 v:=public.sec_attendance_pointer('10000000-0000-0000-0000-000000000411','20000000-0000-0000-0000-000000000411');
 if v->>'physical_presence_certified'<>'false' or v->>'can_manage'<>'false' or jsonb_array_length(v->'team')<>0 then raise exception 'pointer scope';end if;
end $q$;
do $q$declare o uuid:='10000000-0000-0000-0000-000000000411';s uuid:='20000000-0000-0000-0000-000000000411';sh uuid:='40000000-0000-0000-0000-000000000411';v jsonb;d jsonb:=jsonb_build_object('lat',4,'lon',9,'accuracy_m',10,'observed_at',now(),'source','browser','mock_reported',null);begin
 v:=public.sec_attendance_pointer(o,s);
 if v->>'phase'<>'on_duty' or v->'allowed_actions' is distinct from '["pause_start","departure"]'::jsonb then raise exception 'pointer reviewed phase';end if;
 begin perform public.sec_attendance_record(o,s,sh,gen_random_uuid(),'arrival',d);raise exception 'duplicate arrival accepted';exception when invalid_parameter_value then null;end;
 begin perform public.sec_attendance_record(o,s,sh,gen_random_uuid(),'pause_end',d);raise exception 'out of sequence accepted';exception when invalid_parameter_value then null;end;
end $q$;
-- Advance the fixture's QR arrival timestamp so the following fresh event is strictly later, without changing authorization.
reset role;
update public.sec_attendance_drafts set observed_at=now()-interval '1 minute' where qr_challenge_id='50000000-0000-0000-0000-000000000411';
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000412',true);
do $q$declare o uuid:='10000000-0000-0000-0000-000000000411';s uuid:='20000000-0000-0000-0000-000000000411';sh uuid:='40000000-0000-0000-0000-000000000411';e uuid:=gen_random_uuid();v jsonb;d jsonb:=jsonb_build_object('lat',4,'lon',9,'accuracy_m',10,'observed_at',now(),'source','browser','mock_reported',null);begin
 v:=public.sec_attendance_record(o,s,sh,e,'pause_start',d);
 if v->>'state'<>'pending_review' or v->>'physical_presence_certified'<>'false' or v<>public.sec_attendance_record(o,s,sh,e,'pause_start',d) then raise exception 'guided receipt';end if;
 if public.sec_attendance_pointer(o,s)->>'phase'<>'on_break' then raise exception 'guided phase';end if;
end $q$;
reset role;
do $q$begin
 if (select count(*) from public.sec_access_audit where organization_id='10000000-0000-0000-0000-000000000411' and operation='attendance_pointer_record')<>1 then raise exception 'guided audit missing or duplicate';end if;
 begin insert into public.sec_access_audit(organization_id,site_id,actor_id,operation,object_id) values('10000000-0000-0000-0000-000000000411','20000000-0000-0000-0000-000000000411','00000000-0000-0000-0000-000000000412','unapproved_operation',gen_random_uuid());raise exception 'audit allowlist bypass';exception when check_violation then null;end;
end $q$;
rollback;
