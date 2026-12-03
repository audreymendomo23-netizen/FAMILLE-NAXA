begin;
-- Calendar boundaries and independent holds; use fixed instants and explicit freshness.
do $$declare e timestamptz:='2026-01-31 10:00:00+01'; m3 timestamptz:='2026-04-30 10:00:00+01'; m5 timestamptz:='2026-06-30 10:00:00+01'; f timestamptz:='2026-01-01 10:00:00+01';begin
 if naxa_control_private.crm_lifecycle(null,f,e,false,m3,m3)<>'dormant' or naxa_control_private.crm_lifecycle(null,f,e,false,m5,m5)<>'inactive' or naxa_control_private.crm_lifecycle(null,f,e,false,m3,m3-interval '1 second')<>'unknown' then raise exception 'month thresholds or future source';end if;
 if naxa_control_private.crm_lifecycle(null,f,e,false,m3-interval '1 second',m3-interval '1 second')<>'expired' then raise exception 'early dormancy';end if;
 if naxa_control_private.crm_lifecycle(f,null,null,false,f+interval '72 hours',f+interval '72 hours')<>'first_payment_due' then raise exception 'trial expiry';end if;
 if naxa_control_private.crm_lifecycle(null,f,m5+interval '1 month',false,m5,m5)<>'active' or naxa_control_private.crm_lifecycle(null,f,m5+interval '1 month',true,m5,m5)<>'held' then raise exception 'renewal or hold';end if;
 if naxa_control_private.crm_lifecycle(null,f,e,false,m5-interval '25 hours',m5)<>'unknown' then raise exception 'stale source';end if;
end $$;
insert into auth.users(id,email) select ('17000000-0000-4000-8000-00000000000'||n)::uuid,'field-'||n||'@example.invalid' from generate_series(1,3)n;
insert into auth.sessions(id,user_id) select ('27000000-0000-4000-8000-00000000000'||n)::uuid,('17000000-0000-4000-8000-00000000000'||n)::uuid from generate_series(1,3)n;
insert into naxa_control_private.operators(user_id,role_code) values('17000000-0000-4000-8000-000000000001','administrator'),('17000000-0000-4000-8000-000000000002','commercial'),('17000000-0000-4000-8000-000000000003','commercial');
update famille_core.applications set status='active' where code='bootik';
insert into naxa_control_private.operator_app_scopes(user_id,app_id) select o.user_id,a.id from naxa_control_private.operators o cross join famille_core.applications a where o.user_id in ('17000000-0000-4000-8000-000000000002','17000000-0000-4000-8000-000000000003') and a.code='bootik';
insert into naxa_control_private.operator_territories(user_id,region_code,territory) values('17000000-0000-4000-8000-000000000002','LT','Douala'),('17000000-0000-4000-8000-000000000003','LT','Douala');
select set_config('control.test.app',(select id::text from famille_core.applications where code='bootik'),true);
select set_config('control.test.photo','iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',true);
insert into naxa_control_private.crm_portfolio_projection(app_id,canonical_account_id,owner_id,region_code,territory,customer_name,first_paid_activation_at,paid_until,source_as_of)
values(current_setting('control.test.app')::uuid,'fixture-account','17000000-0000-4000-8000-000000000002','LT','Douala','Fixture account',now()-interval '1 year',now()-interval '4 months',now());
set local role authenticated;
select set_config('request.jwt.claim.sub','17000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"27000000-0000-4000-8000-000000000002"}',true);
select set_config('control.test.activity',public.naxa_control_crm_add(gen_random_uuid(),current_setting('control.test.app')::uuid,'LT','Douala','visite','Fixture store','Fixture manager','Owner','+237699000000',null,'Fixture visit',null,null,null,null,null)::text,true);
select set_config('control.test.report',public.naxa_control_crm_list()->0->>'report_id',true);
do $$declare a uuid:=current_setting('control.test.activity')::uuid; p text:=current_setting('control.test.photo');begin
 if public.naxa_control_crm_portfolio()->0->>'lifecycle'<>'dormant' then raise exception 'portfolio lifecycle';end if;
 begin perform public.naxa_control_crm_photo_upload(a,'image/png',p,null,null);raise exception 'missing GPS accepted';exception when invalid_parameter_value then null;end;
 begin perform public.naxa_control_crm_photo_upload(a,'image/png','YWJjZA==',4.05,9.7);raise exception 'invalid bytes accepted';exception when invalid_parameter_value then null;end;
 perform public.naxa_control_crm_photo_upload(a,'image/png',p,4.05,9.7);
 perform public.naxa_control_crm_photo_upload(a,'image/png',p,4.05,9.7);
 begin perform public.naxa_control_crm_photo_read(a);raise exception 'agent read allowed';exception when insufficient_privilege then null;end;
 begin perform 1 from naxa_control_private.crm_portfolio_projection;raise exception 'direct projection access';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','17000000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"27000000-0000-4000-8000-000000000003"}',true);
do $$begin
 if jsonb_array_length(public.naxa_control_crm_portfolio())<>0 then raise exception 'foreign portfolio leak';end if;
 begin perform public.naxa_control_crm_photo_upload(current_setting('control.test.activity')::uuid,'image/png',current_setting('control.test.photo'),4.05,9.7);raise exception 'foreign upload accepted';exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','17000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"27000000-0000-4000-8000-000000000002"}',true);
select public.naxa_control_crm_submit(current_setting('control.test.report')::uuid);
do $$begin begin perform public.naxa_control_crm_photo_upload(current_setting('control.test.activity')::uuid,'image/png',current_setting('control.test.photo'),4.05,9.7);raise exception 'submitted report altered';exception when serialization_failure then null;end;end $$;
select set_config('request.jwt.claim.sub','17000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"aal":"aal2","session_id":"27000000-0000-4000-8000-000000000001"}',true);
do $$begin if public.naxa_control_crm_photo_read(current_setting('control.test.activity')::uuid)->>'base64'<>current_setting('control.test.photo') then raise exception 'photo mismatch';end if;end $$;
reset role;
rollback;
