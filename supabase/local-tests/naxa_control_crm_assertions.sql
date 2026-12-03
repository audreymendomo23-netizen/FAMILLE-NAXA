-- Isolated B3 fixtures: ownership, scope, report immutability, no invented payment.
begin;
insert into auth.users(id,email) select ('16000000-0000-4000-8000-00000000000'||n)::uuid,'crm-'||n||'@example.invalid' from generate_series(1,4)n;
insert into auth.sessions(id,user_id) select ('26000000-0000-4000-8000-00000000000'||n)::uuid,('16000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,4)n;
insert into naxa_control_private.operators(user_id,role_code) select ('16000000-0000-4000-8000-00000000000'||n)::uuid,(array['administrator','commercial','commercial','finance'])[n] from generate_series(1,4)n;
update famille_core.applications set status='active' where code='bootik';
insert into naxa_control_private.operator_app_scopes(user_id,app_id) select o.user_id,a.id from naxa_control_private.operators o cross join famille_core.applications a where o.user_id in ('16000000-0000-4000-8000-000000000002','16000000-0000-4000-8000-000000000003') and a.code='bootik';
insert into naxa_control_private.operator_territories(user_id,region_code,territory) values('16000000-0000-4000-8000-000000000002','LT','Douala'),('16000000-0000-4000-8000-000000000003','LT','Douala');
select set_config('control.test.app',(select id::text from famille_core.applications where code='bootik'),true);
set local role authenticated;
select set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"26000000-0000-4000-8000-000000000002"}',true);
select set_config('control.test.lead',public.naxa_control_crm_add('36000000-0000-4000-8000-000000000001',current_setting('control.test.app')::uuid,'LT','Douala','recrutement','Fixture shop','Fixture contact','Owner','+237699000000','Fixture district','Qualified lead',null,null,null,null,null)::text,true);
do $$declare app uuid:=current_setting('control.test.app')::uuid; l uuid:=current_setting('control.test.lead')::uuid; d jsonb;begin
 if public.naxa_control_crm_add('36000000-0000-4000-8000-000000000001',app,'LT','Douala','recrutement','Fixture shop','Fixture contact','Owner','+237699000000','Fixture district','Qualified lead',null,null,null,null,null)<>l then raise exception 'replay failure';end if;
 begin perform public.naxa_control_crm_add('36000000-0000-4000-8000-000000000001',app,'LT','Douala','recrutement','Altered shop','Fixture contact','Owner','+237699000000','Fixture district','Qualified lead',null,null,null,null,null);raise exception 'mutated replay allowed';exception when serialization_failure then null;end;
 begin perform public.naxa_control_crm_add(gen_random_uuid(),app,'CE','Yaounde','prospection','Fixture shop','Fixture contact','Owner','+237699000000','Fixture district','Prospect',null,null,null,null,null);raise exception 'outside scope accepted';exception when insufficient_privilege then null;end;
 begin perform public.naxa_control_crm_add(gen_random_uuid(),app,'LT','Douala','prospection','Fixture shop','Fixture contact','Owner','+237699000000',null,'Prospect',null,null,null,null,null);raise exception 'missing location accepted';exception when invalid_parameter_value then null;end;
 perform public.naxa_control_crm_add(gen_random_uuid(),app,'LT','Douala','visite','Fixture shop','Fixture contact','Owner','+237699000000',null,'Visit declared',null,l,null,4.05,9.7);
 d:=public.naxa_control_crm_list();
 if jsonb_array_length(d)<>2 or (select count(distinct x->>'report_id') from jsonb_array_elements(d)x)<>1 then raise exception 'daily uniqueness';end if;
 perform set_config('control.test.report',d->0->>'report_id',true);
 if not exists(select 1 from jsonb_array_elements(d)x where x->>'kind'='visite' and x->>'proof_missing'='true') then raise exception 'missing proof not shown';end if;
 begin perform public.naxa_control_crm_submit(current_setting('control.test.report')::uuid);raise exception 'unproven report accepted';exception when insufficient_privilege then null;end;
 begin perform 1 from naxa_control_private.crm_activities;raise exception 'direct table access';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"26000000-0000-4000-8000-000000000003"}',true);
do $$begin
 if jsonb_array_length(public.naxa_control_crm_list())<>0 then raise exception 'foreign records visible';end if;
 begin perform public.naxa_control_crm_submit(current_setting('control.test.report')::uuid);raise exception 'foreign submit';exception when insufficient_privilege then null;end;
 begin perform public.naxa_control_crm_add(gen_random_uuid(),current_setting('control.test.app')::uuid,'LT','Douala','visite','Fixture shop','Fixture contact','Owner','+237699000000',null,'Foreign lead',null,current_setting('control.test.lead')::uuid,null,4.05,9.7);raise exception 'foreign lead accepted';exception when insufficient_privilege then null;end;
end $$;
reset role;
insert into naxa_control_private.crm_field_proofs(activity_id,object_key,sha256) select id,'fixture/proof',repeat('a',64) from naxa_control_private.crm_activities where report_id=current_setting('control.test.report')::uuid and kind='visite';
set local role authenticated;
select set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"26000000-0000-4000-8000-000000000002"}',true);
select public.naxa_control_crm_submit(current_setting('control.test.report')::uuid);
select public.naxa_control_crm_submit(current_setting('control.test.report')::uuid);
do $$begin
 begin perform public.naxa_control_crm_add(gen_random_uuid(),current_setting('control.test.app')::uuid,'LT','Douala','prospection','Fixture shop','Fixture contact','Owner','+237699000000','Fixture district','After submit',null,null,null,null,null);raise exception 'report mutated after submission';exception when serialization_failure then null;end;
