begin;
insert into auth.users(id,email) select ('18000000-0000-4000-8000-00000000000'||n)::uuid,'inbox-'||n||'@example.invalid' from generate_series(1,4)n;
insert into auth.sessions(id,user_id) select ('28000000-0000-4000-8000-00000000000'||n)::uuid,('18000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,4)n;
insert into naxa_control_private.operators(user_id,role_code) select ('18000000-0000-4000-8000-00000000000'||n)::uuid,(array['administrator','commercial','commercial','finance'])[n] from generate_series(1,4)n;
update famille_core.applications set status='active' where code='bootik';
insert into naxa_control_private.operator_app_scopes(user_id,app_id) select o.user_id,a.id from naxa_control_private.operators o cross join famille_core.applications a where o.user_id in ('18000000-0000-4000-8000-000000000002','18000000-0000-4000-8000-000000000003') and a.code='bootik';
insert into naxa_control_private.operator_territories(user_id,region_code,territory) values('18000000-0000-4000-8000-000000000002','LT','Douala'),('18000000-0000-4000-8000-000000000003','LT','Douala');
select set_config('control.test.app',(select id::text from famille_core.applications where code='bootik'),true);
insert into naxa_control_private.kyc_policies(id,app_id,category,version,label,required_docs,approved_at) values('48000000-0000-4000-8000-000000000001',current_setting('control.test.app')::uuid,'fixture_inbox',1,'Fixture',array['identity'],now());
set local role authenticated;
select set_config('request.jwt.claim.sub','18000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"28000000-0000-4000-8000-000000000002"}',true);
select set_config('control.test.case',public.naxa_control_kyc_create(gen_random_uuid(),'48000000-0000-4000-8000-000000000001','Fixture client','+237699000000','LT','Douala')::text,true);
select public.naxa_control_crm_add(gen_random_uuid(),current_setting('control.test.app')::uuid,'LT','Douala','prospection','Fixture shop','Fixture manager','Owner','+237699000000','Fixture district','Fixture followup',now()-interval '1 hour',null,null,null,null);
select set_config('control.test.report',public.naxa_control_crm_list()->0->>'report_id',true);
select public.naxa_control_crm_submit(current_setting('control.test.report')::uuid);
do $$declare d jsonb;begin
 if public.naxa_control_notifications_refresh()<>1 or public.naxa_control_notifications_refresh()<>0 then raise exception 'refresh duplicate';end if;
 d:=public.naxa_control_notifications_list();
 if d->>'unread'<>'1' or d->'items'->0->>'kind'<>'crm_followup' then raise exception 'followup absent';end if;
 perform set_config('control.test.notification',d->'items'->0->>'id',true);
 perform public.naxa_control_notification_read(current_setting('control.test.notification')::uuid);
 if public.naxa_control_notifications_list()->>'unread'<>'0' then raise exception 'read state';end if;
 if public.naxa_control_crm_summary((now() at time zone 'Africa/Douala')::date,(now() at time zone 'Africa/Douala')::date)->0->>'activity_count'<>'1' then raise exception 'summary count';end if;
 begin perform 1 from naxa_control_private.staff_notifications;raise exception 'direct inbox readable';exception when insufficient_privilege then null;end;
end $$;
reset role;
insert into naxa_control_private.kyc_evidence(case_id,doc_code,revision,object_key,sha256) values(current_setting('control.test.case')::uuid,'identity',1,'fixture/inbox',repeat('a',64));
set local role authenticated;
select public.naxa_control_kyc_transition(current_setting('control.test.case')::uuid,'draft',1,'submitted','submitted fixture');
select set_config('request.jwt.claim.sub','18000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"28000000-0000-4000-8000-000000000001"}',true);
do $$begin
 if public.naxa_control_notifications_list()->'items'->0->>'kind'<>'kyc_submitted' then raise exception 'admin KYC notification missing';end if;
 perform public.naxa_control_kyc_transition(current_setting('control.test.case')::uuid,'submitted',1,'review','review fixture');
 if public.naxa_control_notifications_list()->>'unread'<>'0' then raise exception 'obsolete alert';end if;
 perform public.naxa_control_kyc_transition(current_setting('control.test.case')::uuid,'review',1,'complement','complement fixture');
end $$;
select set_config('request.jwt.claim.sub','18000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"28000000-0000-4000-8000-000000000002"}',true);
do $$begin
 if public.naxa_control_notifications_list()->>'unread'<>'1' then raise exception 'owner complement notification missing';end if;
end $$;
select set_config('request.jwt.claim.sub','18000000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"28000000-0000-4000-8000-000000000003"}',true);
do $$begin
 if public.naxa_control_notifications_list()->>'unread'<>'0' or jsonb_array_length(public.naxa_control_crm_summary((now() at time zone 'Africa/Douala')::date,(now() at time zone 'Africa/Douala')::date))<>0 then raise exception 'foreign data leak';end if;
 begin perform public.naxa_control_notification_read(current_setting('control.test.notification')::uuid);raise exception 'foreign read accepted';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','18000000-0000-4000-8000-000000000004',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"28000000-0000-4000-8000-000000000004"}',true);
do $$begin
 if public.naxa_control_notifications_list()->>'unread'<>'0' then raise exception 'wrong audience';end if;
 begin perform public.naxa_control_crm_summary((now() at time zone 'Africa/Douala')::date,(now() at time zone 'Africa/Douala')::date);raise exception 'finance summary allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;
