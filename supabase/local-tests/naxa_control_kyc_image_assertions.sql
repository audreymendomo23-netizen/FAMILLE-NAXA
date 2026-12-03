-- Synthetic 1x1 PNG; no real client file. Rollback all fixtures.
begin;
insert into auth.users(id,email) values('15000000-0000-4000-8000-000000000001','kyc-admin@example.invalid'),('15000000-0000-4000-8000-000000000002','kyc-agent@example.invalid'),('15000000-0000-4000-8000-000000000003','kyc-other@example.invalid');
insert into auth.sessions(id,user_id) select ('25000000-0000-4000-8000-00000000000'||n)::uuid,('15000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,3)n;
insert into naxa_control_private.operators(user_id,role_code) values('15000000-0000-4000-8000-000000000001','administrator'),('15000000-0000-4000-8000-000000000002','commercial'),('15000000-0000-4000-8000-000000000003','commercial');
update famille_core.applications set status='active' where code='bootik';
insert into naxa_control_private.operator_app_scopes(user_id,app_id) select o.user_id,a.id from naxa_control_private.operators o cross join famille_core.applications a where o.user_id in ('15000000-0000-4000-8000-000000000002','15000000-0000-4000-8000-000000000003') and a.code='bootik';
insert into naxa_control_private.operator_territories(user_id,region_code,territory) values('15000000-0000-4000-8000-000000000002','LT','Douala'),('15000000-0000-4000-8000-000000000003','LT','Douala');
insert into naxa_control_private.kyc_policies(id,app_id,category,version,label,required_docs,approved_at) select '45000000-0000-4000-8000-000000000001',id,'fixture_image',1,'Fixture image',array['identity'],now() from famille_core.applications where code='bootik';
select set_config('control.test.image','iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','15000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"25000000-0000-4000-8000-000000000002"}',true);
select set_config('control.test.case',public.naxa_control_kyc_create(gen_random_uuid(),'45000000-0000-4000-8000-000000000001','Image fixture','+237699000000','LT','Douala')::text,true);
do $$declare c uuid:=current_setting('control.test.case')::uuid;begin
 begin perform public.naxa_control_kyc_image_upload(c,1,'identity','image/png','YWJjZA==');raise exception 'invalid image accepted';exception when invalid_parameter_value then null;end;
 begin perform public.naxa_control_kyc_image_upload(c,1,'other','image/png',current_setting('control.test.image'));raise exception 'unrequested document accepted';exception when insufficient_privilege then null;end;
 begin perform public.naxa_control_kyc_image_upload(c,1,'identity','image/svg+xml',current_setting('control.test.image'));raise exception 'svg accepted';exception when invalid_parameter_value then null;end;
end $$;
select set_config('control.test.evidence',public.naxa_control_kyc_image_upload(current_setting('control.test.case')::uuid,1,'identity','image/png',current_setting('control.test.image'))::text,true);
do $$declare c uuid:=current_setting('control.test.case')::uuid;begin
 if public.naxa_control_kyc_image_upload(c,1,'identity','image/png',current_setting('control.test.image'))::text<>current_setting('control.test.evidence') then raise exception 'retry changed evidence';end if;
 begin perform public.naxa_control_kyc_image_read(c,1,'identity');raise exception 'agent read allowed';exception when insufficient_privilege then null;end;
 begin perform 1 from naxa_control_private.kyc_image_staging;raise exception 'direct bytes accessible';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','15000000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"25000000-0000-4000-8000-000000000003"}',true);
do $$begin begin perform public.naxa_control_kyc_image_upload(current_setting('control.test.case')::uuid,1,'identity','image/png',current_setting('control.test.image'));raise exception 'other agent allowed';exception when insufficient_privilege then null;end;end $$;
select set_config('request.jwt.claim.sub','15000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"25000000-0000-4000-8000-000000000002"}',true);
select public.naxa_control_kyc_transition(current_setting('control.test.case')::uuid,'draft',1,'submitted','image submitted fixture');
select set_config('request.jwt.claim.sub','15000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"25000000-0000-4000-8000-000000000001"}',true);
select public.naxa_control_kyc_transition(current_setting('control.test.case')::uuid,'submitted',1,'review','review started fixture');
do $$declare c uuid:=current_setting('control.test.case')::uuid; e uuid:=current_setting('control.test.evidence')::uuid; p jsonb;begin
 begin perform public.naxa_control_kyc_image_check(c,1,e,'unopened fixture');raise exception 'unchecked read allowed';exception when insufficient_privilege then null;end;
 p:=public.naxa_control_kyc_image_read(c,1,'identity');
 if p->>'base64'<>current_setting('control.test.image') or p->>'sha256'<>encode(sha256(decode(current_setting('control.test.image'),'base64')),'hex') then raise exception 'bytes or hash mismatch';end if;
 perform public.naxa_control_kyc_image_check(c,1,e,'human review fixture');
 perform public.naxa_control_kyc_transition(c,'review',1,'validated','validated checked image fixture');
 begin perform public.naxa_control_kyc_image_read(c,1,'identity');raise exception 'post-validation reading allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;