end $$;
select set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"26000000-0000-4000-8000-000000000001"}',true);
do $$begin
 if jsonb_array_length(public.naxa_control_crm_list())<>2 then raise exception 'admin oversight missing';end if;
 begin perform public.naxa_control_crm_submit(current_setting('control.test.report')::uuid);raise exception 'admin submits for agent';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000004',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"26000000-0000-4000-8000-000000000004"}',true);
do $$begin begin perform public.naxa_control_crm_list();raise exception 'finance raw CRM allowed';exception when insufficient_privilege then null;end;end $$;
-- M3/M4-A: existing B3 recipe extended for regional interactions.
select set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"26000000-0000-4000-8000-000000000001"}',true);
do $$begin
 if not public.naxa_control_regional_configure('16000000-0000-4000-8000-000000000003',array['LT','CE'],array['16000000-0000-4000-8000-000000000002'::uuid],'Fixture regional mandate') then raise exception 'mandate failed';end if;
 begin perform public.naxa_control_regional_configure('16000000-0000-4000-8000-000000000003',array['CE','OU'],array['16000000-0000-4000-8000-000000000002'::uuid],'Invalid scope fixture');raise exception 'wrong region accepted';exception when insufficient_privilege then null;end;
 if jsonb_array_length(public.naxa_control_regional_register())<>1 then raise exception 'register missing';end if;
end $$;
select set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"26000000-0000-4000-8000-000000000003"}',true);
do $$declare d date:=(now() at time zone 'Africa/Douala')::date;v jsonb;begin
 v:=public.naxa_control_regional_summary(d,d);
 if v->>'is_manager'<>'true' or jsonb_array_length(v->'items')<>2 then raise exception 'manager summary missing';end if;
 if jsonb_array_length(public.naxa_control_crm_list())<>0 then raise exception 'regional raw CRM leaked';end if;
 begin perform public.naxa_control_regional_register();raise exception 'regional admin access';exception when insufficient_privilege then null;end;
 begin perform public.naxa_control_regional_configure('16000000-0000-4000-8000-000000000003',array['LT','CE'],array[]::uuid[],'Unauthorized manager write');raise exception 'manager writes hierarchy';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"26000000-0000-4000-8000-000000000002"}',true);
do $$declare d date:=(now() at time zone 'Africa/Douala')::date;begin
 if public.naxa_control_regional_summary(d,d)->>'is_manager'<>'false' then raise exception 'ordinary staff promoted';end if;
end $$;
reset role;
update naxa_control_private.operator_app_scopes set revoked_at=now() where user_id='16000000-0000-4000-8000-000000000003';
set local role authenticated;
select set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"26000000-0000-4000-8000-000000000003"}',true);
do $$declare d date:=(now() at time zone 'Africa/Douala')::date;begin
 if jsonb_array_length(public.naxa_control_regional_summary(d,d)->'items')<>0 then raise exception 'revoked scope leaked';end if;
end $$;

-- STAFF governance in the existing CRM/regional fixture; isolated transaction.
reset role;
insert into auth.sessions(id,user_id,created_at) values('26000000-0000-4000-8000-000000000099','16000000-0000-4000-8000-000000000003',clock_timestamp()+interval '1 second');
set local role authenticated;
select set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"26000000-0000-4000-8000-000000000001"}',true);
do $staff$declare u uuid:='16000000-0000-4000-8000-000000000002'; m uuid:='16000000-0000-4000-8000-000000000003'; v jsonb; k jsonb;begin
 v:=public.naxa_control_staff_admin_snapshot(u);
 if v->>'manager' is distinct from m::text then raise exception 'missing membership';end if;
 perform public.naxa_control_staff_admin_change(u,v,array[current_setting('control.test.app')::uuid],'CE','Yaounde',m,'Fixture region transfer');
 begin perform public.naxa_control_staff_admin_change(u,v,array[]::uuid[],'LT','Douala',null,'Stale fixture update');raise exception 'stale assignment accepted';exception when serialization_failure then null;end;
 k:=public.naxa_control_staff_admin_snapshot(u);
 if k->>'region' is distinct from 'CE' or k->>'territory' is distinct from 'Yaounde' or k->>'manager' is distinct from m::text then raise exception 'transfer state';end if;
 if jsonb_array_length(public.naxa_control_staff_admin_history(u))<2 then raise exception 'assignment audit missing';end if;
 v:=public.naxa_control_staff_admin_snapshot(m);
 perform public.naxa_control_staff_admin_mandate(m,v,array['CE','OU'],array[u],false,'Fixture mandate update');
 begin perform public.naxa_control_staff_admin_mandate(m,v,array[]::text[],array[]::uuid[],true,'Stale mandate fixture');raise exception 'stale mandate accepted';exception when serialization_failure then null;end;
 v:=public.naxa_control_staff_admin_snapshot(m);
 perform public.naxa_control_staff_admin_mandate(m,v,array[]::text[],array[]::uuid[],true,'Fixture mandate revoke');
 if public.naxa_control_staff_admin_snapshot(u)->>'manager' is not null or public.naxa_control_staff_admin_snapshot(m)->>'mandate' is not null then raise exception 'revocation incomplete';end if;
end $staff$;
select set_config('request.jwt.claim.sub','16000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"26000000-0000-4000-8000-000000000002"}',true);
do $staff$begin
 if public.naxa_control_session_allowed() then raise exception 'old staff session alive';end if;
 begin perform public.naxa_control_staff_admin_history('16000000-0000-4000-8000-000000000002');raise exception 'staff audit leak';exception when insufficient_privilege then null;end;
end $staff$;
reset role;
rollback;
